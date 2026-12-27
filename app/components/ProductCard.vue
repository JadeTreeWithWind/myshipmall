<script setup lang="ts">
defineProps<{ product: ProductCardData; isEager?: boolean }>();
</script>

<template>
  <NuxtLink
    :to="`/product/${product.id}`"
    class="group bg-base-200/50 border-base-300/70 hover:border-base-300 flex cursor-pointer flex-col overflow-hidden rounded-md border shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:rounded-xl sm:shadow-sm"
  >
    <!-- 商品圖片 -->
    <div class="bg-base-200 aspect-square shrink-0 overflow-hidden">
      <img
        v-if="product.main_image"
        :src="product.main_image"
        :alt="product.name"
        width="400"
        height="400"
        :loading="isEager ? 'eager' : 'lazy'"
        :fetchpriority="isEager ? 'high' : 'auto'"
        class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
      <div v-else class="flex h-full w-full items-center justify-center">
        <Icon name="heroicons:photo" class="text-base-content/20 h-10 w-10" />
      </div>
    </div>

    <div class="flex flex-1 flex-col gap-1.5 p-3">
      <!-- 商品名稱 -->
      <p
        class="text-base-content line-clamp-2 text-sm leading-snug font-medium sm:text-base"
      >
        {{ product.name }}
      </p>

      <!-- 價格 -->
      <p class="text-primary text-base font-semibold">
        <span v-if="product.on_sale" class="badge badge-error badge-sm mr-1"
          >特價</span
        >
        <template v-if="product.min_price === product.max_price">
          NT$&nbsp;{{ formatPrice(product.min_price) }}
        </template>
        <template v-else>
          NT$&nbsp;{{ formatPrice(product.min_price) }}–{{
            formatPrice(product.max_price)
          }}
        </template>
      </p>

      <!-- 商城名稱 & 熱門度 -->
      <div
        class="border-base-200 mt-auto flex items-center justify-between border-t pt-2"
      >
        <NuxtLink :to="`/shop/${product.shop_id}`" custom v-slot="{ navigate }">
          <span
            class="text-base-content hover:text-primary max-w-[70%] cursor-pointer truncate text-xs transition-colors sm:text-sm"
            @click.stop.prevent="navigate"
          >
            {{ product.shop_name }}
          </span>
        </NuxtLink>
        <span
          class="text-base-content/90 flex shrink-0 items-center gap-0.5 text-xs sm:text-sm"
        >
          <Icon name="heroicons:fire" class="h-3 w-3 text-orange-400/80" />
          {{ product.click_count }}
        </span>
      </div>
    </div>
  </NuxtLink>
</template>
