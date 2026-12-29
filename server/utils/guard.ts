import type { H3Event } from "h3";

interface KV {
  get(key: string): Promise<string | null>;
  put(
    key: string,
    value: string,
    options?: { expirationTtl?: number },
  ): Promise<void>;
  delete(key: string): Promise<void>;
}

/**
 * 取得存匯入預覽的 Cloudflare KV（binding 在 wrangler.toml）
 * @param event 目前的 request
 * @returns KV，沒綁定時丟出 500
 */
function getScrapeCache(event: H3Event): KV {
  const kv = event.context.cloudflare?.env?.SCRAPE_CACHE;
  if (!kv) {
    console.error("KV binding SCRAPE_CACHE 未設定");
    throw createError({
      statusCode: 500,
      message: "系統忙碌中，請稍後再試",
    });
  }
  return kv;
}

/**
 * 只信任 Cloudflare 填的 IP；X-Forwarded-For 可被使用者偽造
 * @param event 目前的 request
 * @returns 訪客 IP
 */
export function clientIp(event: H3Event) {
  return (
    getRequestHeader(event, "cf-connecting-ip") ??
    getRequestIP(event) ??
    "unknown"
  );
}

/**
 * 計算次數用的 IP。IPv6 一條線路就有一整段（/64）可以隨便換，要整段算同一個人
 * @param ip 訪客 IP
 * @returns IPv4 原樣回傳；IPv6 只留前 64 bits
 */
export function toIpBucket(ip: string) {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head = "", tail] = ip.split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail?.split(":").filter(Boolean) ?? [];
  const zeros = Array(Math.max(0, 8 - left.length - right.length)).fill("0");
  return [...left, ...zeros, ...right]
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":");
}

/**
 * 每 IP 每小時的次數限制。由資料庫加一並判斷（supabase/11_rate_limit.sql），
 * 同時送很多請求也不會超量。
 * @param event 目前的 request
 * @param endpoint 分開計數用的名稱
 * @param limit 每小時上限，超過丟出 429
 */
export async function checkRateLimit(
  event: H3Event,
  endpoint: string,
  limit: number,
) {
  const { data: isAllowed, error } = await serviceClient(event).rpc(
    "hit_rate_limit",
    { p_key: `${endpoint}:${toIpBucket(clientIp(event))}`, p_limit: limit },
  );
  if (error) throw dbError(error);
  if (!isAllowed) {
    throw createError({
      statusCode: 429,
      message: `請求過於頻繁，請稍後再試（每小時限制 ${limit} 次）`,
    });
  }
}

/**
 * 向 Cloudflare 確認人機驗證結果
 * @param event 目前的 request
 * @param token 前端 Turnstile 給的 token，無效時丟出 403
 */
export async function verifyTurnstile(event: H3Event, token: string) {
  const secret = useRuntimeConfig(event).turnstileSecretKey;
  if (!secret) {
    console.error("Turnstile secret key 未設定");
    throw createError({
      statusCode: 500,
      message: "系統忙碌中，請稍後再試",
    });
  }

  const data = await $fetch<{ success: boolean }>(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: { secret, response: token, remoteip: clientIp(event) },
      timeout: 10_000,
    },
  ).catch(() => ({ success: false }));

  if (!data.success) {
    throw createError({ statusCode: 403, message: "人機驗證失敗，請重試" });
  }
}

/**
 * 讀取賣場與確認匯入共用的檢查：網址、賣家同意、人機驗證、次數限制、黑名單
 * @param event 目前的 request
 * @param endpoint 分開計數用的名稱
 * @param limit 每小時上限
 * @returns 賣場 ID、抓取快取與對應的 key
 */
export async function guardImport(
  event: H3Event,
  endpoint: string,
  limit: number,
) {
  const scrapeCache = getScrapeCache(event);
  const body = await readBody(event);
  const shopId = parseMyshipUrl(body?.url);
  requireSellerPermission(body?.has_permission);
  const token = requireText(body?.turnstile_token, "人機驗證", 2048);

  await verifyTurnstile(event, token);
  await checkRateLimit(event, endpoint, limit);

  // 真正擋下寫入的是資料庫（supabase/12_blocked_shops.sql），這裡是為了提早說明原因
  const { data: blocked, error } = await serviceClient(event)
    .from("blocked_shops")
    .select("external_id")
    .eq("external_id", shopId)
    .maybeSingle();
  if (error) throw dbError(error);
  if (blocked) {
    throw createError({
      statusCode: 403,
      message: "這個賣場違反使用條款，已被封鎖，無法匯入",
    });
  }

  return { shopId, scrapeCache, cacheKey: `scrape:${shopId}` };
}
