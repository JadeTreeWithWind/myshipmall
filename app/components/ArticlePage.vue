<script setup lang="ts">
/** 文章頁的外框：標題、日期、搜尋引擎用的資料、其他文章；內文放在 slot */
const props = defineProps<{ slug: ArticleSlug }>();

const { siteUrl } = useRuntimeConfig().public;
const article = ARTICLES.find((a) => a.slug === props.slug)!;
const others = ARTICLES.filter((a) => a.slug !== props.slug);
const url = `${siteUrl}/articles/${article.slug}`;
const publisher = { "@type": "Organization", name: "賣貨商城", url: siteUrl };

useHead({
  title: article.title,
  link: [{ rel: "canonical", href: url }],
  meta: [
    { name: "description", content: article.desc },
    { property: "og:title", content: article.title },
    { property: "og:description", content: article.desc },
    { property: "og:image", content: `${siteUrl}/og-image.png?v=2` },
    { property: "og:type", content: "article" },
    { property: "og:url", content: url },
    { name: "twitter:card", content: "summary" },
  ],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Article",
            headline: article.title,
            description: article.desc,
            image: `${siteUrl}/og-image.png?v=2`,
            datePublished: article.published,
            dateModified: article.updated,
            inLanguage: "zh-Hant",
            mainEntityOfPage: url,
            author: publisher,
            publisher,
          },
          breadcrumbLd([
            ["首頁", siteUrl],
            ["教學文章", `${siteUrl}/articles`],
            [article.title, url],
          ]),
        ],
      }),
    },
  ],
});
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
    <nav aria-label="目前位置" class="text-base-content/80 mb-6 text-sm">
      <NuxtLink to="/" class="hover:text-primary">首頁</NuxtLink>
      ／
      <NuxtLink to="/articles" class="hover:text-primary">教學文章</NuxtLink>
    </nav>

    <article>
      <h1 class="text-2xl leading-snug font-semibold sm:text-3xl">
        {{ article.title }}
      </h1>
      <p class="text-base-content/80 mt-3 mb-8 text-sm">
        更新於
        <time :datetime="article.updated">{{
          formatDate(article.updated)
        }}</time>
      </p>
      <div class="prose article leading-relaxed">
        <slot />
      </div>
    </article>

    <section class="border-base-300/70 mt-12 border-t pt-8">
      <h2 class="mb-4 text-xl font-semibold">其他文章</h2>
      <ul class="space-y-3">
        <li v-for="a in others" :key="a.slug">
          <NuxtLink
            :to="`/articles/${a.slug}`"
            class="text-primary underline underline-offset-4"
            >{{ a.title }}</NuxtLink
          >
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
@reference "@/assets/main.css";

.article :deep(:is(p, ul, ol, table)) {
  margin-block: 1em;
}
.article :deep(li) {
  margin-block: 0.4em;
}
.article :deep(h2) {
  @apply mt-10 mb-3 text-xl font-semibold sm:text-2xl;
}
.article :deep(h3) {
  @apply mt-6 mb-2 text-base font-semibold sm:text-lg;
}
.article :deep(a) {
  @apply underline underline-offset-4;
}
/* 教學截圖是手機畫面，電腦上不用放到整欄寬 */
.article :deep(figure) {
  @apply mx-auto my-6 max-w-xs;
}
.article :deep(figure img) {
  @apply border-base-300 h-auto w-full rounded-2xl border;
}
.article :deep(figcaption) {
  @apply text-base-content/80 mt-2 text-center text-sm;
}
/* 網址很長，手機上要能換行 */
.article :deep(code) {
  overflow-wrap: anywhere;
}
/* 內建的標題列灰字太淡，對比不足 */
.article :deep(thead) {
  @apply text-base-content/80;
}
/* 手機上第一欄會被擠成直排 */
.article :deep(th[scope="row"]) {
  min-width: 7.5em;
}
/* 開頭先給答案的重點框 */
.article :deep(.answer) {
  @apply bg-promo rounded-2xl px-5 py-2;
}
</style>
