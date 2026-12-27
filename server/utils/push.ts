import type { H3Event } from "h3";

// 各家瀏覽器的通知服務。網址由使用者提供、伺服器會去連，不限制就能被拿來打任意網站
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/;

/**
 * 檢查瀏覽器給的通知網址
 * @param value 使用者輸入
 * @returns 原本的網址，不是已知的通知服務時為 null
 */
export function parsePushEndpoint(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1000) return null;
  try {
    const { protocol, hostname, port, username } = new URL(value);
    return protocol === "https:" &&
      !port &&
      !username &&
      PUSH_HOSTS.test(hostname)
      ? value
      : null;
  } catch {
    return null;
  }
}

const base64url = (data: string | Uint8Array) =>
  Buffer.from(data).toString("base64url");

/**
 * 產生通知服務要求的身分證明（VAPID，RFC 8292）
 * @param endpoint 通知網址
 * @param keys 一組 P-256 金鑰，base64url；公鑰是 65 bytes 未壓縮格式
 * @param subject 通知服務的聯絡窗口，網站網址即可
 * @returns Authorization 標頭的值
 */
export async function vapidAuthorization(
  endpoint: string,
  keys: { publicKey: string; privateKey: string },
  subject: string,
) {
  const publicBytes = Buffer.from(keys.publicKey, "base64url");
  const key = await crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      x: base64url(publicBytes.subarray(1, 33)),
      y: base64url(publicBytes.subarray(33, 65)),
      d: keys.privateKey,
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, // 上限 24 小時
    sub: subject,
  };
  const unsigned = `${base64url('{"typ":"JWT","alg":"ES256"}')}.${base64url(JSON.stringify(claims))}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(unsigned),
  );
  return `vapid t=${unsigned}.${base64url(new Uint8Array(signature))}, k=${keys.publicKey}`;
}

/**
 * 通知對方「管理員回覆了」。失敗只留 log，不影響回覆本身。
 * ponytail: 不帶內容，文字固定寫在 public/push-sw.js，省掉加密，訊息也不會經過第三方；
 * 要發不同內容的通知時，得補上 RFC 8291 加密
 * @param event 目前的 request
 * @param message 被回覆的那則訊息；user_id 為 null 時靠 Email 找人
 */
export async function sendReplyPush(
  event: H3Event,
  message: { user_id: string | null; email: string },
) {
  try {
    const config = useRuntimeConfig(event);
    const keys = {
      publicKey: config.public.vapidPublicKey,
      privateKey: config.vapidPrivateKey,
    };
    if (!keys.publicKey) return; // 沒啟用通知功能
    if (!keys.privateKey) throw new Error("VAPID private key 未設定");

    const db = serviceClient(event);
    const { data, error } = await db
      .from("push_subscriptions")
      .select("endpoint")
      .eq(
        message.user_id ? "user_id" : "email",
        message.user_id ?? message.email,
      )
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw error;

    await Promise.all(
      data.map(async ({ endpoint }) => {
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: {
              Authorization: await vapidAuthorization(
                endpoint,
                keys,
                config.public.siteUrl,
              ),
              TTL: String(7 * 24 * 60 * 60), // 手機關機時最多幫忙留 7 天
              Urgency: "high",
              Topic: "messages", // 還沒送達的只留最新一則；長度要是合法的 base64url
            },
            redirect: "manual",
            signal: AbortSignal.timeout(10_000),
          });
          // 對方關閉通知或移除 App 了
          if (response.status === 404 || response.status === 410) {
            await db
              .from("push_subscriptions")
              .delete()
              .eq("endpoint", endpoint);
          } else if (!response.ok) {
            console.error(
              "[push]",
              new URL(endpoint).hostname,
              response.status,
              (await response.text()).slice(0, 200),
            );
          }
        } catch (e) {
          console.error("[push]", e);
        }
      }),
    );
  } catch (e) {
    console.error("[push]", e);
  }
}
