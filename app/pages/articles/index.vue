<script setup lang="ts">
const { siteUrl } = useRuntimeConfig().public;

const DESC =
  "賣貨便的教學與整理：匯入賣場與購買的圖解教學、怎麼搜尋賣場和商品、增加賣場曝光、分辨詐騙、比較開店平台，以及賣貨便商品的分類與價格統計。";

useHead({
  title: "賣貨便教學文章",
  link: [{ rel: "canonical", href: `${siteUrl}/articles` }],
  meta: [
    { name: "description", content: DESC },
    { property: "og:title", content: "賣貨便教學文章 | 賣貨商城" },
    { property: "og:description", content: DESC },
    { property: "og:image", content: `${siteUrl}/og-image.png?v=2` },
    { property: "og:type", content: "website" },
    { property: "og:url", content: `${siteUrl}/articles` },
    { name: "twitter:card", content: "summary" },
  ],
});
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
    <h1 class="text-2xl font-semibold sm:text-3xl">賣貨便教學文章</h1>
    <p class="text-base-content/80 mt-3 mb-8 leading-relaxed">{{ DESC }}</p>

    <ul class="space-y-4">
      <li v-for="a in ARTICLES" :key="a.slug">
        <NuxtLink
          :to="`/articles/${a.slug}`"
          class="bg-base-100 border-base-300/70 hover:border-primary/60 block rounded-2xl border p-5"
        >
          <h2 class="text-lg font-semibold">{{ a.title }}</h2>
          <p class="text-base-content/80 mt-2 text-sm leading-relaxed">
            {{ a.desc }}
          </p>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>
