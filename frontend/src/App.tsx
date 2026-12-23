import { useLocation, Routes, Route, Navigate } from "react-router-dom";

import DataPage from "./pages/DataPage/DataPage";
import GraphPage from "./pages/GraphPage/GraphPage";
import ComparePage from "./pages/ComparePage/ComparePage";
import SettingsPage from "./pages/SettingPage/SettingPage";
import CalendarPage from "./pages/DataPage/Calendar";//カレンダー
import DownloadSelection from "./pages/DataPage/DownloadSelection";//CSVダウンロード選択
import CompareSettingPage from "./pages/ComparePage/CompareSetting"
import MapPage from "./pages/SettingPage/map";//マップ用ページ 
import BottomNavigation from "./components/BottomNavigation";
import AdminSensorsPage from "./pages/AdminSensorsPage/AdminSensorsPage";//管理者用ページ

//画面遷移の設定
function App() {
  const location = useLocation();

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/data" replace />} />
        
        <Route path="/data" element={<DataPage />} />
        {/* カレンダーへの遷移 */}
        <Route path="/calendar" element={<CalendarPage />} />

        {/* CSVダウンロード種類選択画面 */}
        <Route path="/download-selection" element={<DownloadSelection />} />

        <Route path="/graph" element={<GraphPage />} />
        <Route path="/compare" element={<ComparePage />} />

        {/* 比較設定画面への遷移 */}
        <Route path="/compare-setting" element={<CompareSettingPage />}/>
        <Route path="/settings" element={<SettingsPage />} />

        <Route path="/sensor-map" element={<MapPage />} />
        {/* 管理者用ページへの遷移 */}
        <Route path="/admin/sensors" element={<AdminSensorsPage />} />
      </Routes>

      <BottomNavigation />
    </>
  );
}

export default App;
