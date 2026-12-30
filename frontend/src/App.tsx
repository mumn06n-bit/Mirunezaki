import { useLocation, Routes, Route, Navigate } from "react-router-dom";

import DataPage from "./pages/DataPage/DataPage";
import GraphPage from "./pages/GraphPage/GraphPage";
import ComparePage from "./pages/ComparePage/ComparePage";
import SettingsPage from "./pages/SettingPage/SettingPage";
import CalendarPage from "./pages/DataPage/Calendar";
import DownloadSelection from "./pages/DataPage/DownloadSelection";
import CompareSettingPage from "./pages/ComparePage/CompareSetting";
import MapPage from "./pages/SettingPage/map";
import BottomNavigation from "./components/BottomNavigation";
import AdminRoute from "./components/AdminRoute";
import AdminLoginPage from "./pages/AdminLoginPage/AdminLoginPage";
import AdminForgotPasswordPage from "./pages/AdminForgotPasswordPage/AdminForgotPasswordPage";
import AdminSetPasswordPage from "./pages/AdminSetPasswordPage/AdminSetPasswordPage";

// 画面遷移の設定
function App() {
  const location = useLocation();

  const isAdminAuthPage = ["/admin/login", "/admin/forgot-password", "/admin/set-password"]
    .includes(location.pathname);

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
        <Route path="/admin/forgot-password" element={<AdminForgotPasswordPage />} />
        <Route path="/admin/set-password" element={<AdminSetPasswordPage />} />
        <Route path="/admin/sensors" element={<AdminRoute />} />
      </Routes>

      {!isAdminAuthPage && <BottomNavigation />}
    </>
  );
}

export default App;
