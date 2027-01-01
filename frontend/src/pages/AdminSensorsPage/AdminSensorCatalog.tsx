import { useEffect, useId, useState } from "react";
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

const halfHourMs = 30 * 60 * 1000;
const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));
const switchTimeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function getNextSwitchTime() {
  const nextHalfHour = (Math.floor(Date.now() / halfHourMs) + 1) * halfHourMs;
  const { year, month, day, hour, minute } = Object.fromEntries(
    switchTimeFormatter.formatToParts(nextHalfHour).map(({ type, value }) => [type, value]),
  );
  return { date: `${year}-${month}-${day}`, hour, minute };
}

function CatalogSensorItem({
  sensor,
  isExpanded,
  onToggle,
}: {
  sensor: CatalogSensor;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const id = useId();
  const displayId = sensor.device_id ?? "未割り当て";
  const [draft, setDraft] = useState<{
    deviceId: string;
    switchTime: ReturnType<typeof getNextSwitchTime>;
  } | null>(null);

  const handleToggle = () => {
    if (!draft) {
      setDraft({ deviceId: sensor.device_id ?? "", switchTime: getNextSwitchTime() });
    }
    onToggle();
  };

  const updateSwitchTime = (field: keyof ReturnType<typeof getNextSwitchTime>, value: string) => {
    setDraft((current) => current && {
      ...current,
      switchTime: { ...current.switchTime, [field]: value },
    });
  };

  return (
    <li className="admin-sensor-item">
      <button
        type="button"
        className={`admin-sensor-row${isExpanded ? " is-expanded" : ""}`}
        onClick={handleToggle}
        aria-expanded={isExpanded}
      >
        <span className="admin-sensor-name">{sensor.display_name}</span>
        <span className="admin-sensor-id">ID:{displayId}</span>
        <span className="admin-sensor-chevron" aria-hidden="true">{isExpanded ? "▲" : "▼"}</span>
      </button>

      {isExpanded && draft && (
        <div className="admin-sensor-detail">
          <div className="admin-sensor-detail-heading">
            <span>{sensor.display_name}</span>
            <span>ID:{displayId}</span>
          </div>

          <div className="admin-sensor-detail-content">
            <div className="admin-sensor-field">
              <label htmlFor={`${id}-type`}>種類</label>
              <input
                id={`${id}-type`}
                type="text"
                value={SENSOR_PROFILES[sensor.profile_key]?.label ?? sensor.profile_key}
                disabled
              />
            </div>
            <div className="admin-sensor-field">
              <label htmlFor={`${id}-name`}>センサ名</label>
              <input id={`${id}-name`} type="text" value={sensor.display_name} disabled />
            </div>
            <div className="admin-sensor-field">
              <label htmlFor={`${id}-device`}>ID</label>
              <input
                id={`${id}-device`}
                type="text"
                value={draft.deviceId}
                placeholder="IDを入力"
                onChange={(event) => setDraft({ ...draft, deviceId: event.target.value })}
              />
            </div>

            <div className="admin-sensor-field admin-sensor-switch-time" role="group" aria-labelledby={`${id}-switch-time`}>
              <span id={`${id}-switch-time`}>切り替え日時</span>
              <div className="admin-sensor-switch-controls">
                <div className="admin-sensor-switch-inputs">
                  <input
                    type="date"
                    aria-label="切り替え日"
                    value={draft.switchTime.date}
                    onChange={(event) => updateSwitchTime("date", event.target.value)}
                  />
                  <div className="admin-sensor-switch-clock">
                    <select
                      aria-label="切り替え時刻の時"
                      value={draft.switchTime.hour}
                      onChange={(event) => updateSwitchTime("hour", event.target.value)}
                    >
                      {hours.map((hour) => <option key={hour} value={hour}>{hour}</option>)}
                    </select>
                    <span aria-hidden="true">:</span>
                    <select
                      aria-label="切り替え時刻の分"
                      value={draft.switchTime.minute}
                      onChange={(event) => updateSwitchTime("minute", event.target.value)}
                    >
                      <option value="00">00</option>
                      <option value="30">30</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  className="admin-sensor-switch-reset"
                  onClick={() => setDraft({ ...draft, switchTime: getNextSwitchTime() })}
                >
                  直近の時刻に自動調整
                </button>
              </div>
            </div>

            <div className="admin-sensor-field">
              <span>接続テスト</span>
              <span className="admin-connection-status">
                <span className="admin-status-pending" aria-hidden="true">－</span>
                <span className="admin-status-note">未実施</span>
              </span>
            </div>
            <div className="admin-sensor-detail-bottom">
              <label className="admin-active-toggle admin-catalog-toggle">
                <span>有効化</span>
                <input type="checkbox" disabled aria-describedby={`${id}-activation-status`} />
                <span className="admin-toggle-slider" aria-hidden="true" />
                <span className="admin-status-note" id={`${id}-activation-status`}>状態未連携</span>
              </label>
              <button
                type="button"
                className="admin-sensor-delete"
                onClick={() => { window.confirm("本当に削除しますか？"); }}
              >
                削除
              </button>
            </div>
            <p className="admin-status-note">IDと切り替え日時は画面上で確認できます。台帳への保存は準備中です。</p>
          </div>
        </div>
      )}
    </li>
  );
}

export default function AdminSensorCatalog({
  token,
  expandedId,
  onToggle,
}: {
  token: string;
  expandedId: string | null;
  onToggle: (id: string) => void;
}) {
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
            {catalog.sensors.map((sensor) => {
              const id = `catalog:${sensor.slot_key}`;
              return (
                <CatalogSensorItem
                  key={sensor.slot_key}
                  sensor={sensor}
                  isExpanded={expandedId === id}
                  onToggle={() => onToggle(id)}
                />
              );
            })}
          </ul>
        )
      )}
    </section>
  );
}
