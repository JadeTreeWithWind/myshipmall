<script setup lang="ts">
// 外部引用
import { SEARCH_DESC, SORT_OPTIONS } from "~/constants/text";

// 常量宣告
const config = useRuntimeConfig();

const SCROLL_CACHE_KEY = "search-scroll-state";

// 搜尋條件以網址為準
const route = useRoute();
const router = useRouter();
const q = computed(() => String(route.query.q ?? ""));
const sort = computed({
  get: () => String(route.query.sort ?? DEFAULT_SORT),
  set: (value) =>
    router.replace({
      query: {
        ...route.query,
        sort: value === DEFAULT_SORT ? undefined : value,
      },
    }),
});

/** 從商品頁返回時，取回離開前的列表與捲動位置 */
function takeScrollCache() {
  if (import.meta.server || useNuxtApp().isHydrating) return null;
  try {
    const raw = sessionStorage.getItem(SCROLL_CACHE_KEY);
    sessionStorage.removeItem(SCROLL_CACHE_KEY);
    const cache = raw ? JSON.parse(raw) : null;
    return cache?.q === q.value && cache?.sort === sort.value ? cache : null;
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
} = usePagedList<ProductCardData>(
  "search",
  (offset) =>
    $fetch<ProductCardData[]>("/api/products/search", {
      query: { q: q.value || undefined, sort: sort.value, offset },
    }),
  { watch: [q, sort], initial: cache },
);
const { sentinel } = useInfiniteScroll(loadMore);

onBeforeRouteLeave((to) => {
  // 換條件重新載入時，畫面上的列表和目前的條件對不起來，不能存
  if (isReloading.value || !to.path.startsWith("/product/")) return;
  const state = {
    items: products.value,
    hasMore: hasMore.value,
    scrollY: window.scrollY,
    q: q.value,
    sort: sort.value,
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
  title: () => (q.value ? `搜尋「${q.value}」` : "搜尋商品"),
  link: [{ rel: "canonical", href: `${config.public.siteUrl}/search` }],
  meta: [
    { name: "description", content: SEARCH_DESC },
    { property: "og:title", content: "搜尋商品 — 賣貨便商城" },
    { property: "og:description", content: SEARCH_DESC },
    { property: "og:image", content: `${config.public.siteUrl}/og-image.png` },
    { property: "og:type", content: "website" },
    { property: "og:url", content: `${config.public.siteUrl}/search` },
    { name: "twitter:card", content: "summary_large_image" },
    {
      name: "twitter:image",
      content: `${config.public.siteUrl}/og-image.png`,
    },
  ],
});
</script>

<template>
  <div class="mx-auto min-h-dvh max-w-7xl px-4 py-6 sm:px-6">
    <!-- ── 標題 ── -->
    <div class="mb-6">
      <h1 class="text-base-content text-2xl font-semibold">
        <template v-if="q">「{{ q }}」的搜尋結果</template>
        <template v-else>全部商品</template>
      </h1>
      <p v-if="products.length" class="text-base-content/80 mt-1 text-sm">
        共找到 {{ products.length }}{{ hasMore ? "+" : "" }} 件商品
      </p>
    </div>

    <!-- ── 篩選列 ── -->
    <div
      class="bg-base-100 border-base-300/70 mb-8 flex flex-wrap items-end gap-4 rounded-xl border p-4"
    >
      <!-- 排序 -->
      <div class="flex flex-col gap-1">
        <span class="text-base-content/90 text-xs font-medium">排序</span>
        <div class="flex w-full flex-wrap gap-1">
          <button
            v-for="o in SORT_OPTIONS"
            :key="o.value"
            class="btn btn-sm cursor-pointer"
            :class="sort === o.value ? 'btn-primary' : 'btn-outline'"
            @click="sort = o.value"
          >
            {{ o.label }}
          </button>
        </div>
      </div>
    </div>

    <!-- ── 商品列表 ── -->
    <div
      v-if="products.length"
      class="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      <ProductCard
        v-for="(p, index) in products"
        :key="p.id"
        :id="p.id"
        :name="p.name"
        :main-image="p.main_image"
        :min-price="p.min_price"
        :max-price="p.max_price"
        :shop-name="p.shop_name"
        :shop-id="p.shop_id"
        :click-count="p.click_count"
        :is-eager="index < 5"
      />
    </div>

    <!-- 骨架載入中 -->
    <div
      v-else-if="loading"
      class="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5"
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
          class="text-base-content/70 h-7 w-7"
        />
      </div>
      <p class="text-base-content/90 mb-1 text-base">
        {{ error ? "載入失敗，請稍後再試" : "找不到符合的商品" }}
      </p>
      <p class="text-base-content/80 text-sm">試試不同的關鍵字</p>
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
