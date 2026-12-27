<script setup lang="ts">
// 外部引用
import { HOME_DESC } from "~/constants/text";

// 常量宣告
const SHELF_SIZE = 10;
const config = useRuntimeConfig();

// 響應式狀態/變數
const { data: hotProducts, pending: hotPending } = useShelf({
  sort: "popular",
});
const { data: saleProducts, pending: salePending } = useShelf({
  sort: "popular",
  sale: "1",
});
const { data: newProducts, pending: newPending } = useShelf({ sort: "newest" });
const {
  data: randomProducts,
  pending: randomPending,
  shuffle: shuffleProducts,
} = useRandom<ProductCardData>("/api/products/random", SHELF_SIZE);
const {
  data: randomShops,
  pending: shopsPending,
  shuffle: shuffleShops,
} = useRandom<ShopCardData>("/api/shops/random", 6);

const { data: categoryImages } =
  useFetch<Record<string, string[]>>("/api/categories");

const { data: stats } = useFetch<{ products: number; shops: number }>(
  "/api/stats",
);

// 計算屬性
/** 橫幅的三張商品照，各帶備用圖，失效時換下一張 */
const heroImages = computed(() => {
  const images = hotProducts.value?.map((p) => p.main_image) ?? [];
  return [0, 1, 2].map((i) => [images[i], images[i + 3], images[i + 6]]);
});
const newImages = computed(
  () => newProducts.value?.map((p) => p.main_image) ?? [],
);

/** 網站特色；只寫本站真的做得到的事 */
const highlights = computed(() => [
  {
    icon: "heroicons:squares-2x2",
    label: stats.value
      ? `${stats.value.products.toLocaleString("zh-TW")} 件商品`
      : "上千件商品",
  },
  {
    icon: "heroicons:building-storefront",
    label: stats.value
      ? `${stats.value.shops.toLocaleString("zh-TW")} 個賣場`
      : "上百個賣場",
  },
  { icon: "heroicons:shield-check", label: "到賣貨便官方頁面結帳" },
  { icon: "heroicons:gift", label: "免費使用，不抽成" },
]);

// 核心邏輯與函數
/** 載入一排貨架的商品 */
function useShelf(query: { sort: ProductSort; sale?: string }) {
  return useFetch<ProductCardData[]>("/api/products/search", {
    query: { ...query, offset: 0, limit: SHELF_SIZE },
  });
}

/** 載入隨機推薦。換一批不用 refresh：它失敗時會清空資料，整個區塊會消失 */
function useRandom<T>(url: string, count: number) {
  const { data, pending } = useFetch<T[]>(url, { query: { count } });

  async function shuffle() {
    try {
      data.value = (await $fetch(url, {
        query: { count },
      })) as typeof data.value;
    } catch {
      useToast().error("換一批失敗，請稍後再試");
    }
  }

  return { data, pending, shuffle };
}

// 生命週期鉤子
useHead({
  // 沒有 title 時，layout 的 titleTemplate 會用站名當標題
  meta: [
    { name: "description", content: HOME_DESC },
    { property: "og:title", content: "賣貨便商城 — 賣貨便商品瀏覽平台" },
    { property: "og:description", content: HOME_DESC },
    { property: "og:type", content: "website" },
    { property: "og:url", content: config.public.siteUrl },
    { property: "og:image", content: `${config.public.siteUrl}/og-image.png` },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: "賣貨便商城 — 賣貨便商品瀏覽平台" },
    { name: "twitter:description", content: HOME_DESC },
    { name: "twitter:image", content: `${config.public.siteUrl}/og-image.png` },
  ],
});
</script>

<template>
  <div>
    <!-- ── 橫幅 ── -->
    <section
      class="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 pt-4 pb-8 sm:gap-4 sm:px-6 sm:pt-6 sm:pb-12 lg:grid-cols-3 lg:grid-rows-2"
    >
      <div
        class="bg-promo relative col-span-2 flex min-h-52 items-center overflow-hidden rounded-2xl p-5 sm:min-h-80 sm:p-10 lg:row-span-2"
      >
        <div class="relative z-1 max-w-[55%]">
          <h1
            class="text-base-content text-[clamp(1rem,5.6vw,1.25rem)] leading-tight font-bold whitespace-nowrap sm:text-3xl md:text-4xl xl:text-5xl xl:leading-tight"
          >
            賣貨便的好物，<br />一次逛完
          </h1>
          <p class="text-base-content/80 mt-2 text-sm sm:mt-4 sm:text-base">
            甜點、手作、周邊，幾百個賣場都在這裡。
          </p>
          <NuxtLink
            to="/search"
            class="btn btn-primary sm:btn-lg mt-4 rounded-full sm:mt-6"
            >開始逛</NuxtLink
          >
        </div>
        <div
          v-for="(sources, index) in heroImages"
          :key="index"
          class="border-base-100 absolute aspect-square overflow-hidden rounded-2xl border-4 shadow-lg"
          :class="
            [
              'top-[7%] right-[13%] h-[36%] -rotate-6 sm:right-[19%] sm:h-[46%]',
              'top-[20%] -right-[3%] h-[36%] rotate-6 sm:-right-[2%] sm:h-[44%]',
              'right-[7%] bottom-[6%] h-[40%] rotate-2 sm:right-[10%] sm:bottom-[5%] sm:h-[46%]',
            ][index]
          "
        >
          <FallbackImage :sources="sources" alt="" is-eager />
        </div>
      </div>

      <NuxtLink
        to="/search?sort=newest"
        class="group bg-deep relative flex min-h-32 overflow-hidden rounded-2xl p-4 text-white sm:p-6"
      >
        <span class="relative z-1">
          <span class="block text-lg font-bold sm:text-2xl">最新上架</span>
          <span class="mt-1 block text-xs text-white/85 sm:text-sm"
            >看看剛到的</span
          >
        </span>
        <span
          class="absolute -right-3 -bottom-4 aspect-square w-[52%] rotate-6 overflow-hidden rounded-2xl border-4 border-white/90 transition-transform duration-300 group-hover:rotate-3 sm:w-[46%]"
        >
          <FallbackImage :sources="newImages" alt="" is-eager />
        </span>
      </NuxtLink>

      <NuxtLink
        to="/import"
        class="group bg-base-200 text-base-content relative flex min-h-32 overflow-hidden rounded-2xl p-4 sm:p-6"
      >
        <span class="relative z-1">
          <span class="block text-lg font-bold sm:text-2xl">我有賣場</span>
          <span class="text-base-content/80 mt-1 block text-xs sm:text-sm"
            >免費一鍵匯入商品</span
          >
        </span>
        <Icon
          name="heroicons:building-storefront"
          class="text-primary absolute right-3 bottom-2 text-5xl transition-transform duration-300 group-hover:scale-110 sm:right-6 sm:bottom-4 sm:text-7xl"
        />
      </NuxtLink>
    </section>

    <!-- ── 分類入口 ── -->
    <nav
      aria-label="商品分類"
      class="mx-auto max-w-7xl px-4 pb-10 sm:px-6 sm:pb-14"
    >
      <h2 class="text-base-content mb-4 text-xl font-bold sm:mb-5 sm:text-2xl">
        逛分類
      </h2>
      <ul class="grid grid-cols-5 gap-x-2 gap-y-4 lg:grid-cols-10 lg:gap-x-4">
        <li v-for="c in CATEGORIES" :key="c.value">
          <NuxtLink
            :to="{ path: '/search', query: { category: c.value } }"
            class="group hover:text-primary flex flex-col items-center gap-2 text-center text-[min(4vw,0.8125rem)] font-medium whitespace-nowrap sm:text-sm"
          >
            <span
              class="bg-base-200 block aspect-square w-full max-w-24 overflow-hidden rounded-full"
            >
              <FallbackImage
                :sources="categoryImages?.[c.value] ?? []"
                alt=""
                class="transition-transform duration-300 group-hover:scale-110"
              >
                <Icon :name="c.icon" class="text-primary h-6 w-6" />
              </FallbackImage>
            </span>
            {{ c.label }}
          </NuxtLink>
        </li>
      </ul>
    </nav>

    <ProductShelf
      title="特價中"
      to="/search?sale=1"
      :products="saleProducts"
      :is-pending="salePending"
      is-eager
      is-promo
    />
    <ProductShelf
      title="熱門商品"
      to="/search?sort=popular"
      :products="hotProducts"
      :is-pending="hotPending"
    />
    <!-- ── 網站特色 ── -->
    <section class="bg-base-200 mb-10 py-6 sm:mb-14 sm:py-8">
      <ul
        class="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 sm:gap-4 sm:px-6 lg:grid-cols-4"
      >
        <li
          v-for="item in highlights"
          :key="item.icon"
          class="bg-base-100 text-base-content flex items-center gap-2.5 rounded-xl px-3 py-4 text-sm font-medium sm:justify-center sm:py-6 sm:text-base"
        >
          <Icon
            :name="item.icon"
            class="text-primary shrink-0 text-2xl sm:text-3xl"
          />
          {{ item.label }}
        </li>
      </ul>
    </section>

    <!-- ── 隨機賣場 ── -->
    <section
      v-if="shopsPending || randomShops?.length"
      class="mx-auto max-w-7xl px-4 pb-10 sm:px-6 sm:pb-14"
    >
      <div class="mb-3 flex items-baseline gap-4 sm:mb-5">
        <h2 class="text-base-content text-xl font-bold sm:text-2xl">
          逛逛這些賣場
        </h2>
        <ShuffleButton label="換一批賣場" @shuffle="shuffleShops" />
      </div>
      <ul
        class="-mx-4 flex [scrollbar-width:none] gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:px-0 lg:grid-cols-3"
      >
        <template v-if="randomShops?.length">
          <li
            v-for="shop in randomShops"
            :key="shop.id"
            class="w-64 shrink-0 sm:w-auto sm:min-w-0"
          >
            <ShopCard :shop="shop" />
          </li>
        </template>
        <template v-else>
          <li
            v-for="i in 6"
            :key="i"
            class="skeleton h-44 w-64 shrink-0 rounded-2xl sm:w-auto"
          />
        </template>
      </ul>
    </section>

    <ProductShelf
      title="最新上架"
      to="/search?sort=newest"
      :products="newProducts"
      :is-pending="newPending"
    />
    <ProductShelf
      title="隨便逛逛"
      :products="randomProducts"
      :is-pending="randomPending"
    >
      <template #action>
        <ShuffleButton label="換一批商品" @shuffle="shuffleProducts" />
      </template>
    </ProductShelf>
  </div>
</template>
