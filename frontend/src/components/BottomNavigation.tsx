import { NavLink, useLocation } from "react-router-dom";
import "./BottomNavigation.css";
import { Icons } from "@/components/materials";

export default function BottomNavigation() {
  const location = useLocation();

  const isDataActive =
    location.pathname === "/data" ||
    location.pathname === "/calendar";

  const isCompareActive =
    location.pathname === "/compare" ||
    location.pathname === "/compare-setting";

  // 歯車アイコンを白くするページの判定
  const isSettingsWhite =
    location.pathname === "/sensor-map" ||
    location.pathname === "/admin/login" ||
    location.pathname === "/admin/sensors";

  // CSVダウンロードページを開いているか判定
  const isDownloadPage = location.pathname === "/download-selection";

  return (
    <nav className="bottom-navigation">
      <NavLink
        to="/data"
        className={isDataActive ? "nav-item active" : isDownloadPage
          ? "nav-item download-page-data"
          : "nav-item"
        }
      >
        <Icons.Newspaper size={40} />
      </NavLink>

      <NavLink
        to="/graph"
        className={({ isActive }) =>
          isActive ? "nav-item active" : "nav-item"
        }
      >
        <Icons.ChartLine size={40} />
      </NavLink>

      <NavLink
        to="/compare"
        className={isCompareActive ? "nav-item active" : "nav-item"}
      >
        <Icons.ChartNoAxesCombined size={40} />
      </NavLink>

      <NavLink
        to="/settings"
        className={({ isActive }) =>
          [
            "nav-item",
            isActive ? "active" : "",
            isSettingsWhite ? "map-page-settings" : "",
          ]
            .filter(Boolean)
            .join(" ")
        }
      >
        <Icons.Settings size={40} />
      </NavLink>
    </nav>
  );
}