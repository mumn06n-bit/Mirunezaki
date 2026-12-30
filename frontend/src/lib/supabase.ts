import {
  createClient,
  type SupabaseClient,
  type SupabaseClientOptions,
} from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

function createAuthClient(options?: SupabaseClientOptions<"public">): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    || import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  try {
    return createClient(url, key, options);
  } catch {
    return null;
  }
}

export function getSupabaseAuth(): SupabaseClient | null {
  client ??= createAuthClient();
  return client;
}

export function createPasswordSetupAuth(): SupabaseClient | null {
  // メールリンクから得たセッションを、普段のログインとは別に扱う。
  return createAuthClient({
    auth: {
      storageKey: "kitsunezaki-password-setup",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
