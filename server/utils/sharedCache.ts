import type { H3Event } from "h3";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/** 過期後還留多久，資料庫故障時拿來頂替 */
const KEEP_SECONDS = 60 * 60 * 24;
/** 有舊資料時，最多等資料庫多久 */
const MAX_WAIT_MS = 3000;
/** 有一個請求正在更新時，其他請求先用舊資料多久 */
const REFRESH_LOCK_MS = 30_000;

/** 開發時沒有 Cache API，每次都直接查資料庫 */
const openStore = async () =>
  globalThis.caches ? caches.open("db").catch(() => null) : null;

/** key 含版本代號：上線後資料格式可能不同，不能讀到舊版存的 */
function toCacheUrl(event: H3Event, key: string) {
  const { app, public: config } = useRuntimeConfig(event);
  return `${config.siteUrl}/_db/${app.buildId}/${encodeURIComponent(key)}`;
}

const toResponse = (entry: CacheEntry<unknown>) =>
  Response.json(entry, {
    headers: { "Cache-Control": `max-age=${KEEP_SECONDS}` },
  });

/**
 * 讀取資料庫的結果，並存在 Cloudflare 的 Cache API，同一個機房的所有請求共用。
 * 過期後會重新讀取；資料庫太慢或故障時，先回傳上次的結果。
 *
 * 不共用進行中的查詢：Workers 的請求中斷後，那個查詢永遠不會結束，之後的請求會一直失敗。
 *
 * @param event 目前的請求
 * @param key 快取名稱；會影響結果的條件都要放進去
 * @param maxAgeSeconds 結果保留幾秒
 * @param load 讀取資料；失敗不會存
 * @returns 資料
 *
 * ponytail: 還沒有舊資料時，同時的請求會各查一次；每個機房也各存一份。流量大到有影響時改用 KV
 */
export async function cachedRead<T>(
  event: H3Event,
  key: string,
  maxAgeSeconds: number,
  load: () => Promise<T>,
): Promise<T> {
  const store = await openStore();
  if (!store) return load();

  // 快取只是加速，讀寫失敗都不能影響網站
  const url = toCacheUrl(event, key);
  const save = (entry: CacheEntry<T>) =>
    store.put(url, toResponse(entry)).catch(() => {});

  const entry = await store
    .match(url)
    .then((res) => res?.json() as Promise<CacheEntry<T>> | undefined)
    .catch(() => undefined);
  if (entry && entry.expiresAt > Date.now()) return entry.value;

  const refresh = async () => {
    const value = await load();
    await save({ value, expiresAt: Date.now() + maxAgeSeconds * 1000 });
    return value;
  };
  if (!entry) return refresh();

  // 資料庫變慢時，不讓每個請求都再去查一次
  await save({ ...entry, expiresAt: Date.now() + REFRESH_LOCK_MS });
  const work = refresh().catch((error) => {
    console.error("[cache] 更新失敗，先用舊資料", key, error);
    return entry.value;
  });
  event.waitUntil(work); // 等太久先回應時，仍要把新資料存起來

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(entry.value), MAX_WAIT_MS);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/**
 * 刪掉存起來的結果，下次會重新讀取。只影響目前的機房，其他機房要等過期
 * @param event 目前的請求
 * @param keys cachedRead 用的 key
 */
export async function dropCached(event: H3Event, keys: string[]) {
  const store = await openStore();
  await Promise.all(
    keys.map((key) => store?.delete(toCacheUrl(event, key)).catch(() => false)),
  );
}

/** 商品頁的快取 key */
export const productCacheKey = (id: string) => `product:${id.toLowerCase()}`;

/** 商城資料的快取 key */
export const shopCacheKey = (id: string) => `shop:${id.toLowerCase()}`;

/** 商城頁第一頁商品的快取 key */
export const shopProductsCacheKey = (id: string, sort: ProductSort) =>
  `shop-products:${id.toLowerCase()}:${sort}`;
