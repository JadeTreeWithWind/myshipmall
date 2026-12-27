<script setup lang="ts">
const props = defineProps<{ productId: string }>();
const emit = defineEmits<{ submitted: [] }>();

const { user, signIn, getToken } = useAuth();
const supabase = useSupabase();

// ── 表單狀態 ──────────────────────────────────────────────────
const rating = ref(0);
const hoverRating = ref(0);
const content = ref("");
const submitting = ref(false);
const errorMsg = ref("");

// ── 判斷使用者是否已評論過 ────────────────────────────────────
const existingReview = ref<{
  id: string;
  rating: number;
  content: string;
} | null>(null);
const isEditing = ref(false);
const loadingExisting = ref(false);
const loadFailed = ref(false);

async function fetchExistingReview() {
  if (!user.value) return;
  const userId = user.value.id;
  loadingExisting.value = true;
  loadFailed.value = false;
  const { data, error } = await supabase
    .from("reviews")
    .select("id, rating, content")
    .eq("product_id", props.productId)
    .eq("user_id", userId)
    .maybeSingle();
  if (user.value?.id !== userId) return; // 等待期間換了帳號
  existingReview.value = data;
  loadFailed.value = !!error; // 不知道有沒有評論過，不能直接顯示新增表單
  loadingExisting.value = false;
}

watch(
  () => user.value?.id,
  (id) => {
    // 換帳號時，上一個人的評論和編輯內容都不能留
    existingReview.value = null;
    cancelEdit();
    if (id) fetchExistingReview();
  },
  { immediate: true },
);

function startEdit() {
  if (!existingReview.value) return;
  rating.value = existingReview.value.rating;
  content.value = existingReview.value.content;
  isEditing.value = true;
  errorMsg.value = "";
}

function cancelEdit() {
  isEditing.value = false;
  rating.value = 0;
  content.value = "";
  errorMsg.value = "";
}

// ── 送出 ──────────────────────────────────────────────────────
async function submit() {
  errorMsg.value = "";
  if (!rating.value) {
    errorMsg.value = "請選擇評分";
    return;
  }
  if (!content.value.trim()) {
    errorMsg.value = "請輸入評論內容";
    return;
  }

  submitting.value = true;
  try {
    const token = await getToken();
    if (!token) throw new Error("請先登入");

    const method = isEditing.value ? "PUT" : "POST";
    await $fetch("/api/reviews", {
      method,
      headers: { Authorization: `Bearer ${token}` },
      body: {
        product_id: props.productId,
        rating: rating.value,
        content: content.value.trim(),
      },
    });

    // 重新取得已評論資料
    await fetchExistingReview();
    isEditing.value = false;
    rating.value = 0;
    content.value = "";
    emit("submitted");
  } catch (err: any) {
    errorMsg.value =
      err?.data?.message ?? err?.message ?? "送出失敗，請稍後再試";
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <!-- 未登入提示 -->
    <div
      v-if="!user"
      class="bg-base-200 flex items-center justify-between rounded-xl px-5 py-4"
    >
      <p class="text-sm">登入後即可留下評論</p>
      <button class="btn btn-primary btn-sm" @click="signIn">
        <Icon name="heroicons:user-circle" class="h-4 w-4" />
        Google 登入
      </button>
    </div>

    <!-- 查不到是否評論過 -->
    <div
      v-else-if="loadFailed"
      class="bg-base-200 flex items-center justify-between rounded-xl px-5 py-4"
      role="alert"
    >
      <p class="text-sm">您的評論載入失敗</p>
      <button class="btn btn-sm" @click="fetchExistingReview">重試</button>
    </div>

    <!-- 已評論、非編輯模式 -->
    <div
      v-else-if="existingReview && !isEditing"
      class="bg-base-200 rounded-xl p-4"
    >
      <div class="mb-2 flex items-center justify-between">
        <span class="text-sm font-medium">您的評論</span>
        <button class="btn btn-ghost btn-xs" @click="startEdit">
          <Icon name="heroicons:pencil" class="h-3 w-3" />
          編輯
        </button>
      </div>
      <div class="mb-1 flex gap-0.5">
        <Icon
          v-for="i in 5"
          :key="i"
          name="material-symbols:star-rounded"
          :class="
            i <= existingReview.rating
              ? 'text-yellow-500'
              : 'text-base-content/20'
          "
        />
      </div>
      <p class="text-sm wrap-anywhere whitespace-pre-wrap">
        {{ existingReview.content }}
      </p>
    </div>

    <!-- 載入中（查詢既有評論） -->
    <div
      v-else-if="loadingExisting && !existingReview"
      class="flex justify-center py-4"
    >
      <span class="loading loading-spinner loading-sm" />
    </div>

    <!-- 評論表單（新增或編輯） -->
    <div v-else class="space-y-3">
      <h3 class="text-sm font-medium">
        {{ isEditing ? "編輯評論" : "寫下您的評論" }}
      </h3>

      <!-- 星評選擇 -->
      <div class="flex gap-1" role="group" aria-label="評分（1 到 5 顆星）">
        <button
          v-for="i in 5"
          :key="i"
          type="button"
          :aria-label="`${i} 顆星`"
          :aria-pressed="rating === i"
          class="focus-visible:ring-primary cursor-pointer rounded text-3xl transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none"
          :class="
            i <= (hoverRating || rating)
              ? 'text-warning'
              : 'text-base-content/20'
          "
          @mouseenter="hoverRating = i"
          @mouseleave="hoverRating = 0"
          @click="rating = i"
        >
          <Icon name="material-symbols:star-rounded" aria-hidden="true" />
        </button>
      </div>

      <!-- 文字框 -->
      <textarea
        v-model="content"
        rows="3"
        placeholder="分享您的購買心得（請勿留下私下交易資訊）..."
        aria-label="評論內容"
        class="textarea textarea-bordered w-full resize-none"
        maxlength="500"
      />

      <!-- 錯誤訊息 OR 字數計數（互斥） -->
      <div class="flex items-center justify-between">
        <p v-if="errorMsg" class="text-error text-xs">{{ errorMsg }}</p>
        <span v-else class="text-base-content/80 text-xs">
          {{ content.length }} / 500
        </span>
      </div>

      <!-- 操作按鈕 -->
      <div class="flex gap-2">
        <button
          v-if="isEditing"
          class="btn btn-ghost btn-sm"
          :disabled="submitting"
          @click="cancelEdit"
        >
          取消
        </button>
        <button
          class="btn btn-primary btn-sm sm:btn-md flex-1"
          :disabled="submitting"
          @click="submit"
        >
          <span v-if="submitting" class="loading loading-spinner loading-xs" />
          {{ isEditing ? "儲存修改" : "送出評論" }}
        </button>
      </div>
    </div>
  </div>
</template>
