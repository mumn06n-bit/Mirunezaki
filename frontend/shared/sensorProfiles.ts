// 元APIのCSVの列位置は0始まり。バッテリ電圧はDBに保存しない。
export const CSV_COMMON_INDEX = {
  deviceId: 0,
  observedAtUtc: 1,
  batteryVoltage: 2,
} as const;

export type SensorProfileKey =
  | "water_temperature"
  | "salinity"
  | "do"
  | "chlorophyll";

export type SensorReadingColumn =
  | "outside_temp"
  | "water_temp"
  | "salinity"
  | "do_percent"
  | "do_mgl"
  | "chlorophyll_ppb"
  | "turbidity_ftu"
  | "pos1"
  | "pos2"
  | "pos3";

export type SensorMetric = {
  key: string;
  column: SensorReadingColumn;
  label: string;
  unit: string;
  visibility: "screen-and-csv" | "csv-only";
};

export type SensorProfile = {
  label: string;
  readingColumns: Readonly<Partial<Record<SensorReadingColumn, number>>>;
  metrics: readonly SensorMetric[];
};

const positionColumns = { pos1: 7, pos2: 8, pos3: 9 } as const;

// readingColumnsは保存するDB列、metricsは公開画面・CSVで使う項目。
// 外気温・水温を保存するのは水温専用機のみ。各インデックスは元CSVの列位置。
export const SENSOR_PROFILES = {
  water_temperature: {
    label: "水温専用機",
    readingColumns: { outside_temp: 3, water_temp: 4 },
    metrics: [
      {
        key: "outsideTemp",
        column: "outside_temp",
        label: "外気温",
        unit: "℃",
        visibility: "screen-and-csv",
      },
      {
        key: "waterTemp",
        column: "water_temp",
        label: "水温",
        unit: "℃",
        visibility: "screen-and-csv",
      },
    ],
  },
  salinity: {
    label: "塩分",
    // インデックス3〜5の外気温・水温・電気伝導度は保存対象から除く。
    readingColumns: { salinity: 6, ...positionColumns },
    metrics: [
      {
        key: "salinity",
        column: "salinity",
        label: "塩分濃度",
        unit: "‰",
        visibility: "screen-and-csv",
      },
    ],
  },
  do: {
    label: "溶存酸素",
    readingColumns: {
      do_percent: 5,
      do_mgl: 6,
      ...positionColumns,
    },
    metrics: [
      {
        key: "doMgl",
        column: "do_mgl",
        label: "溶存酸素濃度",
        unit: "mg/L",
        visibility: "screen-and-csv",
      },
      {
        key: "doPercent",
        column: "do_percent",
        label: "溶存酸素割合",
        unit: "%",
        visibility: "csv-only",
      },
    ],
  },
  chlorophyll: {
    label: "クロロフィル",
    readingColumns: {
      chlorophyll_ppb: 5,
      turbidity_ftu: 6,
    },
    metrics: [
      {
        key: "chlorophyll",
        column: "chlorophyll_ppb",
        label: "クロロフィル",
        unit: "ppb",
        visibility: "screen-and-csv",
      },
      {
        key: "turbidity",
        column: "turbidity_ftu",
        label: "濁度",
        unit: "FTU",
        visibility: "screen-and-csv",
      },
    ],
  },
} as const satisfies Record<SensorProfileKey, SensorProfile>;
