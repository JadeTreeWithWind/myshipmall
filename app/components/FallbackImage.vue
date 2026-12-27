<script setup lang="ts">
// 賣家在賣貨便換圖後舊圖會 404：依序試下一張，全部失敗就顯示 slot
const props = defineProps<{
  sources: readonly (string | null | undefined)[];
  alt: string;
  isEager?: boolean;
}>();

const imageRef = useTemplateRef<HTMLImageElement>("image");
const failedCount = ref(0);

const source = computed(
  () => props.sources.filter(Boolean)[failedCount.value] ?? null,
);

function handleError() {
  failedCount.value++;
}

watch(
  () => props.sources.join(),
  () => (failedCount.value = 0),
);

// 圖可能在 Vue 接手前就載入失敗，那時收不到 error 事件
onMounted(() => {
  const image = imageRef.value;
  if (image?.complete && !image.naturalWidth) handleError();
});
</script>

<template>
  <img
    v-if="source"
    ref="image"
    :key="source"
    :src="source"
    :alt="alt"
    width="400"
    height="400"
    :loading="isEager ? 'eager' : 'lazy'"
    :fetchpriority="isEager ? 'high' : 'auto'"
    class="h-full w-full object-cover"
    @error="handleError"
  />
  <div
    v-else
    data-image-missing
    class="bg-base-200 text-base-content/30 flex h-full w-full items-center justify-center"
  >
    <slot><Icon name="heroicons:photo" class="text-4xl" /></slot>
  </div>
</template>
