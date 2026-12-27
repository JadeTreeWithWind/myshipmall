<script setup lang="ts">
const { theme, setTheme } = useTheme();
// 頁首和設定頁可能同時存在，radio 的 name 不能重複
const groupName = useId();
</script>

<template>
  <fieldset class="flex gap-1">
    <legend class="sr-only">選擇主題</legend>
    <label
      v-for="t in THEMES"
      :key="t.value"
      class="text-base-content hover:bg-base-300/60 has-checked:bg-base-300 has-focus-visible:outline-primary flex flex-1 cursor-pointer flex-col items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap has-focus-visible:outline-2"
    >
      <input
        type="radio"
        class="sr-only"
        :name="groupName"
        :value="t.value"
        :checked="theme.value === t.value"
        @change="setTheme(t.value)"
      />
      <span
        class="border-base-100 ring-base-content/30 flex h-8 w-8 items-center justify-center rounded-full border-2 text-white ring-1"
        :style="{ backgroundColor: t.color }"
      >
        <Icon v-if="theme.value === t.value" name="heroicons:check" />
      </span>
      {{ t.label }}
    </label>
  </fieldset>
</template>
