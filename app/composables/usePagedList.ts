import type { WatchSource } from "vue";

interface PagedListOptions<T> {
  /** 這些值改變時重新載入第一頁 */
  watch?: WatchSource[];
  /** 已經有資料時（例如返回上一頁）直接使用，不重新抓 */
  initial?: { items: T[]; hasMore: boolean } | null;
  pageSize?: number;
}

/**
 * 分頁列表：第一頁由 SSR 載入，後續頁面用 loadMore() 接上。
 * @param key useAsyncData 的 key
 * @param fetchPage 依 offset 取得一頁資料
 * @param options 重新載入的時機、初始資料與每頁筆數
 * @returns 目前列表、載入狀態，以及載入更多／重新整理的函式
 */
export function usePagedList<T>(
  key: string,
  fetchPage: (offset: number) => Promise<T[]>,
  { watch: sources = [], initial, pageSize = 20 }: PagedListOptions<T> = {},
) {
  const { minLoadingTime } = useMinLoadingTime();
  // 瀏覽器端至少顯示 300ms 載入動畫避免閃爍；SSR 看不到動畫，不必等
  const loadPage = (offset: number) =>
    import.meta.server ? fetchPage(offset) : minLoadingTime(fetchPage(offset));

  let seed = initial?.items ?? []; // 只用一次，重新載入失敗時才不會跳回舊資料

  const {
    data: firstPage,
    status,
    error,
    refresh,
  } = useAsyncData(
    key,
    () => {
      seed = [];
      return loadPage(0);
    },
    {
      default: () => seed,
      immediate: !initial,
      watch: sources,
    },
  );

  const morePages = shallowRef<T[]>([]);
  const isLoadingMore = ref(false);
  const hasEnded = ref(initial ? !initial.hasMore : false);
  let version = 0; // 第一頁換新後，丟掉還在路上的舊分頁

  const items = computed(
    () => [...(firstPage.value ?? []), ...morePages.value] as T[],
  );
  const isReloading = computed(() => status.value === "pending");
  const loading = computed(() => isReloading.value || isLoadingMore.value);
  const hasMore = computed(
    () => !hasEnded.value && (firstPage.value?.length ?? 0) >= pageSize,
  );

  async function loadMore() {
    if (loading.value || !hasMore.value) return;
    const current = version;
    isLoadingMore.value = true;
    try {
      const page = await loadPage(items.value.length);
      if (current !== version) return;
      morePages.value = [...morePages.value, ...page];
      hasEnded.value = page.length < pageSize;
    } catch (err) {
      if (current !== version) return;
      console.error(`[${key}]`, err);
      useToast().error("載入失敗，請稍後再試");
    } finally {
      if (current === version) isLoadingMore.value = false;
    }
  }

  watch(
    firstPage,
    () => {
      version++;
      morePages.value = [];
      hasEnded.value = false;
      isLoadingMore.value = false;
    },
    { flush: "sync" },
  );

  return { items, loading, isReloading, error, hasMore, loadMore, refresh };
}
