import { supabase } from "../lib/supabase"; // ここは本番では消してください

export type SensorPosition = {
  latitude: number | null;
  longitude: number | null;
  latitudeDMS: string | null;
  longitudeDMS: string | null;
};

export type PositionKey = "salinity" | "DO01" | "DO02" | "DO03";

export type LatestSensorPositions = {
  positions: Record<PositionKey, SensorPosition>;
  datetime: string | null;
  positionDatetimes: Partial<Record<PositionKey, string>>;
};

export type SensorRecord = {
  datetime: string;
  waterTemp: number | null;
  outsideTemp: number | null;
  salinity: number | null;
  oxygen1: number | null;
  oxygen2: number | null;
  oxygen3: number | null;
  positions?: Record<PositionKey, SensorPosition>;
};

/* ここの---に囲まれたところは変更前に戻すこと */
/* ----------------------- */
const CACHE_MS = 60 * 1000;

const cache = new Map<
  string,
  { request: Promise<SensorRecord[]>; fetchedAt: number }
>();

let latestPositionsCache:
  | { request: Promise<LatestSensorPositions>; fetchedAt: number }
  | undefined;

// DBのsensor_readings 1行
type DbRow = {
  sensor_id: string;
  datetime: string;
  outside_temp: number | null;
  water_temp: number | null;
  salinity: number | null;
  do_mgl: number | null;
  pos1: number | null;
  pos2: number | null;
  pos3: number | null;
};

const POSITION_KEYS: Record<string, PositionKey> = {
  salinity: "salinity",
  do1: "DO01",
  do2: "DO02",
  do3: "DO03",
};

const COLUMNS =
  "sensor_id,datetime,outside_temp,water_temp,salinity,do_mgl,pos1,pos2,pos3";

const PAGE_SIZE = 1000;

export const toDateString = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function convertGPS(a: number, b: number, c: number) {
  const value = Math.round(a * 100);

  const latitudeDegree = Math.floor(value / 256);
  const longitudeDegree = value % 256;

  const latitudeMinute = b / 10;
  const longitudeMinute = c / 10;

  const latitudeDecimal = latitudeDegree + latitudeMinute / 60;
  const longitudeDecimal = longitudeDegree + longitudeMinute / 60;

  return {
    latitudeDecimal,
    longitudeDecimal,
    latitudeDMS: `${latitudeDegree}°${latitudeMinute.toFixed(3)}'N`,
    longitudeDMS: `${longitudeDegree}°${longitudeMinute.toFixed(3)}'E`,
  };
}

const emptyPosition = (): SensorPosition => ({
  latitude: null,
  longitude: null,
  latitudeDMS: null,
  longitudeDMS: null,
});

const toPosition = (
  a: number | null,
  b: number | null,
  c: number | null
): SensorPosition => {
  if (a === null || b === null || c === null) {
    return emptyPosition();
  }

  const gps = convertGPS(a, b, c);

  return {
    latitude: gps.latitudeDecimal,
    longitude: gps.longitudeDecimal,
    latitudeDMS: gps.latitudeDMS,
    longitudeDMS: gps.longitudeDMS,
  };
};

// 日時を日本時間のYYYY-MM-DDTHH:MM:00に変換
const toJstKey = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 16) + ":00";
};

// DBからデータを1000件ずつ取得
const fetchRows = async (
  range?: { from: string; to: string }
): Promise<DbRow[]> => {
  const rows: DbRow[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = supabase
      .from("sensor_readings")
      .select(COLUMNS);

    if (range) {
      query = query
        .gte("datetime", range.from)
        .lt("datetime", range.to);
    }

    const { data, error } = await query
      .order("datetime", { ascending: true })
      .order("sensor_id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      throw new Error(error.message);
    }

    const page = (data ?? []) as unknown as DbRow[];
    rows.push(...page);

    if (page.length < PAGE_SIZE) break;
  }

  return rows;
};

// センサーデータを取得
export const fetchSensorData = (
  date?: Date
): Promise<SensorRecord[]> => {
  const dateString = date ? toDateString(date) : "";
  const cached = cache.get(dateString);

  if (cached && Date.now() - cached.fetchedAt < CACHE_MS) {
    return cached.request;
  }

  let range: { from: string; to: string } | undefined;

  if (dateString) {
    const start = new Date(`${dateString}T00:00:00+09:00`);

    range = {
      from: start.toISOString(),
      to: new Date(
        start.getTime() + 24 * 60 * 60 * 1000
      ).toISOString(),
    };
  }

  const request = (async () => {
    const rows = await fetchRows(range);
    const records = new Map<string, SensorRecord>();

    for (const row of rows) {
      const key = toJstKey(row.datetime);
      if (!key) continue;

      let record = records.get(key);

      if (!record) {
        record = {
          datetime: key,
          waterTemp: null,
          outsideTemp: null,
          salinity: null,
          oxygen1: null,
          oxygen2: null,
          oxygen3: null,
          positions: {
            salinity: emptyPosition(),
            DO01: emptyPosition(),
            DO02: emptyPosition(),
            DO03: emptyPosition(),
          },
        };

        records.set(key, record);
      }

      if (row.sensor_id === "salinity") {
        record.outsideTemp = row.outside_temp;
        record.waterTemp = row.water_temp;
        record.salinity = row.salinity;
      } else if (row.sensor_id === "do1") {
        record.oxygen1 = row.do_mgl;
      } else if (row.sensor_id === "do2") {
        record.oxygen2 = row.do_mgl;
      } else if (row.sensor_id === "do3") {
        record.oxygen3 = row.do_mgl;
      }

      const positionKey = POSITION_KEYS[row.sensor_id];

      if (positionKey) {
        const position = toPosition(
          row.pos1,
          row.pos2,
          row.pos3
        );

        if (position.latitude !== null) {
          record.positions![positionKey] = position;
        }
      }
    }

    return [...records.values()].sort((a, b) =>
      a.datetime.localeCompare(b.datetime)
    );
  })().catch((error) => {
    cache.delete(dateString);
    throw error;
  });

  cache.set(dateString, {
    request,
    fetchedAt: Date.now(),
  });

  return request;
};

// 地図用：センサーごとの最新位置を取得
export const fetchLatestSensorPositions =
  (): Promise<LatestSensorPositions> => {
    if (
      latestPositionsCache &&
      Date.now() - latestPositionsCache.fetchedAt < CACHE_MS
    ) {
      return latestPositionsCache.request;
    }

    const request = (async () => {
      const latestPositions: Record<PositionKey, SensorPosition> = {
        salinity: emptyPosition(),
        DO01: emptyPosition(),
        DO02: emptyPosition(),
        DO03: emptyPosition(),
      };

      const latestTimes: Partial<Record<PositionKey, string>> = {};

      await Promise.all(
        Object.entries(POSITION_KEYS).map(async ([sensorId, key]) => {
          const { data, error } = await supabase
            .from("sensor_readings")
            .select("datetime,pos1,pos2,pos3")
            .eq("sensor_id", sensorId)
            .not("pos1", "is", null)
            .not("pos2", "is", null)
            .not("pos3", "is", null)
            .order("datetime", { ascending: false })
            .limit(1);

          if (error) {
            throw new Error(error.message);
          }

          const row = data?.[0] as
            | {
              datetime: string;
              pos1: number | null;
              pos2: number | null;
              pos3: number | null;
            }
            | undefined;

          if (!row) return;

          latestPositions[key] = toPosition(
            row.pos1,
            row.pos2,
            row.pos3
          );

          const jstKey = toJstKey(row.datetime);
          if (jstKey) latestTimes[key] = jstKey;
        })
      );

      const latestDatetime =
        Object.values(latestTimes)
          .filter((value): value is string => value !== undefined)
          .sort()
          .at(-1) ?? null;

      return {
        positions: latestPositions,
        datetime: latestDatetime,
        positionDatetimes: latestTimes,
      };
    })().catch((error) => {
      latestPositionsCache = undefined;
      throw error;
    });

    latestPositionsCache = {
      request,
      fetchedAt: Date.now(),
    };

    return request;
  };
  /* ----------------------- */


// ---- グラフ画面で共通に使う部品 ----

// 数値の項目名（"datetime" 以外）
type ValueField = Exclude<keyof SensorRecord, "datetime" | "positions">;

// 設定画面のDOセンサ → 統合データのどの項目か
export const DO_FIELD: Record<string, ValueField> = {
  DO01: "oxygen1",
  DO02: "oxygen2",
  DO03: "oxygen3",
};

// 画面の種類名 → 統合データの項目名
export const getSensorField = (type: string): ValueField => {
  switch (type) {
    case "気温":
      return "outsideTemp";
    case "水温":
      return "waterTemp";
    case "塩分濃度":
      return "salinity";
    case "溶存酸素(DO01)":
      return "oxygen1";
    case "溶存酸素(DO02)":
      return "oxygen2";
    case "溶存酸素(DO03)":
      return "oxygen3";
    case "溶存酸素":
      return "oxygen1";
    default:
      return DO_FIELD[localStorage.getItem("doSensor") ?? "DO01"] ?? "oxygen1";
  }
};

// GraphPoint
export type GraphPoint = { label: string; value: number | null };

const average = (values: (number | null)[]) => {
  const nums = values.filter((v): v is number => v !== null);

  if (nums.length === 0) return null;

  return Number(
    (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)
  );
};

export const makeGraphPoints = (
  records: SensorRecord[],
  type: string,
  mode: string,
  baseDate = new Date()
): GraphPoint[] => {
  const field = getSensorField(type);
  const dateString = toDateString(baseDate);

  // 日モード：全期間を30分ごとの時間枠に分ける
  if (mode === "日") {
    const groups = new Map<string, (number | null)[]>();

    for (const r of records) {
      const date = r.datetime.slice(0, 10);
      const timePart = r.datetime.slice(11, 16);

      if (!date || !timePart) continue;

      const [hour, min] = timePart.split(":");
      const roundedMin = Number(min) < 30 ? "00" : "30";

      const key = `${date} ${hour}:${roundedMin}`;
      const values = groups.get(key) ?? [];

      values.push(r[field]);
      groups.set(key, values);
    }

    // データが存在する最古の日付
    const sortedDates = Array.from(groups.keys())
      .map((key) => key.slice(0, 10))
      .sort();

    // データがない場合は今日を開始日とする
    const startDate =
      sortedDates.length > 0
        ? sortedDates[0]
        : dateString;

    // 最新データの日付と今日を比較
    const endDate =
      sortedDates.length > 0 &&
        sortedDates[sortedDates.length - 1] > dateString
        ? sortedDates[sortedDates.length - 1]
        : dateString;

    const [sy, sm, sd] = startDate.split("-").map(Number);
    const [ey, em, ed] = endDate.split("-").map(Number);

    const start = new Date(sy, sm - 1, sd);
    const end = new Date(ey, em - 1, ed);

    const labels: string[] = [];

    // 最古の日から今日まで、日付ごとに48個の時間枠を作る
    for (
      let d = new Date(start);
      d <= end;
      d.setDate(d.getDate() + 1)
    ) {
      const date = toDateString(d);

      for (let i = 0; i < 48; i++) {
        const hour = String(Math.floor(i / 2)).padStart(2, "0");
        const min = i % 2 === 0 ? "00" : "30";

        labels.push(`${date} ${hour}:${min}`);
      }
    }

    return labels.map((key) => ({
      label: key,
      value: average(groups.get(key) ?? []),
    }));
  }

  // 月・年モード：全期間のデータを集計
  const groups = new Map<string, (number | null)[]>();

  for (const r of records) {
    const key =
      mode === "月"
        ? r.datetime.slice(0, 10)
        : r.datetime.slice(0, 7);

    if (!key) continue;

    const values = groups.get(key) ?? [];
    values.push(r[field]);
    groups.set(key, values);
  }

  const sortedKeys = Array.from(groups.keys()).sort();

  if (sortedKeys.length === 0) return [];

  const allLabels: string[] = [];

  const startParts = sortedKeys[0].split("-").map(Number);
  const endParts = sortedKeys[sortedKeys.length - 1]
    .split("-")
    .map(Number);

  const start = new Date(
    startParts[0],
    startParts[1] - 1,
    startParts[2] || 1
  );

  const end = new Date(
    endParts[0],
    endParts[1] - 1,
    endParts[2] || 1
  );

  if (mode === "月") {
    for (
      let d = new Date(start);
      d <= end;
      d.setDate(d.getDate() + 1)
    ) {
      allLabels.push(toDateString(d));
    }
  } else {
    for (
      let d = new Date(start);
      d <= end;
      d.setMonth(d.getMonth() + 1)
    ) {
      allLabels.push(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      );
    }
  }

  return allLabels.map((key) => ({
    label: key,
    value: average(groups.get(key) ?? []),
  }));
};
