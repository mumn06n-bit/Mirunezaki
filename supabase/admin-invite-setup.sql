begin;

set local lock_timeout = '3s';

create schema if not exists private;

create table if not exists private.kitsunezaki_admin_invite_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_at timestamptz
);

alter table private.kitsunezaki_admin_invite_state
  add column if not exists first_password_transaction bigint,
  add column if not exists tracked_by_invite_setup boolean not null default false,
  add column if not exists completed_receipt_id uuid;

alter table private.kitsunezaki_admin_invite_state enable row level security;
revoke all on table private.kitsunezaki_admin_invite_state
  from public, anon, authenticated;

create or replace function private.kitsunezaki_finalize_admin_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  completion jsonb := new.raw_app_meta_data -> 'kitsunezaki_admin_invite_completion';
begin
  if old.encrypted_password is distinct from new.encrypted_password
     and coalesce(new.encrypted_password, '') <> '' then
    if new.email_confirmed_at is null and coalesce(old.encrypted_password, '') = '' then
      -- Auth writes a temporary password while accepting a new invitation.
      insert into private.kitsunezaki_admin_invite_state (user_id, tracked_by_invite_setup)
      values (new.id, true)
      on conflict (user_id) do nothing;
    elsif new.email_confirmed_at is not null then
      -- A recovery can consume the first password update without granting a role.
      update private.kitsunezaki_admin_invite_state
      set first_password_transaction = pg_catalog.txid_current()
      where user_id = new.id
        and tracked_by_invite_setup
        and first_password_transaction is null
        and granted_at is null;
    end if;
  end if;

  if completion ->> 'receipt_id' is not null
     and (old.raw_app_meta_data -> 'kitsunezaki_admin_invite_completion')
         is distinct from completion then
    -- Auth writes the password and app metadata in one admin request. A later
    -- invite request cannot claim the first password from an earlier recovery.
    update private.kitsunezaki_admin_invite_state
    set granted_at = pg_catalog.clock_timestamp(),
        completed_receipt_id = (completion ->> 'receipt_id')::uuid
    where user_id = new.id
      and tracked_by_invite_setup
      and new.email_confirmed_at is not null
      and first_password_transaction = pg_catalog.txid_current()
      and granted_at is null;

    if not found then
      raise exception 'No eligible first password update for this admin invitation';
    end if;

    insert into public.admin_users (user_id)
    values (new.id)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

revoke execute on function private.kitsunezaki_finalize_admin_invite()
  from public, anon, authenticated;

drop trigger if exists kitsunezaki_grant_admin_after_first_password on auth.users;
drop trigger if exists zz_kitsunezaki_probe_any_update on auth.users;
drop trigger if exists zz_kitsunezaki_probe_password_update on auth.users;
drop trigger if exists kitsunezaki_finalize_admin_invite on auth.users;

create trigger kitsunezaki_finalize_admin_invite
  after update of encrypted_password, raw_app_meta_data on auth.users
  for each row
  when (new.invited_at is not null)
  execute function private.kitsunezaki_finalize_admin_invite();

create or replace function public.kitsunezaki_admin_invite_ready(
  p_test_email text default null,
  p_token_hash text default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from pg_catalog.pg_trigger
    where tgrelid = 'auth.users'::pg_catalog.regclass
      and tgname = 'kitsunezaki_finalize_admin_invite'
      and tgenabled in ('O', 'A')
  ) and (
    p_test_email is null or exists (
      -- Check the allowed recipient before consuming the invitation link.
      select 1 from auth.users
      where pg_catalog.lower(email) = p_test_email
        and confirmation_token = p_token_hash
        and invited_at is not null
        and email_confirmed_at is null
    )
  );
$$;

create or replace function public.kitsunezaki_admin_invite_status(
  p_user_id uuid,
  p_receipt_id uuid
)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when state.completed_receipt_id = p_receipt_id and state.granted_at is not null
        and exists (select 1 from public.admin_users where user_id = state.user_id)
        then 'granted'
      when state.tracked_by_invite_setup
        and state.first_password_transaction is null and state.granted_at is null
        then 'pending'
      else 'closed'
    end
    from private.kitsunezaki_admin_invite_state as state
    where state.user_id = p_user_id
  ), 'closed');
$$;

revoke execute on function public.kitsunezaki_admin_invite_ready(text, text),
  public.kitsunezaki_admin_invite_status(uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.kitsunezaki_admin_invite_ready(text, text),
  public.kitsunezaki_admin_invite_status(uuid, uuid)
  to service_role;

commit;
