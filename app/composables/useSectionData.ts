/**
 * 頁面做好超過這個時間，打開後就在背景換成最新資料。
 * 要比首頁貨架的伺服器快取（30 分鐘）短很多，兩段時間會相加
 */
const STALE_MS = 5 * 60 * 1000;

interface SectionDataOptions {
  /** 只在瀏覽器載入：伺服器不用等，從手機快取打開頁面時也是新的一批 */
  isClientOnly?: boolean;
}

/**
 * 載入頁面上一個區塊的資料，重新載入失敗時保留原本的內容。
 * 頁面可能是 Service Worker 存的舊 HTML，太舊或缺資料時會自動更新。
 * @param url API 路徑
 * @param query 查詢參數
 * @param options 載入方式
 * @returns 資料、是否載入中，以及重新載入的函式（回傳是否成功）
 */
export function useSectionData<T>(
  url: string,
  query: Record<string, string | number>,
  { isClientOnly = false }: SectionDataOptions = {},
) {
  const { minLoadingTime } = useMinLoadingTime();
  const renderedAt = useState("section:rendered-at", () => Date.now());
  const requestFetch = useRequestFetch(); // SSR 時快取才能在回應後繼續更新
  const request = () => requestFetch(url, { query }) as Promise<T>;

  const { data, status } = useAsyncData(
    `${url}:${JSON.stringify(query)}`,
    // SSR 看不到載入動畫，不必等
    () => (import.meta.server ? request() : minLoadingTime(request())),
    { server: !isClientOnly, lazy: isClientOnly },
  );
  // 只在瀏覽器載入的區塊，伺服器端是 idle，也要先畫出骨架
  const pending = computed(
    () => status.value === "idle" || status.value === "pending",
  );

  /** 不用 useAsyncData 的 refresh：它失敗時會清空資料，整個區塊會消失 */
  async function reload(): Promise<boolean> {
    try {
      data.value = (await request()) as typeof data.value;
      return true;
    } catch {
      return false;
    }
  }

  if (!isClientOnly && useNuxtApp().isHydrating) {
    onMounted(() => {
      if (!data.value || Date.now() - renderedAt.value > STALE_MS) reload();
    });
  }

  return { data, pending, reload };
}
