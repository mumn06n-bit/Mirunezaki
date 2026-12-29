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

// 画面遷移の設定
function App() {
  const location = useLocation();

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
