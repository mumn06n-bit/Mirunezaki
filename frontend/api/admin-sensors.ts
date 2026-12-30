import { createClient } from "@supabase/supabase-js";

type ApiRequest = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  status(code: number): ApiResponse;
  json(body: unknown): ApiResponse;
  setHeader(name: string, value: string): void;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "GETで呼び出してください。" });
  }

  const authorization = req.headers?.authorization;
  const token = typeof authorization === "string"
    ? /^Bearer ([^\s,]+)$/i.exec(authorization)?.[1]
    : undefined;
  if (!token) {
    return res.status(401).json({ error: "ログインが必要です。" });
  }

  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return res.status(500).json({ error: "認証の接続設定がありません。" });
  }

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      // is_admin() がログイン中の本人を auth.uid() で参照できるようにする。
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError && ![400, 401, 403].includes(authError.status ?? 0)) {
      console.error("ログイン状態を確認できませんでした。", authError.code);
      return res.status(500).json({ error: "ログイン状態を確認できませんでした。" });
    }
    if (authError || !user) {
      return res.status(401).json({ error: "再ログインしてください。" });
    }

    const { data: isAdmin, error } = await supabase.rpc("is_admin");
    if (error) {
      console.error("管理者権限を確認できませんでした。", error.code);
      return res.status(500).json({ error: "管理者権限を確認できませんでした。" });
    }
    if (isAdmin !== true) {
      return res.status(403).json({ error: "管理者権限がありません。" });
    }

    return res.status(200).json({ isAdmin: true });
  } catch {
    return res.status(500).json({ error: "管理者権限を確認できませんでした。" });
  }
}
