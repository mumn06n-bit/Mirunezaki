import { createClient } from "@supabase/supabase-js";

type ApiResponse = {
  status(code: number): ApiResponse;
  json(body: unknown): ApiResponse;
  setHeader(name: string, value: string): void;
};

// GET /api/sensor-catalog
export default async function handler(
  request: { method?: string },
  response: ApiResponse
) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "GET を使用してください。" });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return response.status(500).json({ error: "DBの接続情報が設定されていません。" });
  }

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 過去の測定値にも使うため、現在の稼働状況や機器の割り当ては問わない。
    const { data, error } = await supabase
      .from("sensor_slots")
      .select("slot_key,display_name,profile_key")
     

    if (error) throw error;
    return response.status(200).json(data);
  } catch (error) {
    console.error("センサー台帳の取得に失敗しました:", error);
    return response.status(500).json({ error: "センサー台帳の取得に失敗しました。" });
  }
}
