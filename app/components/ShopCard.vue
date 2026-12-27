<script setup lang="ts">
defineProps<{ shop: ShopCardData }>();
</script>

<template>
  <NuxtLink
    :to="`/shop/${shop.id}`"
    class="group bg-base-200 text-base-content flex flex-col gap-3 rounded-2xl p-3 sm:p-4"
  >
    <div class="flex items-center gap-3">
      <div class="bg-base-100 h-11 w-11 shrink-0 overflow-hidden rounded-full">
        <FallbackImage :sources="[shop.image_url]" alt="">
          <Icon name="heroicons:building-storefront" class="text-xl" />
        </FallbackImage>
      </div>
      <div class="min-w-0">
        <p class="group-hover:text-primary truncate font-bold">
          {{ shop.name }}
        </p>
        <p class="text-base-content/80 text-sm">
          {{ shop.product_count.toLocaleString("zh-TW") }} 件商品
        </p>
      </div>
    </div>
    <div class="grid grid-cols-3 gap-2">
      <div
        v-for="i in SHOP_CARD_IMAGES"
        :key="i"
        class="aspect-square overflow-hidden rounded-xl"
      >
        <FallbackImage
          :sources="[shop.images[i - 1], shop.images[i - 1 + SHOP_CARD_IMAGES]]"
          alt=""
        />
      </div>
    </div>
  </NuxtLink>
</template>
