<script setup lang="ts">
defineProps<{ product: ProductCardData; isEager?: boolean }>();
</script>

<template>
  <NuxtLink
    :to="`/product/${product.id}`"
    class="group flex cursor-pointer flex-col"
  >
    <!-- 商品圖片 -->
    <div
      class="bg-base-200 relative aspect-square shrink-0 overflow-hidden rounded-xl"
    >
      <span
        v-if="product.on_sale"
        class="badge badge-error absolute top-2 left-2 z-1 rounded-full font-medium"
        >特價</span
      >
      <FallbackImage
        :sources="[product.main_image]"
        :alt="product.name"
        :is-eager="isEager"
        class="transition-transform duration-300 group-hover:scale-105"
      />
    </div>

    <div class="flex flex-1 flex-col gap-1 pt-2.5">
      <!-- 商品名稱 -->
      <p
        class="text-base-content group-hover:text-primary line-clamp-2 text-sm leading-snug"
      >
        {{ product.name }}
      </p>

      <!-- 價格 -->
      <!-- 只有特價用紅色，才看得出差別 -->
      <p
        class="text-lg font-bold tabular-nums"
        :class="product.on_sale ? 'text-error' : 'text-base-content'"
      >
        <small class="text-xs font-medium">NT$</small>
        {{ formatPrice(product.min_price) }}
        <small
          v-if="product.max_price > product.min_price"
          class="text-xs font-medium"
          >起</small
        >
      </p>

      <!-- 商城名稱 -->
      <NuxtLink :to="`/shop/${product.shop_id}`" custom v-slot="{ navigate }">
        <span
          class="text-base-content/80 hover:text-primary cursor-pointer truncate text-xs"
          @click.stop.prevent="navigate"
        >
          {{ product.shop_name }}
        </span>
      </NuxtLink>
    </div>
  </NuxtLink>
</template>
