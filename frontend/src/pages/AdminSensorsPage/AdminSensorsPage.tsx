
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import AdminSensorCatalog from "./AdminSensorCatalog";
import "./AdminSensorsPage.css";

type SensorType = "水温" | "塩分" | "DO" | "クロロフィル";

type ConnectionStatus = "未実施" | "テスト中" | "成功" | "失敗";

type Sensor = {
  id: string;
  name: string;
  sensorId: string;
  type: SensorType;
  status: "稼働中" | "導入予定" | "廃止予定";
  active: boolean;
  connectionStatus: ConnectionStatus;
};

const SENSOR_TYPE_ORDER: SensorType[] = [
  "水温",
  "塩分",
  "DO",
  "クロロフィル",
];

// 種類ごとに並び替える
const sortSensors = (sensorList: Sensor[]): Sensor[] => {
  return sensorList
    .map((sensor, index) => ({ sensor, index }))
    .sort((a, b) => {
      const typeDifference =
        SENSOR_TYPE_ORDER.indexOf(a.sensor.type) -
        SENSOR_TYPE_ORDER.indexOf(b.sensor.type);

      return typeDifference !== 0
        ? typeDifference
        : a.index - b.index;
    })
    .map((item) => item.sensor);
};

// センサIDの重複を確認
const isDuplicateSensorId = (
  sensorId: string,
  sensorList: Sensor[],
  excludeId?: string
): boolean => {
  const normalizedId = sensorId.trim();

  if (!normalizedId || normalizedId === "未設定") {
    return false;
  }

  return sensorList.some(
    (sensor) =>
      sensor.id !== excludeId &&
      sensor.sensorId.trim() === normalizedId
  );
};

const initialSensors: Sensor[] = [
  {
    id: "water",
    name: "水温",
    sensorId: "未設定",
    type: "水温",
    status: "稼働中",
    active: true,
    connectionStatus: "未実施",
  },
  {
    id: "salinity",
    name: "塩分",
    sensorId: "未設定",
    type: "塩分",
    status: "稼働中",
    active: true,
    connectionStatus: "未実施",
  },
  {
    id: "do1",
    name: "DO01",
    sensorId: "未設定",
    type: "DO",
    status: "稼働中",
    active: true,
    connectionStatus: "未実施",
  },
  {
    id: "do2",
    name: "DO02",
    sensorId: "未設定",
    type: "DO",
    status: "廃止予定",
    active: false,
    connectionStatus: "未実施",
  },
  {
    id: "do3",
    name: "DO03",
    sensorId: "未設定",
    type: "DO",
    status: "稼働中",
    active: true,
    connectionStatus: "未実施",
  },
];

export default function AdminSensorsPage({ token }: { token: string }) {
  const navigate = useNavigate();

  // 編集中のセンサ情報
  const [sensors, setSensors] = useState(initialSensors);

  // 保存済みのセンサ情報
  const [savedSensors, setSavedSensors] = useState(initialSensors);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newType, setNewType] = useState<SensorType>("DO");
  const [newName, setNewName] = useState("");
  const [newSensorId, setNewSensorId] = useState("");
  
  // 保存時のエラー
  const [saveErrors, setSaveErrors] = useState<string[]>([]);

  // 保存完了メッセージ
  const [saveMessage, setSaveMessage] = useState("");

  // 新規センサのID重複判定
  const isNewSensorIdDuplicate = isDuplicateSensorId(
    newSensorId,
    sensors
  );

  // 保存されていない変更があるか
  const hasUnsavedChanges =
    JSON.stringify(sensors) !== JSON.stringify(savedSensors);

  // センサ一覧の開閉
  const handleToggle = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  // センサ情報の更新
  const handleUpdate = (
    id: string,
    key: "type" | "name" | "sensorId" | "active",
    value: string | boolean
  ) => {
    setSensors((prev) => {
      const updatedSensors = prev.map((sensor) =>
        sensor.id === id ? { ...sensor, [key]: value } : sensor
      );

      return key === "type"
        ? sortSensors(updatedSensors)
        : updatedSensors;
    });

    setSaveErrors([]);
    setSaveMessage("");
  };

  // 接続テスト
  const handleConnectionTest = (id: string) => {
    const targetSensor = sensors.find((sensor) => sensor.id === id);

    if (!targetSensor || targetSensor.connectionStatus === "テスト中") {
      return;
    }

    setSensors((prev) =>
      prev.map((sensor) =>
        sensor.id === id
          ? { ...sensor, connectionStatus: "テスト中" }
          : sensor
      )
    );

    setSaveErrors([]);
    setSaveMessage("");

    // 現段階では画面確認用の仮動作
    window.setTimeout(() => {
      const result: ConnectionStatus =
        Math.random() < 0.8 ? "成功" : "失敗";

      setSensors((prev) =>
        prev.map((sensor) =>
          sensor.id === id
            ? { ...sensor, connectionStatus: result }
            : sensor
        )
      );
    }, 1000);
  };

  // センサの追加欄を開く
  const handleOpenAdd = () => {
    if (showAddForm) {
      setShowAddForm(false);
      setExpandedId(null);
      setNewName("");
      setNewSensorId("");
      setNewType("DO");
      return;
    }

    setNewName("");
    setNewSensorId("");
    setNewType("DO");
    setShowAddForm(true);
    setExpandedId(null);
  };

  // センサを一覧に追加（この時点ではまだ保存されない）
  const handleAdd = () => {
    if (
      !newName.trim() ||
      !newSensorId.trim() ||
      isNewSensorIdDuplicate
    ) {
      return;
    }

    const newSensor: Sensor = {
      id: `new-${Date.now()}`,
      name: newName.trim(),
      sensorId: newSensorId.trim(),
      type: newType,
      status: "導入予定",
      active: false,
      connectionStatus: "未実施",
    };

    setSensors((prev) => sortSensors([...prev, newSensor]));

    setNewName("");
    setNewSensorId("");
    setNewType("DO");
    setShowAddForm(false);
    setExpandedId(null);

    setSaveErrors([]);
    setSaveMessage("");
  };

  // センサを一覧から削除（この時点ではまだ保存されない）
  const handleDelete = (id: string) => {
    setSensors((prev) => prev.filter((sensor) => sensor.id !== id));
    setExpandedId(null);

    setSaveErrors([]);
    setSaveMessage("");
  };

  // 新規登録をキャンセル
  const handleCancelAdd = () => {
    setShowAddForm(false);
    setExpandedId(null);
    setNewName("");
    setNewSensorId("");
    setNewType("DO");
  };

  // 保存時のチェック
  const handleSave = () => {
    const errors: string[] = [];

    // 新規登録欄が開いたままの場合
    if (showAddForm) {
      errors.push(
        "新規センサの登録欄が開いています。登録またはキャンセルしてください。"
      );
    }

    // センサIDの重複チェック
    sensors.forEach((sensor) => {
      if (
        isDuplicateSensorId(
          sensor.sensorId,
          sensors,
          sensor.id
        )
      ) {
        errors.push(
          `「${sensor.name}」のセンサIDが他のセンサと重複しています。`
        );
      }
    });

    // 接続テストの失敗チェック
    sensors.forEach((sensor) => {
      if (sensor.connectionStatus === "失敗") {
        errors.push(
          `「${sensor.name}」の接続テストに失敗しています。再テストしてください。`
        );
      }

      if (sensor.connectionStatus === "テスト中") {
        errors.push(
          `「${sensor.name}」の接続テストが完了していません。`
        );
      }
    });

    // 問題があれば保存しない
    if (errors.length > 0) {
      setSaveErrors(errors);
      setSaveMessage("");
      return;
    }

    // 問題がなければ保存済みの状態を更新
    const sortedSensors = sortSensors(sensors);

    setSensors(sortedSensors);
    setSavedSensors(sortedSensors);
    setSaveErrors([]);
    setSaveMessage("保存しました。");

  };

  // 管理者画面から戻る
  const handleBack = () => {
    navigate(-1);
  };

  // 接続テストの表示
  const renderConnectionStatus = (sensor: Sensor) => {
    switch (sensor.connectionStatus) {
      case "テスト中":
        return (
          <span className="admin-status-testing">
            テスト中...
          </span>
        );

      case "成功":
        return (
          <span className="admin-status-success">
            <span className="admin-status-icon">✓</span>
            <span className="admin-status-note">成功</span>
          </span>
        );

      case "失敗":
        return (
          <span className="admin-status-failure">
            <span className="admin-status-icon">×</span>
            <span className="admin-status-note">失敗</span>
          </span>
        );

      default:
        return (
          <span className="admin-connection-status">
            <span className="admin-status-pending">－</span>
            <span className="admin-status-note">未実施</span>
          </span>
        );
    }
  };

  return (
    <PageLayout
      title="管理者画面"
      className="admin-sensors-page"
      showBackButton={true}
      onBackClick={handleBack}
    >
      <div className="admin-sensors-container">

        <div className="admin-sensor-list">
          {sensors.map((sensor) => {
            const isExpanded = expandedId === sensor.id;

            const isSensorIdDuplicate = isDuplicateSensorId(
              sensor.sensorId,
              sensors,
              sensor.id
            );

            return (
              <div className="admin-sensor-item" key={sensor.id}>
                {/* センサ一覧 */}
                <button
                  type="button"
                  className={`admin-sensor-row ${isExpanded ? "is-expanded" : ""
                    }`}
                  onClick={() => handleToggle(sensor.id)}
                  aria-expanded={isExpanded}
                >
                  <span className="admin-sensor-name">
                    {sensor.name}
                  </span>

                  <span className="admin-sensor-id">
                    ID:
                    {sensor.sensorId === "未設定"
                      ? "－－"
                      : sensor.sensorId}
                  </span>

                  <span className="admin-sensor-chevron">
                    {isExpanded ? "▲" : "▼"}
                  </span>
                </button>

                {/* 展開する設定欄 */}
                {isExpanded && (
                  <div className="admin-sensor-detail">
                    <div className="admin-sensor-detail-heading">
                      <span>{sensor.name}</span>
                      <span>
                        ID:
                        {sensor.sensorId === "未設定"
                          ? "－－"
                          : sensor.sensorId}
                      </span>
                    </div>

                    <div className="admin-sensor-detail-content">
                      <div className="admin-sensor-field">
                        <label htmlFor={`type-${sensor.id}`}>
                          種類
                        </label>

                        <select
                          id={`type-${sensor.id}`}
                          value={sensor.type}
                          onChange={(e) =>
                            handleUpdate(
                              sensor.id,
                              "type",
                              e.target.value as SensorType
                            )
                          }
                        >
                          <option value="水温">水温</option>
                          <option value="塩分">塩分</option>
                          <option value="DO">DO</option>
                          <option value="クロロフィル">
                            クロロフィル
                          </option>
                        </select>
                      </div>

                      <div className="admin-sensor-field">
                        <label htmlFor={`name-${sensor.id}`}>
                          センサ名
                        </label>

                        <input
                          id={`name-${sensor.id}`}
                          type="text"
                          value={sensor.name}
                          onChange={(e) =>
                            handleUpdate(
                              sensor.id,
                              "name",
                              e.target.value
                            )
                          }
                        />
                      </div>

                      <div className="admin-sensor-field">
                        <label htmlFor={`sensor-id-${sensor.id}`}>
                          センサID
                        </label>

                        <div className="admin-sensor-input-area">
                          <input
                            id={`sensor-id-${sensor.id}`}
                            type="text"
                            value={
                              sensor.sensorId === "未設定"
                                ? ""
                                : sensor.sensorId
                            }
                            placeholder="センサIDを入力"
                            onChange={(e) =>
                              handleUpdate(
                                sensor.id,
                                "sensorId",
                                e.target.value || "未設定"
                              )
                            }
                          />

                          {isSensorIdDuplicate && (
                            <span className="admin-input-error">
                              このIDは既に使用されています
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="admin-sensor-field">
                        <span>接続テスト</span>

                        <button
                          type="button"
                          className="admin-connection-test-button"
                          onClick={() =>
                            handleConnectionTest(sensor.id)
                          }
                          disabled={
                            sensor.connectionStatus === "テスト中"
                          }
                        >
                          {renderConnectionStatus(sensor)}
                        </button>
                      </div>

                      <div className="admin-sensor-detail-bottom">
                        <label className="admin-active-toggle">
                          <span>有効化</span>

                          <input
                            type="checkbox"
                            checked={sensor.active}
                            onChange={(e) =>
                              handleUpdate(
                                sensor.id,
                                "active",
                                e.target.checked
                              )
                            }
                          />

                          <span className="admin-toggle-slider" />
                        </label>

                        <button
                          type="button"
                          className="admin-sensor-delete"
                          onClick={() => handleDelete(sensor.id)}
                        >
                          削除
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <AdminSensorCatalog token={token} />

          {/* 新規登録用の箱 */}
          {showAddForm && (
            <div className="admin-sensor-item">
              <button
                type="button"
                className={`admin-sensor-row ${expandedId === "new-sensor" ? "is-expanded" : ""
                  }`}
                onClick={() => handleToggle("new-sensor")}
                aria-expanded={expandedId === "new-sensor"}
              >
                <span className="admin-sensor-name">
                  {newName.trim() || "－－"}
                </span>

                <span className="admin-sensor-id">
                  ID:{newSensorId.trim() || "－－"}
                </span>

                <span className="admin-sensor-chevron">
                  {expandedId === "new-sensor" ? "▲" : "▼"}
                </span>
              </button>

              {expandedId === "new-sensor" && (
                <div className="admin-sensor-detail">
                  <div className="admin-sensor-detail-heading">
                    <span>新規センサ</span>
                    <span>
                      ID:{newSensorId.trim() || "－－"}
                    </span>
                  </div>

                  <div className="admin-sensor-detail-content">
                    <div className="admin-sensor-field">
                      <label htmlFor="new-sensor-type">
                        種類
                      </label>

                      <select
                        id="new-sensor-type"
                        value={newType}
                        onChange={(e) =>
                          setNewType(e.target.value as SensorType)
                        }
                      >
                        <option value="水温">水温</option>
                        <option value="塩分">塩分</option>
                        <option value="DO">DO</option>
                        <option value="クロロフィル">
                          クロロフィル
                        </option>
                      </select>
                    </div>

                    <div className="admin-sensor-field">
                      <label htmlFor="new-sensor-name">
                        センサ名
                      </label>

                      <input
                        id="new-sensor-name"
                        type="text"
                        value={newName}
                        onChange={(e) =>
                          setNewName(e.target.value)
                        }
                        placeholder="例：DO04"
                      />
                    </div>

                    <div className="admin-sensor-field">
                      <label htmlFor="new-sensor-id">
                        センサID
                      </label>

                      <div className="admin-sensor-input-area">
                        <input
                          id="new-sensor-id"
                          type="text"
                          value={newSensorId}
                          onChange={(e) =>
                            setNewSensorId(e.target.value)
                          }
                          placeholder="センサIDを入力"
                        />

                        {isNewSensorIdDuplicate && (
                          <span className="admin-input-error">
                            このIDは既に使用されています
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="admin-sensor-add-buttons">
                      <button
                        type="button"
                        className="admin-sensor-save"
                        onClick={handleAdd}
                        disabled={
                          !newName.trim() ||
                          !newSensorId.trim() ||
                          isNewSensorIdDuplicate
                        }
                      >
                        登録
                      </button>

                      <button
                        type="button"
                        className="admin-sensor-cancel"
                        onClick={handleCancelAdd}
                      >
                        キャンセル
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* センサ追加ボタン */}
          <div className="admin-sensor-add-area">
            <button
              type="button"
              className="admin-sensor-add-button"
              onClick={handleOpenAdd}
            >
              <span className="admin-add-icon">＋</span>
              センサ追加
            </button>
          </div>
        </div>

        {/* 保存時のエラー表示 */}
        {saveErrors.length > 0 && (
          <div className="admin-save-errors" role="alert">
            <p>以下の問題があるため保存できません。</p>

            <ul>
              {saveErrors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 保存完了メッセージ */}
        {saveMessage && (
          <p className="admin-save-message" role="status">
            {saveMessage}
          </p>
        )}

        {/* 未保存状態の表示 */}
        {hasUnsavedChanges && (
          <p className="admin-unsaved-message">
            未保存の変更があります
          </p>
        )}

        {/* 保存ボタン */}
        <div className="admin-sensors-save-area">
          <button
            type="button"
            className="admin-sensors-save-button"
            onClick={handleSave}
          >
            保存
          </button>
        </div>

      </div>
    </PageLayout>
  );
}
