import type { H3Event } from "h3";

/** 綁定名稱是 SCRAPE_CACHE（wrangler.toml），存匯入預覽和商城變動的時間 */
interface KV {
  get(key: string): Promise<string | null>;
  put(
    key: string,
    value: string,
    options?: { expirationTtl?: number },
  ): Promise<void>;
  delete(key: string): Promise<void>;
}

interface CacheEntry<T> {
  value: T;
  /** 開始讀資料庫的時間 */
  loadedAt: number;
  /** 正在更新，或剛更新失敗：這個時間以前先用舊資料 */
  retryAt?: number;
}

const SECOND = 1000;
/** Cache API 留多久；過期後資料庫故障時，拿來頂替 */
const KEEP_SECONDS = 60 * 60 * 24 * 7;
/** 有舊資料時，最多等資料庫多久；寫入 KV 也最多等這麼久 */
const MAX_WAIT_MS = 3 * SECOND;
/** 有一個請求正在更新時，其他請求先用舊資料多久 */
const REFRESH_LOCK_MS = 30 * SECOND;
/** 商城沒有變動時，資料可以用多久。封鎖賣場不會通知快取，所以不能太長 */
const UNCHANGED_MAX_AGE_MS = 6 * 60 * 60 * SECOND;
/** 剛讀的資料不必檢查有沒有變動，省 KV 的讀取次數（KV 本來就會晚約 1 分鐘） */
const SKIP_CHECK_MS = 60 * SECOND;
/** 找不到的結果存多久 */
const MISSING_MAX_AGE_MS = 60 * SECOND;
/** 開頁面時最多等 KV 多久 */
const KV_WAIT_MS = SECOND;
/** 不同機器的時鐘可能差一點，變動前後 2 秒內讀的都重讀一次 */
const CLOCK_MARGIN_MS = 2 * SECOND;

/** 開發時沒有 Cache API，每次都直接查資料庫 */
export const openStore = async () =>
  globalThis.caches ? caches.open("db").catch(() => null) : null;

/** key 含版本代號：上線後資料格式可能不同，不能讀到舊版存的 */
export function toCacheUrl(event: H3Event, key: string) {
  const { app, public: config } = useRuntimeConfig(event);
  return `${config.siteUrl}/_db/${app.buildId}/${encodeURIComponent(key)}`;
}

const toResponse = (entry: CacheEntry<unknown>) =>
  Response.json(entry, {
    headers: { "Cache-Control": `max-age=${KEEP_SECONDS}` },
  });

/** 超過 ms 還沒好就用 fallback */
function withTimeout<T>(work: Promise<T>, ms: number, fallback: () => T) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      try {
        resolve(fallback());
      } catch (error) {
        reject(error);
      }
    }, ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/**
 * 使用 KV。沒綁定、故障、超過免費額度或太久沒回應，都會丟出錯誤，由呼叫端走退路
 * @param event 目前的請求
 * @param run 要做的事
 * @param waitMs 最多等多久
 * @returns run 的結果
 */
export async function useKv<T>(
  event: H3Event,
  run: (kv: KV) => Promise<T>,
  waitMs = MAX_WAIT_MS,
) {
  // SSR 內部呼叫 API 時 event 可能沒有帶 env，要改讀 Nitro 放在全域的那份
  const kv: KV | undefined =
    event.context.cloudflare?.env?.SCRAPE_CACHE ??
    (globalThis as { __env__?: { SCRAPE_CACHE?: KV } }).__env__?.SCRAPE_CACHE;
  if (!kv) throw new Error("KV binding SCRAPE_CACHE 未設定");
  return withTimeout(run(kv), waitMs, () => {
    throw new Error("KV 太久沒回應");
  });
}

const changedKey = (shopId: string) => `changed:${shopId.toLowerCase()}`;

/** 商城上次變動的時間（毫秒），沒有紀錄時是 0；KV 不能用時是 null */
const readChangedAt = (event: H3Event, shopId: string) =>
  useKv(event, (kv) => kv.get(changedKey(shopId)), KV_WAIT_MS)
    .then((value) => Number(value ?? 0))
    .catch(() => null);

/**
 * 商城的資料有變動時呼叫，這家商城的所有快取都會重新讀取：
 * 目前的機房馬上生效（剛匯入或評論的人要看到新內容），其他機房約 1 分鐘後。
 * 失敗只留紀錄：資料已經寫好了，快取最晚 6 小時後也會更新
 * @param event 目前的請求
 * @param shopId 商城 ID
 */
export async function markShopChanged(event: H3Event, shopId: string) {
  const key = changedKey(shopId);
  const now = Date.now();
  const store = await openStore();
  await Promise.all([
    store
      ?.put(toCacheUrl(event, key), toResponse({ value: now, loadedAt: now }))
      .catch(() => {}),
    useKv(event, (kv) => kv.put(key, String(now))).catch((error) => {
      console.error("[cache] 無法記錄商城變動", shopId, error);
    }),
  ]);
}

/**
 * 讀取資料庫的結果，並存在 Cloudflare 的 Cache API，同一個機房的所有請求共用。
 * 過期後會重新讀取；資料庫太慢或故障時，先回傳上次的結果。
 *
 * 不共用進行中的查詢：Workers 的請求中斷後，那個查詢永遠不會結束，之後的請求會一直失敗。
 *
 * @param event 目前的請求
 * @param key 快取名稱；會影響結果的條件都要放進去
 * @param maxAgeSeconds 幾秒內算新的，不必重新讀取
 * @param load 讀取資料；失敗不會存
 * @param shopIdOf 資料只屬於一家商城時，回傳它的 ID：商城沒變動就能用 6 小時，
 *   變動了就重新讀取。KV 不能用時，退回 maxAgeSeconds
 * @returns 資料
 *
 * ponytail: 還沒有舊資料時，同時的請求會各查一次；每個機房也各存一份
 */
export async function cachedRead<T>(
  event: H3Event,
  key: string,
  maxAgeSeconds: number,
  load: () => Promise<T>,
  shopIdOf?: (value: T) => string | undefined,
): Promise<T> {
  const store = await openStore();
  if (!store) return load();

  // 快取只是加速，讀寫失敗都不能影響網站
  const url = toCacheUrl(event, key);
  const save = (entry: CacheEntry<T>) =>
    store.put(url, toResponse(entry)).catch(() => {});

  const readEntry = <V>(entryUrl: string) =>
    store
      .match(entryUrl)
      .then((res) => res?.json() as Promise<CacheEntry<V>> | undefined)
      .catch(() => undefined);

  /** changed：這個機房剛改過這家商城，不能再給舊資料 */
  async function check({
    value,
    loadedAt,
    retryAt = 0,
  }: CacheEntry<T>): Promise<"fresh" | "stale" | "changed"> {
    if (retryAt > Date.now()) return "fresh";
    const age = Date.now() - loadedAt;
    const byAge = (maxAgeMs: number) => (age < maxAgeMs ? "fresh" : "stale");
    // 找不到的資料看不出是哪家商城，只存一下子，重新上架後才會很快出現
    if (value === null) return byAge(MISSING_MAX_AGE_MS);

    const shopId = shopIdOf?.(value);
    if (!shopId) return byAge(maxAgeSeconds * SECOND);

    const isBefore = (changedAt: number) =>
      loadedAt <= changedAt + CLOCK_MARGIN_MS;
    const here = await readEntry<number>(toCacheUrl(event, changedKey(shopId)));
    if (here && isBefore(here.value)) return "changed";
    if (age < SKIP_CHECK_MS) return "fresh";
    if (age >= UNCHANGED_MAX_AGE_MS) return "stale";

    const changedAt = await readChangedAt(event, shopId);
    if (changedAt === null) return byAge(maxAgeSeconds * SECOND);
    return isBefore(changedAt) ? "stale" : "fresh";
  }

  const entry = await readEntry<T>(url);
  const status = entry && (await check(entry));
  if (entry && status === "fresh") return entry.value;

  const refresh = async () => {
    const loadedAt = Date.now();
    const value = await load();
    await save({ value, loadedAt });
    return value;
  };
  if (!entry) return refresh();

  const lock = () => save({ ...entry, retryAt: Date.now() + REFRESH_LOCK_MS });
  // 資料庫變慢時，不讓每個請求都再去查一次。剛改過的例外：同時的請求也要拿到新資料
  if (status === "stale") await lock();
  const work = refresh().catch(async (error) => {
    console.error("[cache] 更新失敗，先用舊資料", key, error);
    await lock();
    return entry.value;
  });
  event.waitUntil(work); // 等太久先回應時，仍要把新資料存起來
  return withTimeout(work, MAX_WAIT_MS, () => entry.value);
}
