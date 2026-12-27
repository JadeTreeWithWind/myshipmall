<script setup lang="ts">
defineProps<{ label: string }>();
const emit = defineEmits<{ shuffle: [] }>();

const COOLDOWN_MS = 2000;
const isCoolingDown = ref(false);

function handleClick() {
  if (isCoolingDown.value) return;
  isCoolingDown.value = true;
  emit("shuffle");
  setTimeout(() => (isCoolingDown.value = false), COOLDOWN_MS);
}
</script>

<template>
  <button
    type="button"
    class="btn btn-ghost btn-sm"
    :aria-label="label"
    :disabled="isCoolingDown"
    @click="handleClick"
  >
    換一批
    <Icon
      name="heroicons:arrow-path"
      :class="{ 'motion-safe:animate-spin': isCoolingDown }"
    />
  </button>
</template>
