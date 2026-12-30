import type { H3Event } from "h3";
import type { ShopData } from "./types";

/** 預覽留多久，等使用者確認匯入 */
const PREVIEW_SECONDS = 600;

const previewKey = (shopId: string) => `scrape:${shopId}`;

/** 兩個地方都不能用；KV 的免費額度在台灣時間早上 8 點重新計算 */
function unavailable(error: unknown) {
  console.error("[import] 無法存取預覽", error);
  return createError({
    statusCode: 503,
    message: "匯入功能暫時無法使用，請稍後再試",
  });
}

/**
 * 存下賣場預覽。KV 所有機房都讀得到，但每天寫入次數有限；
 * Cache API 沒有次數限制，但只有同一個機房讀得到。兩邊都存，存成一邊就能匯入
 * @param event 目前的 request
 * @param shopId 賣貨便賣場編號
 * @param shop server 自己抓的賣場資料
 */
export async function savePreview(
  event: H3Event,
  shopId: string,
  shop: ShopData,
) {
  const key = previewKey(shopId);
  const body = JSON.stringify(shop);
  const toKv = () =>
    useKv(event, (kv) => kv.put(key, body, { expirationTtl: PREVIEW_SECONDS }));
  const toCache = async () => {
    const store = await openStore();
    if (!store) throw new Error("沒有 Cache API");
    await store.put(
      toCacheUrl(event, key),
      new Response(body, {
        headers: { "Cache-Control": `max-age=${PREVIEW_SECONDS}` },
      }),
    );
  };

  const results = await Promise.allSettled([toKv(), toCache()]);
  const [kvResult] = results;
  if (results.every((r) => r.status === "rejected")) {
    throw unavailable(kvResult.reason);
  }
  if (kvResult.status === "rejected") {
    console.error("[import] KV 不能用，預覽只存在快取", kvResult.reason);
  }
}

/**
 * 讀取賣場預覽，先找快取，沒有才讀 KV
 * @param event 目前的 request
 * @param shopId 賣貨便賣場編號
 * @returns 賣場資料；過期，或換了機房而找不到時是 null
 */
export async function loadPreview(
  event: H3Event,
  shopId: string,
): Promise<ShopData | null> {
  const key = previewKey(shopId);
  const store = await openStore();
  const cached = await store
    ?.match(toCacheUrl(event, key))
    .then((res) => res?.json() as Promise<ShopData> | undefined)
    .catch(() => undefined);
  if (cached) return cached;

  try {
    const body = await useKv(event, (kv) => kv.get(key));
    return body ? JSON.parse(body) : null;
  } catch (error) {
    if (!store) throw unavailable(error);
    // 快取還能用，重新讀取賣場就能匯入，所以當作過期
    console.error("[import] 讀不到 KV", error);
    return null;
  }
}

/**
 * 匯入成功後清掉預覽。清不掉也不能回報失敗，10 分鐘後會自己消失
 * @param event 目前的 request
 * @param shopId 賣貨便賣場編號
 */
export async function clearPreview(event: H3Event, shopId: string) {
  const key = previewKey(shopId);
  const store = await openStore();
  await Promise.allSettled([
    store?.delete(toCacheUrl(event, key)),
    useKv(event, (kv) => kv.delete(key)),
  ]);
}
