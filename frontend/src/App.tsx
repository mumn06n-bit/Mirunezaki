
import { useLocation, Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";

import DataPage from "./pages/DataPage/DataPage";
import GraphPage from "./pages/GraphPage/GraphPage";
import ComparePage from "./pages/ComparePage/ComparePage";
import SettingsPage from "./pages/SettingPage/SettingPage";
import CalendarPage from "./pages/DataPage/Calendar";
import DownloadSelection from "./pages/DataPage/DownloadSelection";
import CompareSettingPage from "./pages/ComparePage/CompareSetting";
import MapPage from "./pages/SettingPage/map";
import BottomNavigation from "./components/BottomNavigation";
import AdminSensorsPage from "./pages/AdminSensorsPage/AdminSensorsPage";
import AdminLoginPage from "./pages/AdminLoginPage/AdminLoginPage";
import { supabase } from "./lib/supabase";

// 管理者画面のログインチェック・権限チェック
function AdminRoute() {
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const checkAdmin = async () => {
      setIsLoading(true);

      // ログイン状態を確認
      const { data: { session }, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError || !session) {
        if (isMounted) {
          setIsAdmin(false);
          setIsLoading(false);
        }
        return;
      }

      // 管理者権限を確認
      const { data, error } = await supabase.rpc("is_admin");

      if (isMounted) {
        setIsAdmin(!error && data === true);
        setIsLoading(false);
      }
    };

    checkAdmin();

    // ログイン状態の変化を監視
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      checkAdmin();
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // 確認中
  if (isLoading) {
    return <div>管理者権限を確認しています...</div>;
  }

  // 管理者ではない場合はログアウトしてログイン画面へ
  if (!isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  return <AdminSensorsPage />;
}

// 画面遷移の設定
function App() {
  const location = useLocation();

  // 管理者画面以外に移動したらログアウト
  useEffect(() => {
    if (location.pathname !== "/admin/sensors") {
      supabase.auth.signOut();
    }
  }, [location.pathname]);

  // ログイン画面では下部ナビゲーションを非表示
  const showBottomNavigation = location.pathname !== "/admin/login";

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/data" replace />} />

        <Route path="/data" element={<DataPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/download-selection" element={<DownloadSelection />} />

        <Route path="/graph" element={<GraphPage />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/compare-setting" element={<CompareSettingPage />} />
        <Route path="/settings" element={<SettingsPage />} />

        <Route path="/sensor-map" element={<MapPage />} />

        {/* 管理者用ページ */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/sensors" element={<AdminRoute />} />
      </Routes>

      {showBottomNavigation && <BottomNavigation />}
    </>
  );
}

export default App;
