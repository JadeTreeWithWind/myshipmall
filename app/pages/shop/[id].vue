<script setup lang="ts">
import { SORT_OPTIONS } from "~/constants/text";

// KeepAlive 靠元件名稱辨認；不取名的話和商品頁同樣叫 [id]，商品頁會跟著被保留，看到舊資料
defineOptions({ name: "ShopPage" });

// 常量宣告
const route = useRoute();
const config = useRuntimeConfig();
const shopId = route.params.id as string;
const keys = shopKeys(shopId);
const shopUrl = `${config.public.siteUrl}${route.path}`;

// 響應式狀態/變數
const { sanitize } = useSanitize();
const supabase = useSupabase();

const sort = ref<ProductSort>(DEFAULT_SORT);

const {
  data: shop,
  error: shopError,
  pending: shopPending,
} = useRecord(keys.shop, () =>
  supabase
    .from("shops")
    .select("id, name, image_url, description, shop_url, updated_at")
    .eq("id", shopId)
    .maybeSingle(),
);

const {
  items: products,
  loading,
  error: productsError,
  hasMore,
  loadMore,
  refresh: refreshProducts,
} = usePagedList<ProductCardData>(
  keys.products,
  (offset) =>
    $fetch<ProductCardData[]>("/api/products/search", {
      query: { shop: shopId, sort: sort.value, offset },
    }),
  { watch: [sort] },
);
const { sentinel } = useInfiniteScroll(loadMore);

// 計算屬性
const safeShopUrl = computed(() => safeMyshipUrl(shop.value?.shop_url));

const shopDesc = computed(() =>
  toSummary(shop.value?.description || shop.value?.name || ""),
);

// 生命週期鉤子
useHead({
  title: () => shop.value?.name ?? "商城",
  link: [{ rel: "canonical", href: shopUrl }],
  meta: [
    { name: "description", content: () => shopDesc.value },
    {
      property: "og:title",
      content: () => shop.value?.name ?? "",
    },
    {
      property: "og:description",
      content: () => shopDesc.value,
    },
    { property: "og:image", content: () => shop.value?.image_url ?? "" },
    { property: "og:type", content: "website" },
    { property: "og:url", content: shopUrl },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: () => shop.value?.image_url ?? "" },
  ],
  script: computed(() =>
    shop.value
      ? [
          {
            type: "application/ld+json",
            innerHTML: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Store",
                  name: shop.value.name,
                  description: shopDesc.value,
                  image: shop.value.image_url,
                  url: shopUrl,
                },
                breadcrumbLd([
                  ["首頁", config.public.siteUrl],
                  [shop.value.name, shopUrl],
                ]),
              ],
            }),
          },
        ]
      : [],
  ),
});

const _savedScrollY = ref(0);
onDeactivated(() => {
  _savedScrollY.value = window.scrollY;
});
onActivated(() => {
  nextTick(() =>
    window.scrollTo({ top: _savedScrollY.value, behavior: "instant" }),
  );
});

definePageMeta({ keepalive: { max: 5 } });
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 sm:px-6 sm:py-4">
    <!-- 找不到或載入失敗 -->
    <div
      v-if="!shopPending && (shopError || !shop)"
      class="flex flex-col items-center gap-4 py-32 text-center"
    >
      <Icon
        name="heroicons:face-frown"
        class="text-base-content/30 h-16 w-16"
      />
      <template v-if="shopError">
        <p class="text-base-content/80">載入失敗，請稍後再試</p>
        <button
          class="btn btn-primary btn-sm"
          @click="refreshNuxtData(Object.values(keys))"
        >
          重試
        </button>
      </template>
      <template v-else>
        <p class="text-base-content/80">找不到此商城</p>
        <NuxtLink to="/" class="btn btn-primary btn-sm">回首頁</NuxtLink>
      </template>
    </div>

    <template v-else>
      <!-- ── 商城資訊 ── -->
      <div class="bg-base-100 border-base-300/70 mb-10 rounded-2xl border p-6">
        <!-- Skeleton -->
        <template v-if="shopPending">
          <div class="flex flex-wrap items-start gap-5">
            <div class="skeleton h-20 w-20 shrink-0 rounded-2xl" />
            <div class="flex flex-1 flex-col gap-3 pt-1">
              <div class="skeleton h-7 w-48 rounded-lg" />
              <div class="skeleton h-4 w-32 rounded" />
              <div class="skeleton h-4 w-28 rounded" />
            </div>
          </div>
        </template>

        <!-- 實際內容 -->
        <template v-else>
          <div class="flex flex-wrap items-start gap-5">
            <!-- 商城圖片 -->
            <div class="shrink-0">
              <div
                class="bg-base-200 border-base-300/50 h-20 w-20 overflow-hidden rounded-2xl border"
              >
                <FallbackImage
                  :sources="[shop?.image_url]"
                  :alt="shop?.name ?? ''"
                >
                  <Icon name="heroicons:building-storefront" class="h-8 w-8" />
                </FallbackImage>
              </div>
            </div>

            <div class="min-w-0 flex-1">
              <h1 class="text-base-content text-2xl font-semibold">
                {{ shop?.name }}
              </h1>
              <DataAge :updated-at="shop?.updated_at" class="mt-1" />
              <a
                v-if="safeShopUrl"
                :href="safeShopUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="text-primary mt-2 inline-flex cursor-pointer items-center gap-1 text-base hover:underline"
              >
                前往賣貨便賣場
                <Icon
                  name="heroicons:arrow-top-right-on-square"
                  class="h-3.5 w-3.5"
                />
              </a>
            </div>
          </div>

          <!-- 商城描述 -->
          <ExternalLinkGuard v-if="shop?.description">
            <div
              class="prose text-base-content/80 border-base-300/50 mt-5 max-w-none border-t pt-5 text-sm sm:text-base"
              v-html="sanitize(shop.description)"
            />
          </ExternalLinkGuard>
        </template>
      </div>

      <!-- ── 商品列表 ── -->
      <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <h2 class="text-base-content text-xl font-semibold">商城商品</h2>
        </div>
        <select
          v-model="sort"
          aria-label="排序方式"
          class="select bg-base-100 focus:border-primary/60 cursor-pointer"
        >
          <option v-for="o in SORT_OPTIONS" :key="o.value" :value="o.value">
            {{ o.label }}
          </option>
        </select>
      </div>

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

      <div
        v-else-if="loading"
        class="grid grid-cols-2 gap-x-2.5 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4 xl:grid-cols-5"
      >
        <SkeletonCard v-for="i in 6" :key="i" />
      </div>

      <div v-else class="py-24 text-center">
        <div
          class="bg-base-200 mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl"
        >
          <Icon
            name="heroicons:shopping-bag"
            class="text-base-content/80 h-7 w-7"
          />
        </div>
        <p class="text-base-content text-lg">
          {{
            productsError ? "載入失敗，請稍後再試" : "此商城目前沒有上架商品"
          }}
        </p>
        <button
          v-if="productsError"
          class="btn btn-primary btn-sm mt-3"
          @click="refreshProducts()"
        >
          重試
        </button>
      </div>

      <!-- 無限捲動 sentinel -->
      <div v-if="hasMore && products.length" ref="sentinel" class="h-1" />

      <!-- 載入更多（備援按鈕） -->
      <div v-if="hasMore && products.length" class="mt-8 flex justify-center">
        <button
          class="btn btn-outline cursor-pointer rounded-xl px-8"
          :disabled="loading"
          @click="loadMore"
        >
          <span v-if="loading" class="loading loading-spinner loading-sm" />
          {{ loading ? "載入中…" : "載入更多" }}
        </button>
      </div>
    </template>
  </div>
</template>
