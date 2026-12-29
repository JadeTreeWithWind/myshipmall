import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";

const supabaseStub = fileURLToPath(
  new URL("./app/stubs/supabase.ts", import.meta.url),
);

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@nuxt/a11y", "@nuxt/icon", "@vite-pwa/nuxt"],
  experimental: {
    viewTransition: true,
  },
  app: {
    head: {
      htmlAttrs: { lang: "zh-Hant" },
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "format-detection", content: "telephone=no" },
        { name: "theme-color", content: "#1d7580" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "default" },
        {
          name: "description",
          content:
            "賣貨便商城是專為 7-11 賣貨便打造的商品搜尋平台。搜尋賣貨便商品、瀏覽賣貨便賣場，找到小農、手作與特色商品。",
        },
        {
          name: "keywords",
          content:
            "賣貨便,賣貨便商品,賣貨便賣場,賣貨便搜尋,7-11賣貨便,賣貨便商城,myship,7-11商品",
        },
        { property: "og:site_name", content: "賣貨便商城" },
      ],
      link: [
        {
          rel: "icon",
          type: "image/png",
          href: "/favicon.png",
          sizes: "512x512",
        },
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "manifest", href: "/manifest.webmanifest" },
        {
          rel: "preconnect",
          href: "https://fonts.googleapis.com",
          crossorigin: "",
        },
        {
          rel: "preconnect",
          href: "https://fonts.gstatic.com",
          crossorigin: "",
        },
        {
          rel: "apple-touch-icon",
          href: "/apple-touch-icon-180x180.png",
          sizes: "180x180",
        },
      ],
      script: [
        // 🔹 JSON-LD 結構化資料：WebSite + SearchAction（有助 Google 理解網站用途）
        {
          type: "application/ld+json",
          innerHTML: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "賣貨便商城",
            alternateName: ["賣貨便商品搜尋", "7-11賣貨便商城"],
            description:
              "專為 7-11 賣貨便打造的商品搜尋與展示平台，搜尋賣貨便商品、瀏覽賣貨便賣場。",
            url: "https://myshipmall.org",
            potentialAction: {
              "@type": "SearchAction",
              target: {
                "@type": "EntryPoint",
                urlTemplate:
                  "https://myshipmall.org/search?q={search_term_string}",
              },
              "query-input": "required name=search_term_string",
            },
          }),
        },
        // 🔹 首次繪製前決定主題，避免閃爍；字型用 script 載入才不會擋住畫面
        {
          innerHTML: `(function() {
            const saved = localStorage.getItem('theme') || 'lofi';
            document.documentElement.setAttribute('data-theme', saved);
            const font = document.createElement('link');
            font.rel = 'stylesheet';
            font.crossOrigin = 'anonymous'; // 沒有它，Service Worker 不會存這份 CSS
            font.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@300;400;500;700&display=swap';
            document.head.appendChild(font);
          })()`,
        },
      ],
    },
  },
  css: ["@/assets/main.css"],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        "@supabase/realtime-js": supabaseStub,
        "@supabase/storage-js": supabaseStub,
      },
    },
  },
  pwa: {
    registerType: "autoUpdate",
    manifest: {
      name: "賣貨便商城",
      short_name: "賣貨便商城",
      description: "7-11 賣貨便商品搜尋與展示平台，快速找到賣貨便賣場商品。",
      lang: "zh-Hant",
      // Android 用這兩個顏色畫 App 最底下的手勢列，只能固定一色，網頁換主題改不到。
      // theme_color 不給，手勢列就跟著手機的深淺色；要明寫 undefined，否則套件會補預設的綠色。
      // 舊版 Chrome 改用 background_color，白色才接得上底部導覽列。上方狀態列由 theme-color meta 決定
      theme_color: undefined,
      background_color: "#ffffff",
      display: "standalone",
      orientation: "portrait",
      start_url: "/",
      icons: [
        { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png" },
        { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png" },
        {
          src: "/pwa-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    generateSW: {
      // SSR 沒有預先產生的 "/" 可快取，設 fallback 會讓 sw.js 啟動就失敗
      navigateFallback: undefined,
      cleanupOutdatedCaches: true,
      runtimeCaching: [
        // 首頁先顯示瀏覽器存的那份，同時在背景更新，App 啟動才不用等伺服器。
        // 存的商品太舊時，useSectionData 會在打開後換成最新的
        // 登入與主題都在瀏覽器端決定，存的 HTML 沒有個人資料
        {
          urlPattern: ({ request, url, sameOrigin }) =>
            sameOrigin &&
            request.mode === "navigate" &&
            url.pathname === "/" &&
            !url.search,
          handler: "StaleWhileRevalidate",
          options: {
            // 每次打包換名字：舊 HTML 指向的 JS、CSS 在更新後已被清掉，不能再用
            // ponytail: 舊的快取不會主動刪，每次上線多留一份 HTML
            cacheName: `home-${Date.now()}`,
            expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 * 3 },
          },
        },
        {
          urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
          handler: "CacheFirst",
          options: {
            cacheName: "google-fonts",
            // 中文字型切成上百個小檔，上限太低會一直刪掉又重抓
            expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 365 },
          },
        },
      ],
    },
    devOptions: {
      enabled: false,
      type: "module",
      suppressWarnings: true,
    },
  },
  icon: {
    // 把用到的圖示打包進網站，不在執行時去外部抓（Cloudflare 上逾時會 500）。
    // provider 要關掉：預設會公開 /api/_nuxt_icon，任何人都能叫伺服器去抓整套圖示，塞爆記憶體。
    // 沒打包到的圖示會是空白，新圖示名稱要寫完整才掃得到
    provider: "none",
    // 預設不掃 .ts，但 constants/text.ts 和 shared/utils/product.ts 裡有圖示名
    clientBundle: {
      scan: { globInclude: ["app/**/*.{vue,ts}", "shared/**/*.ts"] },
    },
  },
  // 安全標頭；HTML 的 Content-Security-Policy 在 server/plugins/security.ts
  routeRules: {
    "/**": {
      headers: {
        "Strict-Transport-Security": "max-age=31536000",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    },
    // 含訪客個資，任何地方都不能存
    "/api/admin/**": { headers: { "Cache-Control": "no-store" } },
  },
  nitro: {
    preset: "cloudflare-pages",
  },
  runtimeConfig: {
    supabaseSecretKey: "",
    turnstileSecretKey: "",
    adminEmail: "",
    vapidPrivateKey: "", // 手機通知的金鑰，和下面的公鑰是一組
    public: {
      supabaseUrl: "",
      supabasePublishableKey: "",
      turnstileSiteKey: "",
      vapidPublicKey: "", // 沒設定時不顯示通知功能
      siteUrl: "https://myshipmall.org",
    },
  },
});
