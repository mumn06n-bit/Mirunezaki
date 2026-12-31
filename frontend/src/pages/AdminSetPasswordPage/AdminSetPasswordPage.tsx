import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import { createPasswordSetupAuth } from "@/lib/supabase";
import "../AdminLoginPage/AdminLoginPage.css";

const PASSWORD_UPDATE_ERROR = "パスワードを設定できませんでした。時間をおいて再度お試しください。";
const PASSWORD_REQUIREMENTS = "パスワードは最低6文字以上、小文字・大文字・数字を含めてください";

function readPasswordLink(hash: string) {
  const params = new URLSearchParams(hash.slice(1));
  const type = params.get("type");
  const tokenHash = params.get("token_hash");

  if (!tokenHash || (type !== "invite" && type !== "recovery")) return null;
  return { token_hash: tokenHash, type } as const;
}

async function completeInvite(tokenHash: string, password: string): Promise<string | null> {
  if (password.length < 6 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return PASSWORD_REQUIREMENTS;
  }

  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  };
  const verification = await fetch("/api/admin-invite-setup", {
    ...options,
    body: JSON.stringify({ step: "verify", tokenHash }),
  });
  const verified = await verification.json();
  if (!verification.ok || verified.verified !== true) {
    return typeof verified.error === "string" ? verified.error : PASSWORD_UPDATE_ERROR;
  }

  const completion = await fetch("/api/admin-invite-setup", {
    ...options,
    body: JSON.stringify({ step: "complete", tokenHash, password }),
  });
  const result = await completion.json();
  if (completion.ok && result.configured === true) return null;
  return typeof result.error === "string" ? result.error : PASSWORD_UPDATE_ERROR;
}

export default function AdminSetPasswordPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [passwordLink] = useState(() => readPasswordLink(hash));
  const auth = useRef<ReturnType<typeof createPasswordSetupAuth>>(null);
  const linkVerified = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordLink || isSaving || isSaved) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = fields.get("password");
    if (typeof password !== "string" || !password || password !== fields.get("confirmation")) {
      setErrorMessage("確認用のパスワードが一致していません。");
      return;
    }

    setErrorMessage("");
    setIsSaving(true);
    try {
      if (passwordLink.type === "invite") {
        const error = await completeInvite(passwordLink.token_hash, password);
        if (error) {
          setErrorMessage(error);
          return;
        }

        navigate("/admin/set-password", { replace: true });
        form.reset();
        setIsSaved(true);
        return;
      }

      auth.current ??= createPasswordSetupAuth();
      if (!auth.current) {
        setErrorMessage("管理者ログインの接続設定を確認してください。");
        return;
      }

      if (!linkVerified.current) {
        const { data, error } = await auth.current.auth.verifyOtp(passwordLink);
        if (error || !data.session) {
          setErrorMessage("メールのリンクを確認できませんでした。期限切れの場合は新しいメールを受け取ってください。");
          return;
        }

        linkVerified.current = true;
        navigate("/admin/set-password", { replace: true });
      }

      const { error } = await auth.current.auth.updateUser({ password });
      if (error) {
        setErrorMessage(
          error.code === "weak_password"
            ? PASSWORD_REQUIREMENTS
            : PASSWORD_UPDATE_ERROR,
        );
        return;
      }

      form.reset();
      auth.current = null;
      setIsSaved(true);
    } catch {
      setErrorMessage(PASSWORD_UPDATE_ERROR);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <PageLayout
      title="パスワード設定"
      className="admin-login-page"
      showBackButton
      onBackClick={() => navigate("/admin/login", { replace: true })}
    >
      <div className="admin-login-container">
        {isSaved ? (
          <div className="admin-login-form">
            <p role="status">パスワードを設定しました。</p>
            <Link className="admin-login-link" to="/admin/login">ログイン画面へ進む</Link>
          </div>
        ) : !passwordLink ? (
          <div className="admin-login-form">
            <p role="alert">招待メールまたは再設定メールのリンクから開いてください。</p>
            <Link className="admin-login-link" to="/admin/forgot-password">再設定メールを受け取る</Link>
          </div>
        ) : (
          <form className="admin-login-form" onSubmit={handleSubmit}>
            <div className="admin-login-field">
              <label htmlFor="admin-new-password">新しいパスワード</label>
              <p id="admin-password-requirements" className="admin-password-requirements">
                {PASSWORD_REQUIREMENTS}
              </p>
              <input
                id="admin-new-password"
                name="password"
                type="password"
                autoComplete="new-password"
                aria-describedby="admin-password-requirements"
                required
              />
            </div>
            <div className="admin-login-field">
              <label htmlFor="admin-confirm-password">新しいパスワード（確認）</label>
              <input id="admin-confirm-password" name="confirmation" type="password" autoComplete="new-password" required />
            </div>
            {errorMessage && <p className="admin-login-error" role="alert">{errorMessage}</p>}
            <button type="submit" className="admin-login-button" disabled={isSaving}>
              {isSaving ? "設定中…" : "パスワードを設定する"}
            </button>
          </form>
        )}
      </div>
    </PageLayout>
  );
}
