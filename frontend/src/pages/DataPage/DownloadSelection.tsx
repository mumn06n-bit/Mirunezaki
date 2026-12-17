import { useEffect, useState } from "react";
import PageLayout from "@/components/PageLayout";
import type { HelpStep } from "@/components/HelpOverlay";
import "./DownloadSelection.css";

const DOWNLOAD_ITEMS = [
  { id: "outsideTemp", label: "気温" },
  { id: "waterTemp", label: "水温" },
  { id: "salinity", label: "塩分濃度" },
  { id: "oxygen1", label: "溶存酸素 DO01" },
  { id: "oxygen2", label: "溶存酸素 DO02" },
  { id: "oxygen3", label: "溶存酸素 DO03" },
] as const;

type DownloadItemId = (typeof DOWNLOAD_ITEMS)[number]["id"];

const DOWNLOAD_PERIODS = [
  { id: "all", label: "全期間" },
  { id: "month", label: "直近1ヶ月" },
  { id: "week", label: "直近1週間" },
  { id: "today", label: "今日" },
] as const;

type DownloadPeriod =
  | (typeof DOWNLOAD_PERIODS)[number]["id"]
  | "custom";

// 日本時間の今日の日付を取得
const getJSTToday = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
};

// 日本時間の日時を YYYYMMDDHHmmss 形式で取得
const getJSTTimestamp = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${getPart("year")}${getPart("month")}${getPart("day")}${getPart("hour")}${getPart("minute")}${getPart("second")}`;
};

// 今日から指定日数前の日付を取得
const getJSTDaysAgo = (days: number) => {
  const [year, month, day] = getJSTToday().split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  date.setUTCDate(date.getUTCDate() - days);

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
};

// 今日から指定月数前の日付を取得
const getJSTMonthsAgo = (months: number) => {
  const [year, month, day] = getJSTToday().split("-").map(Number);

  const targetMonth = new Date(
    Date.UTC(year, month - 1 - months, 1)
  );

  const lastDay = new Date(
    Date.UTC(
      targetMonth.getUTCFullYear(),
      targetMonth.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();

  targetMonth.setUTCDate(Math.min(day, lastDay));

  return [
    targetMonth.getUTCFullYear(),
    String(targetMonth.getUTCMonth() + 1).padStart(2, "0"),
    String(targetMonth.getUTCDate()).padStart(2, "0"),
  ].join("-");
};

export default function DownloadSelection() {
  // 選択されているデータの種類
  const [selectedItems, setSelectedItems] = useState<DownloadItemId[]>([]);

  // データベースに存在する最も古い日付
  const [earliestDate, setEarliestDate] = useState("");

  // 選択されている期間
  const [downloadPeriod, setDownloadPeriod] =
    useState<DownloadPeriod>("all");

  // 開始日・終了日
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // ダウンロード中の状態
  const [downloadLoading, setDownloadLoading] = useState(false);

  // エラーメッセージ
  const [downloadError, setDownloadError] = useState("");

  // ヘルプ内容
  const helpSteps: HelpStep[] = [
    {
      target: "download-types",
      title: "種類の選択",
      description:
        "CSVに含めたいセンサデータの種類を選択できます。複数選択も可能です。",
    },
    {
      target: "download-select-all",
      title: "一括選択",
      description:
        "全選択・全解除ボタンから、データの種類をまとめて選択・解除できます。",
    },
    {
      target: "download-period",
      title: "期間の選択",
      description:
        "全期間・直近1ヶ月・直近1週間・今日から、ダウンロードする期間を選択できます。",
    },
    {
      target: "download-date",
      title: "日付の指定",
      description:
        "開始日と終了日を個別に指定できます。日付を変更すると、期間の選択は解除されます。",
    },
    {
      target: "download-button",
      title: "ダウンロード",
      description:
        "選択したデータの種類と期間に基づいて、CSVファイルをダウンロードできます。",
    },
  ];

  // Vercel関数からデータ期間の開始日を取得
  useEffect(() => {
    const loadDateRange = async () => {
      const today = getJSTToday();

      try {
        const response = await fetch("/api/download?metadata=1");
        if (!response.ok) {
          throw new Error("データ期間を取得できませんでした。");
        }

        const data = (await response.json()) as { earliestDate?: string };
        const oldestDate = data.earliestDate || today;
        setEarliestDate(oldestDate);
        setStartDate(oldestDate);
        setEndDate(today);
      } catch (error) {
        console.error("最も古いデータの日付の取得に失敗しました:", error);
        setEarliestDate(today);
        setStartDate(today);
        setEndDate(today);
      }
    };

    void loadDateRange();
  }, []);

  // 個別選択・解除
  const handleChange = (id: DownloadItemId) => {
    setSelectedItems((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );

    setDownloadError("");
  };

  // 全選択
  const handleSelectAll = () => {
    setSelectedItems(DOWNLOAD_ITEMS.map((item) => item.id));
    setDownloadError("");
  };

  // 全解除
  const handleClearAll = () => {
    setSelectedItems([]);
    setDownloadError("");
  };

  // 期間選択
  const handlePeriodChange = (period: DownloadPeriod) => {
    setDownloadError("");

    // 選択中のボタンをもう一度押した場合は選択解除
    if (downloadPeriod === period) {
      setDownloadPeriod("custom");
      return;
    }

    const today = getJSTToday();

    setDownloadPeriod(period);

    if (period === "all") {
      setStartDate(earliestDate || today);
      setEndDate(today);
    } else if (period === "month") {
      setStartDate(getJSTMonthsAgo(1));
      setEndDate(today);
    } else if (period === "week") {
      setStartDate(getJSTDaysAgo(7));
      setEndDate(today);
    } else if (period === "today") {
      setStartDate(today);
      setEndDate(today);
    }
  };

  // CSVダウンロード
  const handleDownload = async () => {
    if (selectedItems.length === 0 || downloadLoading) return;

    if (!startDate || !endDate) {
      setDownloadError("開始日と終了日を選択してください。");
      return;
    }

    if (startDate > endDate) {
      setDownloadError("開始日は終了日以前の日付を選択してください。");
      return;
    }

    setDownloadLoading(true);
    setDownloadError("");

    try {
      const params = new URLSearchParams({
        startDate,
        endDate,
        items: selectedItems.join(","),
      });
      const response = await fetch(`/api/download?${params.toString()}`);

      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(result?.error || "CSVのダウンロードに失敗しました。");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sensor_readings_${getJSTTimestamp()}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("CSVダウンロードエラー:", error);
      setDownloadError(
        error instanceof Error
          ? error.message
          : "CSVのダウンロードに失敗しました。"
      );
    } finally {
      setDownloadLoading(false);
    }
  };

  const allSelected =
    selectedItems.length === DOWNLOAD_ITEMS.length;

  return (
    <PageLayout
      title="ダウンロード"
      showBackButton
      className="download-selection-page"
      helpSteps={helpSteps}
    >
      <section className="download-selection-area">

        {/* データの種類 */}
        <div className="download-setting-section">
          <div className="download-section-header">
            <p className="download-section-title">種類</p>

            <div
              className="download-selection-controls"
              data-help-target="download-select-all"
            >
              <button
                type="button"
                onClick={handleSelectAll}
                disabled={allSelected || downloadLoading}
              >
                全選択
              </button>

              <button
                type="button"
                onClick={handleClearAll}
                disabled={selectedItems.length === 0 || downloadLoading}
              >
                全解除
              </button>
            </div>
          </div>

          <div
            className="download-selection-list"
            data-help-target="download-types"
          >
            {DOWNLOAD_ITEMS.map((item) => (
              <div
                key={item.id}
                className="download-selection-item"
              >
                <input
                  id={`download-item-${item.id}`}
                  type="checkbox"
                  checked={selectedItems.includes(item.id)}
                  onChange={() => handleChange(item.id)}
                  disabled={downloadLoading}
                />

                <label htmlFor={`download-item-${item.id}`}>
                  {item.label}
                </label>
              </div>
            ))}
          </div>

          <p className="download-selection-count">
            {selectedItems.length} / {DOWNLOAD_ITEMS.length} 種類選択中
          </p>
        </div>

        <hr className="download-setting-divider" />

        {/* ダウンロード期間 */}
        <div className="download-setting-section">
          <p className="download-section-title">
            期間
          </p>

          {/* 期間選択ボタン */}
          <div
            className="download-period-options"
            data-help-target="download-period"
          >
            {DOWNLOAD_PERIODS.map((period) => (
              <button
                key={period.id}
                type="button"
                className={`download-period-button ${downloadPeriod === period.id ? "selected" : ""
                  }`}
                onClick={() => handlePeriodChange(period.id)}
                disabled={downloadLoading}
                aria-pressed={downloadPeriod === period.id}
              >
                {period.label}
              </button>
            ))}
          </div>

          {/* 開始日・終了日 */}
          <div data-help-target="download-date">
            {/* 開始日 */}
            <div className="download-date-field">
              <label htmlFor="download-start-date">開始日</label>

              <input
                id="download-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDownloadPeriod("custom");
                  setDownloadError("");
                }}
                disabled={downloadLoading}
              />
            </div>

            {/* 終了日 */}
            <div className="download-date-field">
              <label htmlFor="download-end-date">終了日</label>

              <input
                id="download-end-date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDownloadPeriod("custom");
                  setDownloadError("");
                }}
                disabled={downloadLoading}
              />
            </div>
          </div>
        </div>

        {/* エラーメッセージ */}
        {downloadError && (
          <p className="download-selection-message">
            {downloadError}
          </p>
        )}

        {/* CSVダウンロードボタン */}
        <div
          className="download-button-area"
          data-help-target="download-button"
        >
          <button
            type="button"
            className="download-selection-button"
            onClick={handleDownload}
            disabled={selectedItems.length === 0 || downloadLoading}
          >
            {downloadLoading
              ? "ダウンロード中..."
              : "CSVダウンロード"}
          </button>
        </div>

      </section>
    </PageLayout>
  );
}
