import { createClient } from "@supabase/supabase-js";
import Papa from "papaparse";

type ApiRequest = {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  status(code: number): ApiResponse;
  json(body: unknown): ApiResponse;
  send(body: string): ApiResponse;
  setHeader(name: string, value: string): void;
};

type DownloadItem =
  | "outsideTemp"
  | "waterTemp"
  | "salinity"
  | "oxygen1"
  | "oxygen2"
  | "oxygen3";

type SensorDatabaseRecord = {
  sensor_id: string | null;
  datetime: string | null;
  water_temp: number | null;
  outside_temp: number | null;
  salinity: number | null;
  do_percent: number | null;
  do_mgl: number | null;
};

type GroupedRecord = {
  outsideTemp: number | null;
  waterTemp: number | null;
  salinity: number | null;
  oxygen1: SensorDatabaseRecord | null;
  oxygen2: SensorDatabaseRecord | null;
  oxygen3: SensorDatabaseRecord | null;
};

const PAGE_SIZE = 1000;
const DOWNLOAD_ITEMS = new Set<DownloadItem>([
  "outsideTemp",
  "waterTemp",
  "salinity",
  "oxygen1",
  "oxygen2",
  "oxygen3",
]);

const getQueryValue = (
  value: string | string[] | undefined
): string | undefined => (Array.isArray(value) ? value[0] : value);

const isDateString = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === value;
};

const getJstStart = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) - 9 * 60 * 60 * 1000);
};

const formatJst = (datetime: string | null) => {
  if (!datetime) return "";
  const date = new Date(datetime);
  if (Number.isNaN(date.getTime())) return "";

  const year = date.toLocaleString("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
  });
  const month = date.toLocaleString("en-US", {
    timeZone: "Asia/Tokyo",
    month: "2-digit",
  });
  const day = date.toLocaleString("en-US", {
    timeZone: "Asia/Tokyo",
    day: "2-digit",
  });
  const hour = date.toLocaleString("en-US", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    hour12: false,
  });
  const minute = date.toLocaleString("en-US", {
    timeZone: "Asia/Tokyo",
    minute: "2-digit",
  });
  const second = date.toLocaleString("en-US", {
    timeZone: "Asia/Tokyo",
    second: "2-digit",
  });

  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
};

const getJstToday = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
};

const createCsv = (
  groupedRecords: Map<string, GroupedRecord>,
  selectedItems: DownloadItem[]
) => {
  const headers = ["日時"];

  if (selectedItems.includes("outsideTemp")) headers.push("気温（℃）");
  if (selectedItems.includes("waterTemp")) headers.push("水温（℃）");
  if (selectedItems.includes("salinity")) headers.push("塩分濃度（‰）");
  if (selectedItems.includes("oxygen1")) {
    headers.push("DO01 溶存酸素濃度（mg/L）", "DO01 溶存酸素割合（%）");
  }
  if (selectedItems.includes("oxygen2")) {
    headers.push("DO02 溶存酸素濃度（mg/L）", "DO02 溶存酸素割合（%）");
  }
  if (selectedItems.includes("oxygen3")) {
    headers.push("DO03 溶存酸素濃度（mg/L）", "DO03 溶存酸素割合（%）");
  }

  const csvRows = Array.from(groupedRecords.entries())
    .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
    .map(([datetime, group]) => {
      const row: (string | number)[] = [formatJst(datetime)];
      if (selectedItems.includes("outsideTemp")) row.push(group.outsideTemp ?? "");
      if (selectedItems.includes("waterTemp")) row.push(group.waterTemp ?? "");
      if (selectedItems.includes("salinity")) row.push(group.salinity ?? "");
      if (selectedItems.includes("oxygen1")) {
        row.push(group.oxygen1?.do_mgl ?? "", group.oxygen1?.do_percent ?? "");
      }
      if (selectedItems.includes("oxygen2")) {
        row.push(group.oxygen2?.do_mgl ?? "", group.oxygen2?.do_percent ?? "");
      }
      if (selectedItems.includes("oxygen3")) {
        row.push(group.oxygen3?.do_mgl ?? "", group.oxygen3?.do_percent ?? "");
      }
      return row;
    });

  return Papa.unparse({ fields: headers, data: csvRows });
};

export default async function handler(
  request: ApiRequest,
  response: ApiResponse
) {
  response.setHeader("Cache-Control", "no-store");

  if (request.method !== "GET") {
    return response.status(405).json({ error: "GETリクエストのみ対応しています。" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return response.status(500).json({ error: "DBの接続情報が設定されていません。" });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    if (getQueryValue(request.query?.metadata) === "1") {
      const { data, error } = await supabase
        .from("sensor_readings")
        .select("datetime")
        .order("datetime", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      const oldestDate = data?.datetime
        ? formatJst(data.datetime).slice(0, 10)
        : getJstToday();

      return response.status(200).json({ earliestDate: oldestDate });
    }

    const startDate = getQueryValue(request.query?.startDate) ?? "";
    const endDate = getQueryValue(request.query?.endDate) ?? "";
    const requestedItems = (getQueryValue(request.query?.items) ?? "")
      .split(",")
      .filter(Boolean);

    if (!isDateString(startDate) || !isDateString(endDate) || startDate > endDate) {
      return response.status(400).json({
        error: "開始日と終了日を正しく指定してください。",
      });
    }

    if (
      requestedItems.length === 0 ||
      requestedItems.some((item) => !DOWNLOAD_ITEMS.has(item as DownloadItem))
    ) {
      return response.status(400).json({ error: "ダウンロードする種類を指定してください。" });
    }

    const selectedItems = requestedItems as DownloadItem[];
    const fromDate = getJstStart(startDate);
    const toDate = new Date(getJstStart(endDate).getTime() + 24 * 60 * 60 * 1000);
    const sensorIds = new Set<string>();
    if (
      selectedItems.some((item) =>
        ["outsideTemp", "waterTemp", "salinity"].includes(item)
      )
    ) {
      sensorIds.add("salinity");
    }
    if (selectedItems.includes("oxygen1")) sensorIds.add("do1");
    if (selectedItems.includes("oxygen2")) sensorIds.add("do2");
    if (selectedItems.includes("oxygen3")) sensorIds.add("do3");
    const groupedRecords = new Map<string, GroupedRecord>();

    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("sensor_readings")
        .select("sensor_id, datetime, water_temp, outside_temp, salinity, do_percent, do_mgl")
        .in("sensor_id", Array.from(sensorIds))
        .gte("datetime", fromDate.toISOString())
        .lt("datetime", toDate.toISOString())
        .order("datetime", { ascending: true })
        .order("sensor_id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);

      if (error) throw error;
      const records = (data ?? []) as unknown as SensorDatabaseRecord[];

      for (const record of records) {
        if (!record.datetime) continue;
        const group = groupedRecords.get(record.datetime) ?? {
          outsideTemp: null,
          waterTemp: null,
          salinity: null,
          oxygen1: null,
          oxygen2: null,
          oxygen3: null,
        };

        if (group.outsideTemp === null && record.outside_temp !== null) {
          group.outsideTemp = record.outside_temp;
        }
        if (group.waterTemp === null && record.water_temp !== null) {
          group.waterTemp = record.water_temp;
        }
        if (group.salinity === null && record.salinity !== null) {
          group.salinity = record.salinity;
        }
        if (record.sensor_id === "do1") group.oxygen1 = record;
        else if (record.sensor_id === "do2") group.oxygen2 = record;
        else if (record.sensor_id === "do3") group.oxygen3 = record;

        groupedRecords.set(record.datetime, group);
      }

      if (records.length < PAGE_SIZE) break;
    }

    if (groupedRecords.size === 0) {
      return response.status(404).json({
        error: "指定した期間に該当するデータがありません。",
      });
    }

    const csv = createCsv(groupedRecords, selectedItems);
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader(
      "Content-Disposition",
      'attachment; filename="sensor_readings.csv"'
    );
    return response.status(200).send(`\uFEFF${csv}`);
  } catch (error) {
    console.error("CSVダウンロード処理に失敗しました:", error);
    return response.status(500).json({
      error: "SupabaseからCSVデータを取得できませんでした。",
    });
  }
}
