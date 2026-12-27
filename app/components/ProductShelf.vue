<script setup lang="ts">
const props = defineProps<{
  title: string;
  products?: ProductCardData[] | null;
  isPending?: boolean;
  /** 「看全部」的連結；要放別的按鈕就用 action slot */
  to?: string;
  /** 首屏的貨架，圖片優先載入 */
  isEager?: boolean;
  /** 整塊鋪上促銷底色 */
  isPromo?: boolean;
}>();

const listRef = useTemplateRef<HTMLElement>("list");
const hasMoreLeft = ref(false);
const hasMoreRight = ref(false);
let scrollRafId: number | null = null;

const arrows = computed(
  () =>
    [
      {
        direction: -1,
        label: "往前",
        icon: "heroicons:chevron-left",
        position: "-left-4",
        isEnabled: hasMoreLeft.value,
      },
      {
        direction: 1,
        label: "往後",
        icon: "heroicons:chevron-right",
        position: "-right-4",
        isEnabled: hasMoreRight.value,
      },
    ] as const,
);

function updateArrows() {
  const list = listRef.value;
  if (!list) return;
  hasMoreLeft.value = list.scrollLeft > 4;
  hasMoreRight.value =
    list.scrollLeft + list.clientWidth < list.scrollWidth - 4;
}

// 用 rAF 節流，避免高頻 scroll、resize 事件重複量測版面
function handleScroll() {
  if (scrollRafId !== null) return;
  scrollRafId = requestAnimationFrame(() => {
    scrollRafId = null;
    updateArrows();
  });
}

/** 往左或往右翻一整頁。不用 scroll-snap：破圖商品移到最後時，瀏覽器會跟著捲過去 */
function handlePageClick(direction: 1 | -1) {
  const list = listRef.value;
  if (!list) return;
  const gap = parseFloat(getComputedStyle(list).columnGap);
  list.scrollBy({
    left: direction * (list.clientWidth + gap),
    behavior: "smooth",
  });
}

// 換一批商品後從頭看起
watch(
  () => props.products,
  async () => {
    await nextTick();
    listRef.value?.scrollTo({ left: 0 });
    updateArrows();
  },
);

onMounted(() => {
  updateArrows();
  window.addEventListener("resize", handleScroll);
});
onUnmounted(() => {
  window.removeEventListener("resize", handleScroll);
  if (scrollRafId !== null) cancelAnimationFrame(scrollRafId);
});
</script>

<template>
  <section
    v-if="isPending || products?.length"
    class="mx-auto max-w-7xl px-4 pb-10 sm:px-6 sm:pb-14"
  >
    <div :class="{ 'bg-promo rounded-2xl p-4 sm:p-6': isPromo }">
      <div class="mb-3 flex items-baseline gap-4 sm:mb-5">
        <h2 class="text-base-content text-xl font-bold sm:text-2xl">
          {{ title }}
        </h2>
        <slot name="action">
          <NuxtLink
            v-if="to"
            :to="to"
            class="text-primary text-sm font-medium underline underline-offset-4"
            :aria-label="`看全部${title}`"
          >
            看全部
          </NuxtLink>
        </slot>
      </div>

      <div class="relative">
        <ul
          ref="list"
          class="-mx-4 flex [scrollbar-width:none] gap-3 overflow-x-auto px-4 sm:mx-0 sm:gap-4 sm:px-0"
          @scroll.passive="handleScroll"
        >
          <template v-if="isPending">
            <li
              v-for="i in 5"
              :key="i"
              class="w-36 shrink-0 sm:w-44 lg:w-[calc((100%-4rem)/5)]"
            >
              <SkeletonCard />
            </li>
          </template>
          <!-- 圖片失效的商品排到最後，不佔貨架門面 -->
          <template v-else>
            <li
              v-for="(product, index) in products"
              :key="product.id"
              class="w-36 shrink-0 has-data-image-missing:order-last sm:w-44 lg:w-[calc((100%-4rem)/5)]"
            >
              <ProductCard
                :product="product"
                :is-eager="isEager && index < 5"
              />
            </li>
          </template>
        </ul>

        <!-- 手機用手指滑，不需要箭頭。
             到底時只變淡不消失，否則連點的下一下會點到底下的商品；
             daisyUI 會讓 aria-disabled 的按鈕被點穿，用 pointer-events-auto 蓋掉 -->
        <button
          v-for="arrow in arrows"
          v-show="hasMoreLeft || hasMoreRight"
          :key="arrow.label"
          type="button"
          class="btn btn-circle bg-base-100 pointer-events-auto absolute top-1/3 hidden border-0 shadow-md sm:flex"
          :class="[
            arrow.position,
            { 'text-base-content/30 cursor-default': !arrow.isEnabled },
          ]"
          :aria-disabled="!arrow.isEnabled"
          :aria-label="`${title}：${arrow.label}`"
          @click="handlePageClick(arrow.direction)"
        >
          <Icon :name="arrow.icon" class="h-5 w-5" />
        </button>
      </div>
    </div>
  </section>
</template>
