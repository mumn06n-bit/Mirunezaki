import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import { getSupabaseAuth } from "@/lib/supabase";
import "../AdminLoginPage/AdminLoginPage.css";

export default function AdminForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending || isSent) return;

    setErrorMessage("");
    const supabase = getSupabaseAuth();
    if (!supabase) {
      setErrorMessage("管理者ログインの接続設定を確認してください。");
      return;
    }

    setIsSending(true);
    try {
      const redirectTo = new URL("/admin/set-password", window.location.origin).href;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });

      if (error) {
        setErrorMessage("メールの送信を受け付けられませんでした。時間をおいて再度お試しください。");
        return;
      }

      setIsSent(true);
    } catch {
      setErrorMessage("メールの送信を受け付けられませんでした。時間をおいて再度お試しください。");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <PageLayout
      title="パスワード再設定"
      className="admin-login-page"
      showBackButton
      onBackClick={() => navigate("/admin/login", { replace: true })}
    >
      <div className="admin-login-container">
        {isSent ? (
          <div className="admin-login-form">
            <p role="status">登録済みのメールアドレスであれば、再設定用のメールが届きます。</p>
            <Link className="admin-login-link" to="/admin/login">ログイン画面へ戻る</Link>
          </div>
        ) : (
          <form className="admin-login-form" onSubmit={handleSubmit}>
            <div className="admin-login-field">
              <label htmlFor="admin-reset-email">メールアドレス</label>
              <input
                id="admin-reset-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </div>
            {errorMessage && <p className="admin-login-error" role="alert">{errorMessage}</p>}
            <button type="submit" className="admin-login-button" disabled={isSending}>
              {isSending ? "送信中…" : "再設定メールを送る"}
            </button>
          </form>
        )}
      </div>
    </PageLayout>
  );
}
