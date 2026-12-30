import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

type ApiRequest = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  status(code: number): ApiResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
};

type InviteReceipt = {
  id: string;
  userId: string;
  email: string;
  tokenDigest: string;
  expiresAt: number;
};

const RECEIPT_COOKIE = "__Secure-kitsunezaki-admin-invite";
const RECEIPT_SECONDS = 600;
const COOKIE_OPTIONS = "Path=/api/admin-invite-setup; Secure; HttpOnly; SameSite=Strict";
const AUTH_OPTIONS = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const LINK_ERROR = "招待リンクを確認できませんでした。発行担当者にお問い合わせください。";
const CLOSED_ERROR = "招待からの初回設定を完了できませんでした。発行担当者にお問い合わせください。";
const UNAVAILABLE_ERROR = "現在、招待の設定を受け付けていません。";
const PASSWORD_ERROR = "パスワードは6文字以上で、小文字・大文字・数字を含めてください。";

function signReceipt(payload: string, key: string) {
  return createHmac("sha256", key).update(payload).digest();
}

function readReceipt(
  header: string | string[] | undefined,
  key: string,
  tokenDigest: string,
): InviteReceipt | null {
  if (typeof header !== "string") return null;

  const cookie = header.split(";").map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${RECEIPT_COOKIE}=`));
  const [payload, signature] = cookie?.slice(RECEIPT_COOKIE.length + 1).split(".") ?? [];
  if (!payload || payload.length > 1024 || signature?.length !== 43) return null;

  try {
    const actual = Buffer.from(signature, "base64url");
    const expected = signReceipt(payload, key);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

    const receipt = JSON.parse(Buffer.from(payload, "base64url").toString()) as InviteReceipt;
    if (receipt.tokenDigest !== tokenDigest || receipt.expiresAt <= Date.now()) return null;
    return receipt;
  } catch {
    return null;
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "POSTで呼び出してください。" });
  }

  const contentType = req.headers?.["content-type"];
  let body: unknown;
  try {
    body = req.body;
  } catch {
    return res.status(400).json({ error: "無効な入力です。" });
  }
  if (typeof contentType !== "string" || contentType.split(";")[0].trim().toLowerCase() !== "application/json"
      || !body || typeof body !== "object") {
    return res.status(400).json({ error: "無効な入力です。" });
  }

  const { step, tokenHash, password } = body as Record<string, unknown>;
  if ((step !== "verify" && step !== "complete")
      || typeof tokenHash !== "string" || !/^[A-Za-z0-9_-]{20,512}$/.test(tokenHash)) {
    return res.status(400).json({ error: LINK_ERROR });
  }
  if (step === "complete" && (
    typeof password !== "string" || password.length < 6 || password.length > 1024
    || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)
  )) {
    return res.status(400).json({ error: PASSWORD_ERROR });
  }

  const mode = process.env.ADMIN_INVITE_SETUP_MODE;
  const testEmail = process.env.ADMIN_INVITE_SETUP_TEST_EMAIL?.trim().toLowerCase();
  const url = process.env.VITE_SUPABASE_URL;
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    || process.env.VITE_SUPABASE_ANON_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const receiptKey = process.env.ADMIN_INVITE_RECEIPT_SECRET;
  if ((mode !== "enabled" && (mode !== "test" || !testEmail))
      || !url || !publishableKey || !secretKey?.startsWith("sb_secret_")
      || !receiptKey || receiptKey.length < 32) {
    return res.status(503).json({ error: UNAVAILABLE_ERROR });
  }

  const tokenDigest = createHash("sha256").update(tokenHash).digest("base64url");
  const receipt = readReceipt(req.headers?.cookie, receiptKey, tokenDigest);
  if ((receipt && mode === "test" && receipt.email !== testEmail)
      || (step === "complete" && !receipt)) {
    return res.status(403).json({ error: LINK_ERROR });
  }

  try {
    const admin = createClient(url, secretKey, { auth: AUTH_OPTIONS });
    const testingNewLink = mode === "test" && !receipt;
    const readiness = await admin.rpc("kitsunezaki_admin_invite_ready", testingNewLink
      ? { p_test_email: testEmail, p_token_hash: tokenHash }
      : {});
    if (readiness.error || readiness.data !== true) {
      if (testingNewLink && !readiness.error) {
        return res.status(403).json({ error: LINK_ERROR });
      }
      return res.status(503).json({ error: UNAVAILABLE_ERROR });
    }

    if (step === "verify") {
      if (receipt) return res.status(200).json({ verified: true });

      const auth = createClient(url, publishableKey, { auth: AUTH_OPTIONS });
      const { data, error } = await auth.auth.verifyOtp({ type: "invite", token_hash: tokenHash });
      const user = data.user;
      const email = user?.email?.trim().toLowerCase();
      if (error || !data.session || !user?.invited_at || !user.email_confirmed_at || !email
          || (mode === "test" && email !== testEmail)) {
        return res.status(403).json({ error: LINK_ERROR });
      }

      // Retain proof of verification briefly so the form can retry a rejected
      // password without consuming the Supabase invitation a second time.
      const payload = Buffer.from(JSON.stringify({
        id: randomUUID(),
        userId: user.id,
        email,
        tokenDigest,
        expiresAt: Date.now() + RECEIPT_SECONDS * 1000,
      } satisfies InviteReceipt)).toString("base64url");
      const signature = signReceipt(payload, receiptKey).toString("base64url");
      res.setHeader(
        "Set-Cookie",
        `${RECEIPT_COOKIE}=${payload}.${signature}; ${COOKIE_OPTIONS}; Max-Age=${RECEIPT_SECONDS}`,
      );
      return res.status(200).json({ verified: true });
    }

    if (!receipt || typeof password !== "string") {
      return res.status(400).json({ error: LINK_ERROR });
    }
    const statusArgs = { p_user_id: receipt.userId, p_receipt_id: receipt.id };
    const before = await admin.rpc("kitsunezaki_admin_invite_status", statusArgs);
    if (before.error) return res.status(503).json({ error: UNAVAILABLE_ERROR });
    if (before.data !== "granted") {
      if (before.data !== "pending") {
        return res.status(409).json({ error: CLOSED_ERROR });
      }

      const { error } = await admin.auth.admin.updateUserById(receipt.userId, {
        password,
        app_metadata: {
          kitsunezaki_admin_invite_completion: { receipt_id: receipt.id, attempt_id: randomUUID() },
        },
      });
      if (error?.code === "weak_password") {
        return res.status(400).json({ error: PASSWORD_ERROR });
      }

      // A retry can arrive after the write committed but its response was lost.
      const after = await admin.rpc("kitsunezaki_admin_invite_status", statusArgs);
      if (after.error || after.data !== "granted") {
        const status = after.data === "closed" ? 409 : 503;
        return res.status(status).json({ error: CLOSED_ERROR });
      }
    }

    res.setHeader("Set-Cookie", `${RECEIPT_COOKIE}=; ${COOKIE_OPTIONS}; Max-Age=0`);
    return res.status(200).json({ configured: true });
  } catch {
    return res.status(500).json({ error: CLOSED_ERROR });
  }
}
