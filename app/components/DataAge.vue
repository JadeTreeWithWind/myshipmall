<script setup lang="ts">
const props = defineProps<{ updatedAt?: string | null }>();

const days = computed(() => daysSince(props.updatedAt));
</script>

<template>
  <div class="text-sm">
    <p class="text-base-content/90">
      資料更新於
      <time :datetime="updatedAt ?? undefined" :title="formatDate(updatedAt)">{{
        days ? `${days} 天前` : "今天"
      }}</time>
      | 資料來源：賣貨便
    </p>
    <p
      v-if="days > STALE_DAYS"
      class="border-warning bg-warning/10 text-base-content mt-2 rounded-lg border px-3 py-2"
    >
      資料超過
      {{ STALE_DAYS }} 天沒更新，價格、庫存可能已經不同，請以賣貨便頁面為準。
    </p>
  </div>
</template>
