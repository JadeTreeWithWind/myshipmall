<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router";

const DEBOUNCE_MS = 200;
const EMPTY: SearchSuggestions = { keywords: [], products: [], shops: [] };

const route = useRoute();
const router = useRouter();
const { recentSearches, loadRecent, addRecent, clearRecent } =
  useRecentSearches();

const keyword = ref("");
const suggestions = shallowRef<SearchSuggestions>(EMPTY);
/** 目前的建議是用哪個字查的；和輸入框分開，標題才不會比內容先變 */
const loadedKeyword = ref("");
const isFocused = ref(false);
/** 用方向鍵選到第幾個，-1 = 沒選 */
const activeIndex = ref(-1);
const formRef = useTemplateRef<HTMLFormElement>("form");
const inputRef = useTemplateRef<HTMLInputElement>("input");
const listId = useId();
let debounceTimer: ReturnType<typeof setTimeout> | undefined;
let version = 0; // 較慢回來的舊結果要丟掉

const toKeywordOption = (q: string) => ({
  name: q,
  to: { path: "/search", query: { q } },
  image: null,
});

/** 建議分成幾組，每個選項帶著全部選項中的順序，方向鍵才能一路往下 */
const groups = computed(() => {
  const { keywords, products, shops } = suggestions.value;
  const hasInput = !!loadedKeyword.value;
  let index = 0;
  return [
    {
      label: "最近搜尋",
      isChip: true,
      options: hasInput ? [] : recentSearches.value.map(toKeywordOption),
    },
    {
      label: hasInput ? "關鍵字" : "熱門關鍵字",
      isChip: true,
      options: keywords.map(toKeywordOption),
    },
    {
      label: "商品",
      isChip: false,
      options: products.map((p) => ({
        name: p.name,
        to: `/product/${p.id}`,
        image: p.main_image,
      })),
    },
    {
      label: "賣場",
      isChip: false,
      options: shops.map((s) => ({
        name: s.name,
        to: `/shop/${s.id}`,
        image: s.image_url,
      })),
    },
  ]
    .filter((group) => group.options.length)
    .map((group) => ({
      ...group,
      options: group.options.map((option) => ({ ...option, index: index++ })),
    }));
});
const options = computed(() => groups.value.flatMap((g) => g.options));
const isOpen = computed(() => isFocused.value && options.value.length > 0);

async function loadSuggestions() {
  const current = ++version;
  const q = keyword.value.trim().slice(0, 50);
  // 建議只是輔助，載入失敗就不顯示，照樣可以搜尋
  const result = await $fetch<SearchSuggestions>("/api/search/suggestions", {
    query: { q: q || undefined },
  }).catch(() => EMPTY);
  if (current !== version) return;
  suggestions.value = result;
  loadedKeyword.value = q;
  activeIndex.value = -1;
}

function handleFocus() {
  isFocused.value = true;
  loadRecent();
  loadSuggestions();
}

function handleInput() {
  isFocused.value = true; // 按 Esc 關掉後繼續打字要再出現
  activeIndex.value = -1;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(loadSuggestions, DEBOUNCE_MS);
}

function close() {
  clearTimeout(debounceTimer);
  version++;
  isFocused.value = false;
  activeIndex.value = -1;
}

/** 焦點移到選單裡的「清除」按鈕時不能關 */
function handleFocusOut(event: FocusEvent) {
  if (!formRef.value?.contains(event.relatedTarget as Node | null)) close();
}

function goTo({ to }: { to: RouteLocationRaw }) {
  if (typeof to === "object" && "query" in to) addRecent(String(to.query?.q));
  close();
  inputRef.value?.blur(); // 收起手機鍵盤
  router.push(to);
}

function handleSubmit() {
  const active = options.value[activeIndex.value];
  if (isOpen.value && active) return goTo(active);
  const q = keyword.value.trim();
  if (q) goTo(toKeywordOption(q));
}

function handleClear() {
  clearRecent();
  activeIndex.value = -1;
  inputRef.value?.focus();
}

function handleArrow(event: KeyboardEvent, step: 1 | -1) {
  // 注音選字時方向鍵是給輸入法用的
  if (event.isComposing || !isOpen.value) return;
  event.preventDefault();
  // 多一格 -1 代表回到輸入框
  const count = options.value.length + 1;
  activeIndex.value = ((activeIndex.value + 1 + step + count) % count) - 1;
  nextTick(() =>
    document
      .getElementById(`${listId}-${activeIndex.value}`)
      ?.scrollIntoView({ block: "nearest" }),
  );
}

watch(
  () => route.query.q,
  (q) => (keyword.value = String(q ?? "")),
  { immediate: true },
);

onUnmounted(() => clearTimeout(debounceTimer));
</script>

<template>
  <form
    ref="form"
    class="relative w-full"
    role="search"
    @submit.prevent="handleSubmit"
    @focusout="handleFocusOut"
  >
    <Icon
      name="heroicons:magnifying-glass"
      class="text-base-content/70 pointer-events-none absolute top-1/2 left-4 z-1 h-5 w-5 -translate-y-1/2"
    />
    <!-- 觸控裝置聚焦時字級要有 16px，否則 iPhone 會放大整個畫面 -->
    <input
      ref="input"
      v-model="keyword"
      type="search"
      role="combobox"
      autocomplete="off"
      aria-label="搜尋商品名稱、商城"
      aria-autocomplete="list"
      :aria-expanded="isOpen"
      :aria-controls="listId"
      :aria-activedescendant="
        activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
      "
      placeholder="搜尋商品或賣場"
      class="input bg-page text-base-content h-10 w-full rounded-full border-transparent pr-4 pl-11 text-sm transition-colors sm:h-11 pointer-coarse:focus:text-base"
      @focus="handleFocus"
      @input="handleInput"
      @keydown.down="handleArrow($event, 1)"
      @keydown.up="handleArrow($event, -1)"
      @keydown.esc="close"
    />

    <!-- 手機鋪滿整個寬度：外層 nav 有 translate，fixed 會以 nav 為基準。
         mousedown.prevent 讓輸入框保持焦點，選單才不會在點到之前就關掉 -->
    <div
      v-show="isOpen"
      :id="listId"
      role="listbox"
      aria-label="搜尋建議"
      class="bg-base-100 text-base-content border-base-300 fixed inset-x-2 top-full mt-1 max-h-[55dvh] overflow-y-auto overscroll-contain rounded-2xl border p-3 shadow-lg sm:absolute sm:inset-x-0 sm:mt-2 sm:max-h-[70dvh] sm:p-4"
      @mousedown.prevent
    >
      <div
        v-for="group in groups"
        :key="group.label"
        role="group"
        :aria-label="group.label"
        class="not-first:mt-4"
      >
        <div
          class="text-base-content/80 mb-2 flex items-center justify-between px-1 text-xs font-medium"
        >
          <span aria-hidden="true">{{ group.label }}</span>
          <button
            v-if="group.label === '最近搜尋'"
            type="button"
            class="hover:text-primary cursor-pointer px-2 py-1 underline underline-offset-4"
            aria-label="清除最近搜尋"
            @click="handleClear"
          >
            清除
          </button>
        </div>
        <div :class="group.isChip ? 'flex flex-wrap gap-2' : 'flex flex-col'">
          <div
            v-for="option in group.options"
            :id="`${listId}-${option.index}`"
            :key="option.index"
            role="option"
            :aria-selected="option.index === activeIndex"
            class="hover:bg-base-300 aria-selected:bg-base-300 cursor-pointer text-sm"
            :class="
              group.isChip
                ? 'bg-base-200 rounded-full px-3.5 py-2'
                : 'flex items-center gap-3 rounded-xl p-2'
            "
            @click="goTo(option)"
          >
            <span
              v-if="!group.isChip"
              class="h-10 w-10 shrink-0 overflow-hidden rounded-lg"
            >
              <FallbackImage :sources="[option.image]" alt="">
                <Icon name="heroicons:photo" class="text-xl" />
              </FallbackImage>
            </span>
            <span class="truncate">{{ option.name }}</span>
          </div>
        </div>
      </div>
    </div>
  </form>
</template>
