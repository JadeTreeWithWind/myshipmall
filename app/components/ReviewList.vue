<script setup lang="ts">
interface Review {
  id: string;
  rating: number;
  content: string;
  created_at: string;
  user_name: string | null;
  user_avatar: string | null;
}

const props = defineProps<{
  productId: string;
  /** 沒有評論時不必去查，大部分商品都沒有 */
  hasReviews: boolean;
}>();

const {
  items: reviews,
  loading,
  error,
  hasMore,
  loadMore,
  refresh: refreshList,
} = usePagedList<Review>(
  `reviews-${props.productId}`,
  (offset) =>
    $fetch<Review[]>(`/api/reviews/${props.productId}`, { query: { offset } }),
  { initial: props.hasReviews ? null : { items: [], hasMore: false } },
);
const { sentinel } = useInfiniteScroll(loadMore);

const { data: summary, refresh: refreshSummary } = useAsyncData(
  `reviews-summary-${props.productId}`,
  () =>
    $fetch<{ count: number; average: number }>(
      `/api/reviews/${props.productId}/summary`,
    ),
  { immediate: props.hasReviews },
);

async function refresh() {
  await Promise.all([refreshList(), refreshSummary()]);
}

// 供父元件呼叫，新增/編輯評論後重新載入
defineExpose({ refresh });
</script>

<template>
  <div>
    <!-- 標題列 + 平均評分 -->
    <div class="mb-3 flex items-center gap-3">
      <h2 class="text-lg font-bold">買家評論</h2>
      <template v-if="summary?.count">
        <div class="flex items-center gap-1">
          <Icon
            name="material-symbols:star-rounded"
            class="text-lg text-yellow-500"
          />
          <span class="font-bold">{{ summary.average.toFixed(1) }}</span>
        </div>
        <span class="text-base-content/80 text-sm"
          >（{{ summary.count }} 則）</span
        >
      </template>
    </div>

    <!-- 防詐警語 -->
    <div class="alert mb-4 py-2 text-sm" role="alert">
      <Icon
        name="material-symbols:warning-outline-rounded"
        class="h-4 w-4 shrink-0"
        aria-hidden="true"
      />
      <span>提醒：切勿在非官方管道與陌生人私下交易或轉帳，謹防詐騙。</span>
    </div>

    <!-- 初始載入中 -->
    <div v-if="loading && !reviews.length" class="flex justify-center py-8">
      <span class="loading loading-spinner loading-md" />
    </div>

    <p v-else-if="error" class="py-8 text-center text-sm">
      評論載入失敗，請稍後再試
    </p>

    <!-- 空狀態 -->
    <div
      v-else-if="!reviews.length"
      class="bg-base-200 rounded-xl py-10 text-center text-sm opacity-80"
    >
      尚無評論，成為第一個留下評論的人吧！
    </div>

    <!-- 評論列表 -->
    <div v-else class="flex flex-col gap-4">
      <div
        v-for="review in reviews"
        :key="review.id"
        class="bg-base-100 border-base-200 rounded-xl border p-4"
      >
        <!-- 使用者資訊列 -->
        <div class="mb-2 flex items-center gap-2">
          <div class="avatar" aria-hidden="true">
            <div class="w-8 rounded-full">
              <img
                v-if="review.user_avatar"
                :src="review.user_avatar"
                :alt="review.user_name ?? '使用者'"
              />
              <div
                v-else
                class="bg-primary text-primary-content flex h-full w-full items-center justify-center text-xs font-bold"
              >
                {{ (review.user_name || "?").charAt(0).toUpperCase() }}
              </div>
            </div>
          </div>
          <span class="text-sm font-medium">{{
            review.user_name ?? "匿名使用者"
          }}</span>
          <span class="text-base-content/80 ml-auto text-xs">{{
            formatDate(review.created_at)
          }}</span>
        </div>

        <!-- 評分 -->
        <div
          class="mb-1 flex gap-0.5"
          :aria-label="`評分 ${review.rating} 顆星（滿分 5 顆）`"
          role="img"
        >
          <Icon
            v-for="i in 5"
            :key="i"
            name="material-symbols:star-rounded"
            aria-hidden="true"
            :class="
              i <= review.rating ? 'text-yellow-500' : 'text-base-content/20'
            "
          />
        </div>

        <!-- 內容 -->
        <p class="text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {{ review.content }}
        </p>
      </div>
    </div>

    <!-- Infinite scroll 哨兵 -->
    <div v-if="hasMore" ref="sentinel" class="flex justify-center py-4">
      <!-- 失敗後不會自動重試，要有按鈕可以按 -->
      <button
        class="btn btn-ghost btn-sm"
        :disabled="loading"
        @click="loadMore"
      >
        <span v-if="loading" class="loading loading-spinner loading-sm" />
        載入更多評論
      </button>
    </div>
  </div>
</template>
