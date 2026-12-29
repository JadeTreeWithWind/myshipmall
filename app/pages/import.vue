<script setup lang="ts">
// 外部引用
import type { ShopData, SpecData } from "../../server/utils/types";
import { IMPORT_FAQS as faqItems } from "~/constants/text";

// 類型定義
declare global {
  interface Window {
    turnstile: {
      render: (
        container: string | HTMLElement,
        options: Record<string, unknown>,
      ) => string;
      execute: (widgetId: string) => void;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

// 常量宣告
const config = useRuntimeConfig();
const { minLoadingTime } = useMinLoadingTime();
const URL_PATTERN =
  /^https:\/\/myship\.7-11\.com\.tw\/general\/detail(?:\/|\?id=)GM\d{10,16}$/;
const PAGE_PHASE = {
  INPUT: "input",
  PREVIEW: "preview",
  SUCCESS: "success",
};

// 響應式狀態/變數
const url = ref("");
const urlError = ref("");
const phase = ref(PAGE_PHASE.INPUT);
const loading = ref(false);
const errorMsg = ref("");
const previewData = ref<ShopData | null>(null);
const importResult = ref<{
  shop_id: string;
  shop_name: string;
  product_count: number;
} | null>(null);
const turnstileWidgetId = ref<string | null>(null);
const turnstileContainer = ref<HTMLElement | null>(null);
const agreedToTerms = ref(false);
const hasPermission = ref(false);
let turnstileScript: Promise<void> | undefined;

// 核心邏輯與函數
/** 載入人機驗證（只有這頁需要）；失敗後再呼叫會重新下載 */
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  turnstileScript ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      s.remove();
      turnstileScript = undefined;
      reject(new Error("人機驗證載入失敗，請檢查網路後再試一次"));
    };
    document.head.appendChild(s);
  });
  return turnstileScript;
}

async function getTurnstileToken(): Promise<string> {
  await loadTurnstile();
  return new Promise((resolve, reject) => {
    if (turnstileWidgetId.value) {
      window.turnstile.remove(turnstileWidgetId.value);
      turnstileWidgetId.value = null;
    }

    const id = window.turnstile.render(turnstileContainer.value!, {
      sitekey: config.public.turnstileSiteKey,
      execution: "execute",
      appearance: "interaction-only",
      callback: (token: string) => {
        if (turnstileWidgetId.value !== id) return;
        resolve(token);
      },
      "error-callback": () => {
        if (turnstileWidgetId.value !== id) return;
        reject(new Error("Turnstile 驗證失敗，請重試"));
      },
      "expired-callback": () => {
        if (turnstileWidgetId.value !== id) return;
        reject(new Error("Turnstile token 已過期，請重試"));
      },
      "timeout-callback": () => {
        if (turnstileWidgetId.value !== id) return;
        reject(new Error("人機驗證逾時，請重試"));
      },
    });
    turnstileWidgetId.value = id;
    window.turnstile.execute(id);
  });
}

/** 預覽的價格；算法和匯入後的商品卡片一致（supabase/02_functions.sql） */
function priceRange(specs: SpecData[]) {
  const prices = specs.map((s) => (s.sale_price > 0 ? s.sale_price : s.price));
  const max = Math.max(0, ...prices);
  const min = Math.min(max, ...prices.filter((price) => price > 0));
  return min < max
    ? `${formatPrice(min)}–${formatPrice(max)}`
    : formatPrice(max);
}

function validateUrl(): boolean {
  if (!url.value) {
    urlError.value = "請輸入賣場網址";
    return false;
  }
  if (!URL_PATTERN.test(url.value)) {
    urlError.value =
      "格式不正確，請輸入 https://myship.7-11.com.tw/general/detail/GM1234567890123 格式的網址";
    return false;
  }
  urlError.value = "";
  return true;
}

async function handleScrape() {
  if (loading.value || !agreedToTerms.value || !hasPermission.value) return;
  if (!validateUrl()) return;
  loading.value = true;
  errorMsg.value = "";

  try {
    const token = await getTurnstileToken();

    const data = await minLoadingTime(
      $fetch<ShopData>("/api/scrape", {
        method: "POST",
        body: {
          url: url.value,
          turnstile_token: token,
          has_permission: hasPermission.value,
        },
      }),
    );

    previewData.value = data;
    phase.value = PAGE_PHASE.PREVIEW;
  } catch (err: unknown) {
    const e = err as { data?: { message?: string }; message?: string };
    errorMsg.value = e.data?.message || e.message || "讀取失敗，請稍後再試";
  } finally {
    loading.value = false;
  }
}

async function handleConfirmImport() {
  if (loading.value) return;
  loading.value = true;
  errorMsg.value = "";

  try {
    const token = await getTurnstileToken();

    const result = await minLoadingTime(
      $fetch<{
        success: boolean;
        shop_id: string;
        shop_name: string;
        product_count: number;
      }>("/api/confirm-import", {
        method: "POST",
        body: {
          url: url.value,
          turnstile_token: token,
          has_permission: hasPermission.value,
        },
      }),
    );

    importResult.value = result;
    // 看過的商城頁還留在記憶體裡，要換成剛匯入的內容
    refreshNuxtData(Object.values(shopKeys(result.shop_id)));
    phase.value = PAGE_PHASE.SUCCESS;
  } catch (err: unknown) {
    const e = err as {
      data?: { message?: string; statusCode?: number };
      message?: string;
    };
    const status = e.data?.statusCode;
    if (status === 410) {
      errorMsg.value = "預覽已過期（超過 10 分鐘），請重新讀取賣場資料";
      phase.value = PAGE_PHASE.INPUT;
      previewData.value = null;
    } else {
      errorMsg.value = e.data?.message || e.message || "匯入失敗，請稍後再試";
    }
  } finally {
    loading.value = false;
  }
}

function resetToInput() {
  phase.value = PAGE_PHASE.INPUT;
  previewData.value = null;
  importResult.value = null;
  hasPermission.value = false; // 每個賣場都要重新確認
  errorMsg.value = "";
}

// 生命週期鉤子
onMounted(() => {
  loadTurnstile().catch(() => {}); // 先載入；失敗的話，按下讀取時會再試並顯示原因
});

onBeforeUnmount(() => {
  if (turnstileWidgetId.value) {
    window.turnstile?.remove(turnstileWidgetId.value);
  }
});

useHead({
  title: "匯入賣場",
  meta: [
    {
      name: "description",
      content:
        "輸入您的賣貨便賣場網址，將賣場商品一鍵匯入 賣貨商城，建立您的專屬商城頁面。",
    },
    { property: "og:title", content: "匯入賣場 — 賣貨商城" },
    {
      property: "og:description",
      content:
        "輸入您的賣貨便賣場網址，將賣場商品一鍵匯入 賣貨商城，建立您的專屬商城頁面。",
    },
    {
      property: "og:image",
      content: `${config.public.siteUrl}/og-image.png?v=2`,
    },
    { name: "twitter:card", content: "summary_large_image" },
    {
      name: "twitter:image",
      content: `${config.public.siteUrl}/og-image.png?v=2`,
    },
    { property: "og:type", content: "website" },
  ],
});
</script>

<template>
  <div class="min-h-screen px-4 py-12">
    <!-- Turnstile：平常看不到，需要使用者操作時才會出現；固定在畫面下方，捲到哪都看得到 -->
    <div
      ref="turnstileContainer"
      class="fixed inset-x-0 bottom-24 z-50 mx-auto w-fit"
    />

    <div class="mx-auto max-w-4xl">
      <!-- 頁面標題 -->
      <div class="mb-8 text-center">
        <div
          class="bg-primary/10 mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl"
        >
          <Icon name="heroicons:arrow-up-tray" class="text-primary h-5 w-5" />
        </div>
        <h1 class="text-base-content mb-2 text-2xl font-semibold">
          匯入賣貨便賣場
        </h1>
        <p class="text-base-content/90 text-sm">
          輸入您的賣貨便賣場網址，系統將自動讀取並建立商城頁面
        </p>
        <NuxtLink
          to="/articles/import-shop"
          class="text-primary mt-2 inline-block text-sm underline underline-offset-4"
          >第一次匯入？看圖解教學</NuxtLink
        >
      </div>

      <!-- ── 錯誤提示 ── -->
      <div
        v-if="errorMsg"
        role="alert"
        class="bg-error/10 border-error/30 text-error mb-6 flex items-start gap-3 rounded-xl border p-4 text-sm"
      >
        <Icon
          name="heroicons:exclamation-circle"
          class="mt-0.5 h-5 w-5 shrink-0"
        />
        <span>{{ errorMsg }}</span>
      </div>

      <!-- ══════════════ PHASE: input ══════════════ -->
      <div
        v-if="phase === PAGE_PHASE.INPUT"
        class="bg-base-100 border-base-300/70 mx-auto max-w-2xl rounded-2xl border p-6"
      >
        <div class="flex flex-col gap-4">
          <div>
            <label
              for="shop-url"
              class="text-base-content mb-1.5 block text-sm font-medium"
              >賣場網址</label
            >
            <input
              id="shop-url"
              v-model.trim="url"
              type="url"
              placeholder="https://myship.7-11.com.tw/general/detail/GM..."
              class="input bg-base-100 focus:border-primary/60 w-full"
              :class="{ 'input-error': urlError }"
              @keyup.enter="handleScrape"
            />
            <p v-if="urlError" class="text-error mt-1.5 text-xs">
              {{ urlError }}
            </p>
          </div>

          <label class="ml-1 flex cursor-pointer items-start gap-2 text-sm">
            <input
              v-model="hasPermission"
              type="checkbox"
              class="checkbox checkbox-primary checkbox-sm mt-0.5 shrink-0"
            />
            <span class="text-base-content/80">
              我是這個賣場的賣家，或已取得賣家同意
            </span>
          </label>

          <label class="ml-1 flex cursor-pointer items-start gap-2 text-sm">
            <input
              v-model="agreedToTerms"
              type="checkbox"
              class="checkbox checkbox-primary checkbox-sm mt-0.5 shrink-0"
            />
            <span class="text-base-content/80">
              我已閱讀並同意
              <NuxtLink
                to="/terms"
                class="text-primary underline underline-offset-2"
                >服務條款</NuxtLink
              >
            </span>
          </label>

          <button
            class="btn btn-primary w-full cursor-pointer rounded-xl"
            :disabled="loading || !agreedToTerms || !hasPermission"
            @click="handleScrape"
          >
            <span v-if="loading" class="loading loading-spinner loading-sm" />
            {{ loading ? "讀取中…" : "讀取賣場資料" }}
          </button>
        </div>
      </div>

      <!-- ══════════════ PHASE: preview ══════════════ -->
      <div
        v-if="phase === PAGE_PHASE.PREVIEW && previewData"
        class="mx-auto max-w-2xl space-y-4 rounded-2xl border p-6"
      >
        <!-- 賣場資訊卡 -->
        <div class="bg-base-100 border-base-300/70 rounded-2xl border p-5">
          <div class="flex items-center gap-4">
            <div
              class="bg-base-200 border-base-300/50 h-14 w-14 shrink-0 overflow-hidden rounded-xl border"
            >
              <img
                v-if="previewData.image_url"
                :src="previewData.image_url"
                :alt="previewData.name"
                class="h-full w-full object-cover"
              />
              <div
                v-else
                class="flex h-full w-full items-center justify-center"
              >
                <Icon
                  name="heroicons:building-storefront"
                  class="text-base-content/25 h-6 w-6"
                />
              </div>
            </div>
            <div>
              <h2 class="text-base font-semibold">{{ previewData.name }}</h2>
              <p class="text-base-content/90 mt-0.5 text-sm">
                共 {{ previewData.products.length }} 件商品
              </p>
            </div>
          </div>
        </div>

        <!-- 商品列表預覽 -->
        <div class="bg-base-100 border-base-300/70 rounded-2xl border p-5">
          <h3 class="mb-4 text-sm font-semibold">商品預覽</h3>
          <div class="max-h-80 space-y-2 overflow-y-auto">
            <div
              v-for="product in previewData.products"
              :key="product.external_id"
              class="border-base-200 hover:bg-base-200/40 flex items-center gap-3 rounded-xl border p-3 transition-colors"
            >
              <div
                class="bg-base-200 h-11 w-11 shrink-0 overflow-hidden rounded-lg"
              >
                <img
                  v-if="product.main_image"
                  :src="product.main_image"
                  :alt="product.name"
                  loading="lazy"
                  class="h-full w-full object-cover"
                />
                <div
                  v-else
                  class="flex h-full w-full items-center justify-center"
                >
                  <Icon
                    name="heroicons:photo"
                    class="text-base-content/25 h-4 w-4"
                  />
                </div>
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium">{{ product.name }}</p>
                <div class="text-base-content/80 mt-0.5 flex gap-2 text-sm">
                  <span>{{ product.specs.length }} 種規格</span>
                  <span v-if="product.specs.length > 0">
                    · NT$&nbsp;{{ priceRange(product.specs) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 操作按鈕 -->
        <div class="flex gap-3">
          <button
            class="btn btn-ghost flex-1 cursor-pointer rounded-xl"
            :disabled="loading"
            @click="resetToInput"
          >
            重新輸入
          </button>
          <button
            class="btn btn-primary flex-1 cursor-pointer rounded-xl"
            :disabled="loading"
            @click="handleConfirmImport"
          >
            <span v-if="loading" class="loading loading-spinner loading-sm" />
            {{ loading ? "匯入中…" : "確認匯入" }}
          </button>
        </div>

        <p class="text-base-content/80 text-center text-sm">
          預覽資料將在 10 分鐘後過期，請盡快確認匯入
        </p>
      </div>

      <!-- ══════════════ PHASE: success ══════════════ -->
      <div
        v-if="phase === PAGE_PHASE.SUCCESS && importResult"
        class="bg-base-100 border-base-300/70 mx-auto max-w-2xl rounded-2xl border p-8"
      >
        <div class="flex flex-col items-center gap-4 text-center">
          <div
            class="bg-success/10 inline-flex h-14 w-14 items-center justify-center rounded-2xl"
          >
            <Icon name="heroicons:check-circle" class="text-success h-7 w-7" />
          </div>
          <div>
            <h2 class="text-xl font-semibold">匯入成功！</h2>
            <p class="text-base-content/90 mt-2 text-base leading-relaxed">
              <strong>{{ importResult.shop_name }}</strong> 已建立，<br />
              共匯入 <strong>{{ importResult.product_count }}</strong> 件商品
            </p>
          </div>
          <div class="mt-2 flex gap-3">
            <button
              class="btn btn-ghost btn-sm cursor-pointer rounded-xl"
              @click="resetToInput"
            >
              繼續匯入
            </button>
            <NuxtLink
              :to="`/shop/${importResult.shop_id}`"
              class="btn btn-primary btn-sm cursor-pointer rounded-xl"
              >前往商城</NuxtLink
            >
          </div>
        </div>
      </div>

      <!-- ══════════════ FAQ ══════════════ -->
      <section class="mt-8">
        <div class="mb-5 flex items-center gap-3">
          <h2 class="text-xl font-semibold">常見問題</h2>
        </div>
        <div class="flex flex-col gap-2">
          <div
            v-for="item in faqItems"
            :key="item.q"
            class="collapse-arrow bg-base-100 border-base-300/70 collapse rounded-xl border"
          >
            <input type="checkbox" :aria-label="item.q" />
            <div class="collapse-title py-4 text-sm font-medium sm:text-base">
              {{ item.q }}
            </div>
            <div class="collapse-content">
              <p
                class="text-base-content/80 pb-2 text-sm leading-relaxed sm:text-base"
              >
                {{ item.a }}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
