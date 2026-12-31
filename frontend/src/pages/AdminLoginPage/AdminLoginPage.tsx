
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import { getSupabaseAuth } from "@/lib/supabase";
import "./AdminLoginPage.css";

export default function AdminLoginPage() {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (isLoading) return;

        setErrorMessage("");
        setIsLoading(true);

        try {
            const supabase = getSupabaseAuth();
            if (!supabase) {
                setErrorMessage("管理者ログインの接続設定を確認してください。");
                return;
            }

            const { data, error } = await supabase.auth.signInWithPassword({
                email: email.trim(),
                password,
            });

            if (error?.code === "invalid_credentials") {
                setErrorMessage("メールアドレスまたはパスワードが正しくありません。");
                return;
            }
            if (error || !data.session) {
                setErrorMessage("ログインできませんでした。入力内容や接続状況を確認してください。");
                return;
            }

            navigate("/admin/sensors", { replace: true });
        } catch {
            setErrorMessage("ログインできませんでした。接続状況を確認してください。");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <PageLayout
            title="ログイン"
            className="admin-login-page"
            showBackButton={true}
            onBackClick={() => navigate("/settings", { replace: true })}
        >
            <div className="admin-login-container">
                <form className="admin-login-form" onSubmit={handleLogin}>
                    <h2>管理者ログイン</h2>

                    <div className="admin-login-field">
                        <label htmlFor="admin-email">
                            メールアドレス
                        </label>
                        <input
                            id="admin-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="メールアドレスを入力"
                            autoComplete="username"
                            required
                        />
                    </div>

                    <div className="admin-login-field">
                        <label htmlFor="admin-password">
                            パスワード
                        </label>
                        <input
                            id="admin-password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="パスワードを入力"
                            autoComplete="current-password"
                            required
                        />
                    </div>

                    {errorMessage && (
                        <p className="admin-login-error">
                            {errorMessage}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="admin-login-button"
                        disabled={isLoading}
                    >
                        {isLoading ? "ログイン中..." : "ログイン"}
                    </button>
                    <Link className="admin-login-forgot-password" to="/admin/forgot-password">
                        パスワードを忘れた場合
                    </Link>
                </form>
            </div>
        </PageLayout>
    );
}
