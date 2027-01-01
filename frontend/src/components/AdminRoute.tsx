import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { getSupabaseAuth } from "@/lib/supabase";
import "@/pages/AdminLoginPage/AdminLoginPage.css";
import AdminSensorsPage from "@/pages/AdminSensorsPage/AdminSensorsPage";
import PageLayout from "./PageLayout";

type AccessStatus = "allowed" | "unauthenticated" | "forbidden" | "error";

async function checkAdminAccess(token: string, signal: AbortSignal): Promise<AccessStatus> {
  const response = await fetch("/api/admin-sensors", {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  if (response.status === 401) return "unauthenticated";
  if (response.status === 403) return "forbidden";
  if (!response.ok) return "error";

  const result = await response.json();
  return result?.isAdmin === true ? "allowed" : "error";
}

export default function AdminRoute() {
  const [supabase] = useState(getSupabaseAuth);
  // undefined はセッションの読み込み中、null は未ログイン。
  const [token, setToken] = useState<string | null>();
  const [access, setAccess] = useState<{ token: string; status: AccessStatus }>();

  useEffect(() => {
    if (!supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setToken(session?.access_token ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    void checkAdminAccess(token, controller.signal)
      .catch(() => "error" as const)
      .then((status) => {
        if (!controller.signal.aborted) setAccess({ token, status });
      });

    return () => controller.abort();
  }, [token]);

  if (!supabase) {
    return (
      <PageLayout title="管理者画面">
        <div className="admin-login-container">
          <div className="admin-login-form">
            <p role="alert">管理者ログインの接続設定を確認してください。</p>
            <Link className="admin-login-link" to="/settings">設定画面へ戻る</Link>
          </div>
        </div>
      </PageLayout>
    );
  }

  if (token === null) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!access || access.token !== token) {
    return (
      <PageLayout title="管理者画面">
        <p role="status">管理者権限を確認しています…</p>
      </PageLayout>
    );
  }

  if (access.status === "unauthenticated") {
    return <Navigate to="/admin/login" replace />;
  }
  if (access.status === "allowed") return <AdminSensorsPage token={access.token} />;

  return (
    <PageLayout title="管理者画面">
      <div className="admin-login-container">
        <div className="admin-login-form">
          <p role="alert">
            {access.status === "forbidden"
              ? "このアカウントには管理者権限がありません。"
              : "管理者権限を確認できませんでした。"}
          </p>
          <Link className="admin-login-link" to="/admin/login">ログイン画面へ戻る</Link>
        </div>
      </div>
    </PageLayout>
  );
}
