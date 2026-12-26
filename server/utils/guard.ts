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
 * 取得 Cloudflare KV
 * @param event 目前的 request
 * @param name wrangler.toml 裡的 binding 名稱
 * @returns KV，沒綁定時丟出 500
 */
export function getKV(event: H3Event, name: "SCRAPE_CACHE" | "RATE_LIMIT"): KV {
  const kv = event.context.cloudflare?.env?.[name];
  if (!kv) {
    console.error(`KV binding ${name} 未設定`);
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
 * 每 IP 每小時的次數限制，存在 KV。
 * ponytail: KV 讀寫不是原子操作，同時大量請求可能超量；要嚴格限制請加 Cloudflare WAF Rate Limiting。
 * @param event 目前的 request
 * @param endpoint 分開計數用的名稱
 * @param limit 每小時上限，超過丟出 429
 */
export async function checkRateLimit(
  event: H3Event,
  endpoint: string,
  limit: number,
) {
  const kv = getKV(event, "RATE_LIMIT");
  const hour = Math.floor(Date.now() / 3_600_000);
  const key = `rate_limit:${clientIp(event)}:${endpoint}:${hour}`;
  const count = Number(await kv.get(key)) || 0;

  if (count >= limit) {
    throw createError({
      statusCode: 429,
      message: `請求過於頻繁，請稍後再試（每小時限制 ${limit} 次）`,
    });
  }

  // KV 同一個 key 每秒只能寫一次，寫入失敗不該擋住正常使用者
  await kv
    .put(key, String(count + 1), { expirationTtl: 3600 })
    .catch((e) => console.error("[rate-limit]", e));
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
 * 讀取賣場與確認匯入共用的檢查：網址、人機驗證、次數限制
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
  const scrapeCache = getKV(event, "SCRAPE_CACHE");
  const body = await readBody(event);
  const shopId = parseMyshipUrl(body?.url);
  const token = requireText(body?.turnstile_token, "人機驗證", 2048);

  await verifyTurnstile(event, token);
  await checkRateLimit(event, endpoint, limit);

  return { shopId, scrapeCache, cacheKey: `scrape:${shopId}` };
}
