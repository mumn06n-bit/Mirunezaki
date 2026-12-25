
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import { supabase } from "@/lib/supabase";
import "./AdminLoginPage.css";

export default function AdminLoginPage() {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    // ログイン処理
    const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        setErrorMessage("");
        setIsLoading(true);

        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        setIsLoading(false);

        if (error) {
            setErrorMessage("メールアドレスまたはパスワードが正しくありません。");
            return;
        }

        // ログイン成功後、管理者画面へ移動
        navigate("/admin/sensors", { replace: true });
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
                </form>
            </div>
        </PageLayout>
    );
}
