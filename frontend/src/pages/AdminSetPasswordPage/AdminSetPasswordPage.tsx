import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import { createPasswordSetupAuth } from "@/lib/supabase";
import "../AdminLoginPage/AdminLoginPage.css";

const PASSWORD_UPDATE_ERROR = "パスワードを設定できませんでした。時間をおいて再度お試しください。";

function readPasswordLink(hash: string) {
  const params = new URLSearchParams(hash.slice(1));
  const type = params.get("type");
  const tokenHash = params.get("token_hash");

  if (!tokenHash || (type !== "invite" && type !== "recovery")) return null;
  return { token_hash: tokenHash, type } as const;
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

    auth.current ??= createPasswordSetupAuth();
    if (!auth.current) {
      setErrorMessage("管理者ログインの接続設定を確認してください。");
      return;
    }

    setErrorMessage("");
    setIsSaving(true);
    try {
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
          error.code === "weak_password" && error.message.trim()
            ? `パスワードの条件を満たしていません。 ${error.message}`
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
              <input id="admin-new-password" name="password" type="password" autoComplete="new-password" required />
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
