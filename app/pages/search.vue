<script setup lang="ts">
// 外部引用
import { PRICE_OPTIONS, SEARCH_DESC, SORT_OPTIONS } from "~/constants/text";

// 常量宣告
const config = useRuntimeConfig();
const requestFetch = useRequestFetch(); // SSR 時快取才能在回應後繼續更新

const SCROLL_CACHE_KEY = "search-scroll-state";

// 搜尋條件以網址為準
const route = useRoute();
const router = useRouter();
const q = computed(() => String(route.query.q ?? ""));
const setQuery = (changes: Record<string, string | undefined>) =>
  router.replace({ query: { ...route.query, ...changes } });

const sort = computed({
  get: () => String(route.query.sort ?? DEFAULT_SORT),
  set: (value) =>
    setQuery({ sort: value === DEFAULT_SORT ? undefined : value }),
});
const price = computed({
  // 網址被改成不認得的值時，當作沒選
  get: () =>
    PRICE_OPTIONS.find((o) => o.value === route.query.price)?.value ?? "",
  set: (value) => setQuery({ price: value || undefined }),
});
const onSale = computed({
  get: () => route.query.sale === "1",
  set: (value) => setQuery({ sale: value ? "1" : undefined }),
});
const category = computed(() =>
  CATEGORIES.find((c) => c.value === route.query.category),
);
const hasFilter = computed(
  () => !!(category.value || price.value || onSale.value),
);

const apiQuery = computed(() => {
  const [min, max] = price.value.split("-");
  return {
    q: q.value || undefined,
    category: category.value?.value,
    min: min || undefined,
    max: max || undefined,
    sale: onSale.value ? "1" : undefined,
    sort: sort.value,
  };
});
// 判斷條件有沒有變，也用來認出離開前的列表
const filterKey = computed(() => JSON.stringify(apiQuery.value));
const pageUrl = computed(
  () =>
    `${config.public.siteUrl}/search${category.value ? `?category=${category.value.value}` : ""}`,
);
const heading = computed(() =>
  q.value
    ? `「${q.value}」的搜尋結果`
    : (category.value?.label ?? (onSale.value ? "特價商品" : "全部商品")),
);

/** 從商品頁或商城頁返回時，取回離開前的列表與捲動位置 */
function takeScrollCache() {
  if (import.meta.server || useNuxtApp().isHydrating) return null;
  try {
    const raw = sessionStorage.getItem(SCROLL_CACHE_KEY);
    sessionStorage.removeItem(SCROLL_CACHE_KEY);
    // 只有按返回時才用；從選單重新點進來要看到新的列表
    if (!history.state?.forward) return null;
    const cache = raw ? JSON.parse(raw) : null;
    return cache?.filterKey === filterKey.value ? cache : null;
  } catch {
    return null; // 瀏覽器禁用儲存空間或內容損壞，改為重新載入
  }
}
const cache = takeScrollCache();

const {
  items: products,
  loading,
  isReloading,
  error,
  hasMore,
  loadMore,
  refresh,
} = usePagedList<ProductCardData>(
  "search",
  (offset) =>
    requestFetch<ProductCardData[]>("/api/products/search", {
      query: { ...apiQuery.value, offset },
    }),
  { watch: [filterKey], initial: cache },
);
const { sentinel } = useInfiniteScroll(loadMore);

onBeforeRouteLeave((to) => {
  // 換條件重新載入時，畫面上的列表和目前的條件對不起來，不能存
  if (isReloading.value || !/^\/(product|shop)\//.test(to.path)) return;
  const state = {
    items: products.value,
    hasMore: hasMore.value,
    scrollY: window.scrollY,
    filterKey: filterKey.value,
  };
  try {
    sessionStorage.setItem(SCROLL_CACHE_KEY, JSON.stringify(state));
  } catch {
    // 空間已滿或被禁用：只是不記位置，不該擋住換頁
  }
});

onMounted(async () => {
  if (!cache) return;
  await nextTick();
  window.scrollTo(0, cache.scrollY);
});

useHead({
  title: () =>
    q.value ? `搜尋「${q.value}」` : (category.value?.label ?? "搜尋商品"),
  link: [{ rel: "canonical", href: pageUrl }],
  meta: [
    { name: "description", content: SEARCH_DESC },
    { property: "og:title", content: "搜尋商品 — 賣貨商城" },
    { property: "og:description", content: SEARCH_DESC },
    {
      property: "og:image",
      content: `${config.public.siteUrl}/og-image.png?v=2`,
    },
    { property: "og:type", content: "website" },
    { property: "og:url", content: pageUrl },
    { name: "twitter:card", content: "summary_large_image" },
    {
      name: "twitter:image",
      content: `${config.public.siteUrl}/og-image.png?v=2`,
    },
  ],
});
</script>

<template>
  <div class="mx-auto min-h-dvh max-w-7xl px-4 py-6 sm:px-6">
    <!-- ── 標題 ── -->
    <div class="mb-6">
      <h1 class="text-base-content text-2xl font-semibold">
        {{ heading }}
      </h1>
      <p v-if="products.length" class="text-base-content/80 mt-1 text-sm">
        共找到 {{ products.length }}{{ hasMore ? "+" : "" }} 件商品
      </p>
    </div>

    <!-- ── 分類 ── -->
    <nav
      aria-label="商品分類"
      class="-mx-4 mb-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      <NuxtLink
        v-for="c in [{ value: undefined, label: '全部' }, ...CATEGORIES]"
        :key="c.label"
        :to="{ query: { ...route.query, category: c.value } }"
        replace
        class="btn btn-sm shrink-0 rounded-full"
        :class="
          category?.value === c.value
            ? 'btn-primary'
            : 'bg-base-200 border-transparent'
        "
        :aria-current="category?.value === c.value ? 'true' : undefined"
      >
        {{ c.label }}
      </NuxtLink>
    </nav>

    <!-- ── 篩選與排序 ── -->
    <div class="mb-8 flex flex-wrap items-center gap-2 sm:gap-3">
      <select
        v-model="price"
        aria-label="價格範圍"
        class="select select-sm w-auto cursor-pointer"
      >
        <option v-for="o in PRICE_OPTIONS" :key="o.value" :value="o.value">
          {{ o.label }}
        </option>
      </select>
      <label class="flex cursor-pointer items-center gap-2 px-1 text-sm">
        <input
          v-model="onSale"
          type="checkbox"
          class="checkbox checkbox-primary checkbox-sm"
        />
        特價
      </label>
      <select
        v-model="sort"
        aria-label="排序方式"
        class="select select-sm w-auto cursor-pointer sm:ml-auto"
      >
        <option v-for="o in SORT_OPTIONS" :key="o.value" :value="o.value">
          {{ o.label }}
        </option>
      </select>
    </div>

    <!-- ── 商品列表 ── -->
    <div
      v-if="products.length"
      class="grid grid-cols-2 gap-x-2.5 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4 xl:grid-cols-5"
    >
      <ProductCard
        v-for="(p, index) in products"
        :key="p.id"
        :product="p"
        :is-eager="index < 5"
      />
    </div>

    <!-- 骨架載入中 -->
    <div
      v-else-if="loading"
      class="grid grid-cols-2 gap-x-2.5 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4 xl:grid-cols-5"
    >
      <SkeletonCard v-for="i in 10" :key="i" />
    </div>

    <!-- 無結果 -->
    <div v-else class="py-24 text-center">
      <div
        class="bg-base-200 mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl"
      >
        <Icon
          name="heroicons:magnifying-glass"
          aria-hidden="true"
          class="text-base-content/80 h-7 w-7"
        />
      </div>
      <p class="text-base-content/90 mb-1 text-base">
        {{ error ? "載入失敗，請稍後再試" : "找不到符合的商品" }}
      </p>
      <button
        v-if="error"
        class="btn btn-primary btn-sm mt-3"
        @click="refresh()"
      >
        重試
      </button>
      <NuxtLink
        v-else-if="hasFilter"
        :to="{ query: { q: q || undefined } }"
        class="btn btn-sm btn-outline mt-3"
        >清除篩選</NuxtLink
      >
      <p v-else class="text-base-content/80 text-sm">試試不同的關鍵字</p>
    </div>

    <!-- ── 無限捲動 sentinel ── -->
    <div v-if="hasMore && products.length" ref="sentinel" class="h-1" />

    <!-- ── 載入更多（備援按鈕） ── -->
    <div v-if="hasMore && products.length" class="mt-8 flex justify-center">
      <button
        class="btn btn-outline cursor-pointer rounded-xl px-8"
        :disabled="loading"
        @click="loadMore"
      >
        <span v-if="loading" class="loading loading-spinner loading-sm" />
        {{ loading ? "載入中…" : "載入更多商品" }}
      </button>
    </div>
  </div>
</template>
