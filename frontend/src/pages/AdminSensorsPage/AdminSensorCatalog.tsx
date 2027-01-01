import { useEffect, useState } from "react";
import { SENSOR_PROFILES, type SensorProfileKey } from "../../../shared/sensorProfiles";

type CatalogSensor = {
  slot_key: string;
  display_name: string;
  profile_key: SensorProfileKey;
  device_id: string | null;
};

type CatalogState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; sensors: CatalogSensor[] };

export default function AdminSensorCatalog({ token }: { token: string }) {
  const [catalog, setCatalog] = useState<CatalogState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void fetch("/api/admin-sensors?include=catalog", {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const { sensors }: { sensors: CatalogSensor[] } = await response.json();
        if (!Array.isArray(sensors)) throw new Error("センサ台帳の取得結果が不正です。");
        if (!signal.aborted) setCatalog({ status: "ready", sensors });
      })
      .catch(() => {
        if (!signal.aborted) setCatalog({ status: "error" });
      });

    return () => controller.abort();
  }, [token]);

  return (
    <section className="admin-sensor-catalog" aria-labelledby="admin-sensor-catalog-title">
      <h2 id="admin-sensor-catalog-title">台帳から取得したセンサ</h2>
      {catalog.status === "loading" && <p role="status">センサ台帳を読み込んでいます…</p>}
      {catalog.status === "error" && <p role="alert">センサ台帳を読み込めませんでした。</p>}
      {catalog.status === "ready" && (
        catalog.sensors.length === 0 ? (
          <p>台帳にセンサが登録されていません。</p>
        ) : (
          <ul className="admin-sensor-catalog-list">
            {catalog.sensors.map((sensor) => (
              <li className="admin-sensor-item admin-sensor-row admin-sensor-catalog-row" key={sensor.slot_key}>
                <span className="admin-sensor-name">
                  {sensor.display_name}
                  <small>{SENSOR_PROFILES[sensor.profile_key]?.label ?? sensor.profile_key}</small>
                </span>
                <span className="admin-sensor-id">機器ID: {sensor.device_id ?? "未割り当て"}</span>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}
