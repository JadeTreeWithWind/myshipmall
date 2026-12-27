<template>
  <div class="flex flex-col">
    <div class="skeleton bg-base-200 aspect-square w-full rounded-xl" />
    <!-- 和 ProductCard 名稱兩行時一樣高，載入完才不會跳 -->
    <div class="flex h-[7.1rem] flex-col gap-2 pt-2.5">
      <div class="skeleton h-4 w-full rounded-lg" />
      <div class="skeleton h-4 w-2/3 rounded-lg" />
      <div class="skeleton mt-1 h-3 w-1/2 rounded-lg" />
    </div>
  </div>
</template>
