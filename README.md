<p align="center">
  <img src="public/favicon.png" alt="myshipmall Logo" width="120" height="120">
</p>

<h1 align="center">賣貨商城 — 賣貨便自架商城</h1>

<p align="center">
  <strong>為賣貨便（7-11 myship）賣家打造的商品展示網站</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Nuxt-4-00DC82" alt="Nuxt 4">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-F38020" alt="Cloudflare Workers">
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E" alt="Supabase">
</p>

---

## 📖 簡介

**myshipmall** 是為賣貨便賣家打造的商品展示平台。賣貨便官方平台缺乏獨立商品頁面與搜尋功能，本站作為「展示層」填補這個缺口——不經手任何金流，所有購買行為皆導向賣貨便原始頁面完成交易。

### 為什麼選擇 myshipmall？

- 🔍 **完整搜尋功能** - 支援商品名稱與商城名稱的模糊搜尋與多種排序
- 📦 **獨立商品頁面** - 每件商品擁有專屬頁面，含規格、圖片、評論與購買按鈕
- 🚀 **一鍵匯入** - 貼上賣貨便網址即可自動抓取並建立完整商城展示頁
- ⭐ **評論系統** - 透過 Google 登入留下星評與文字評論
- 🔥 **熱門排序** - 依購買點擊自動排序，越近期的點擊份量越重
- 🌐 **全球部署** - Cloudflare Pages + Workers，低延遲全球 CDN

---

## ✨ 功能特色

### 🗂️ 頁面規劃

| 頁面     | 路由            | 說明                                  |
| -------- | --------------- | ------------------------------------- |
| 首頁     | `/`             | 分類、商品貨架、隨機推薦賣場          |
| 搜尋結果 | `/search`       | Trigram 模糊搜尋 + 排序               |
| 商城頁   | `/shop/[id]`    | 商城資訊 + 該商城商品列表             |
| 商品詳細 | `/product/[id]` | 商品資訊、規格、圖片、評論 + 購買按鈕 |
| 商城匯入 | `/import`       | 輸入賣貨便網址 → 預覽 → 確認匯入      |
| 關於     | `/about`        | 網站理念、功能介紹、Q&A               |
| 教學文章 | `/articles`     | 文章清單在 `shared/utils/articles.ts` |
| 條款     | `/terms`        | 服務條款與免責聲明                    |
| 我的     | `/settings`     | 主題、登入、選單（手機用）            |
| 我的訊息 | `/messages`     | 自己的聯絡訊息與管理員回覆（需登入）  |
| 安裝 App | `/pwa`          | PWA 安裝教學                          |

### 🔍 搜尋與排序

- **搜尋範圍**：商品名稱（主力）+ 商城名稱（輔助）
- **排序選項**：熱門程度（預設）、最新上架、價格低到高 / 高到低
- **分類**：匯入時依商品名稱的關鍵字自動分類，看不出來才看商城名稱，規則在 `supabase/08_shelf.sql`
- **篩選**：價格範圍、只看特價
- **搜尋引擎**：PostgreSQL Trigram GIN 索引，中文無需斷詞

### 📥 商城匯入

- 無需登入；匯入前必須確認是賣家本人或已取得賣家同意（前後端都檢查），雙層防濫用保護
- Cloudflare Turnstile（擋機器人）+ 資料庫計次的 IP 頻率限制（擋人工濫用，`supabase/11_rate_limit.sql`）
- 匯入流程：輸入網址 → Scrape 結果存入 KV 和 Cache API（10 分鐘，KV 額度用完時靠後者）→ 預覽確認 → 原子性寫入 DB
- 違規賣場可加入黑名單：在 Supabase 的 `blocked_shops` 新增賣場編號，會刪除該賣場並擋下之後的匯入（`supabase/12_blocked_shops.sql`）
- 重複匯入同一賣場執行 upsert，內容沒變的商品不重寫（`supabase/13_skip_unchanged.sql`）；原有商品若不在新資料中則標記為下架（保留歷史評論與點擊）

### ⭐ 評論系統

- 需透過 Google OAuth 登入後才能留言
- 評分（1–5 顆星）+ 留言文字，每位使用者對同一商品只能留一則評論
- 未登入者可瀏覽評論

### 🔥 熱門度機制

- 點擊商品詳細頁的「購買」按鈕觸發記錄
- 同一 IP 每小時對同一商品最多記錄 3 次、全站最多 200 次，防止刷熱度
- 每次點擊的份量每 30 天減半，存在 `hot_score` 欄位，排序時不做子查詢

---

## 🏗️ 技術架構

| 層級           | 技術                                    | 說明                                 |
| -------------- | --------------------------------------- | ------------------------------------ |
| **前端框架**   | Nuxt 4 + Vue 3                          | SSR/SSG 支援，SEO 友好               |
| **UI**         | Tailwind CSS v4 + DaisyUI               | Mobile First，湖水綠、酒紅、深色主題 |
| **後端**       | Nuxt Server Routes → Cloudflare Workers | `/server/api/` 自動部署為 Workers    |
| **資料庫**     | Supabase (PostgreSQL)                   | 資料儲存 + Auth + pg_trgm            |
| **身份驗證**   | Supabase Auth（Google OAuth）           | 評論與我的訊息                       |
| **HTML 解析**  | node-html-parser                        | 抓取賣貨便賣場頁面                   |
| **搜尋**       | PostgreSQL Trigram                      | 中文模糊搜尋                         |
| **快取**       | Cloudflare Cache API + Workers KV       | 查詢結果、商城變動時間、匯入預覽     |
| **Rate Limit** | Supabase (PostgreSQL)                   | 每 IP 每小時的次數限制               |
| **防機器人**   | Cloudflare Turnstile                    | Invisible Mode，使用者無感           |
| **部署**       | Cloudflare Pages + Workers              | 全球 CDN                             |
| **PWA**        | @vite-pwa/nuxt                          | 支援安裝至裝置、管理員回覆的手機通知 |

---

## 📚 使用指南

### 1. 匯入商城

1. 前往 `/import` 頁面
2. 貼上賣貨便賣場網址（格式：`https://myship.7-11.com.tw/general/detail/GM...`）
3. 勾選「賣家本人或已取得同意」和服務條款，點擊「讀取賣場資料」（自動進行人機驗證）
4. 確認預覽內容後點擊「確認匯入」

### 2. 搜尋商品

1. 在頁首搜尋框輸入關鍵字
2. 可依分類、價格範圍、特價篩選，並依熱門程度、價格、上架時間排序

### 3. 購買商品

1. 進入商品詳細頁
2. 點擊「購買」按鈕，將前往賣貨便原始頁面完成交易

### 4. 撰寫評論

1. 登入 Google 帳號
2. 在商品詳細頁下方填寫星評與文字評論

---

## 📄 授權

本專案為私人專案，保留所有權利。

---

<p align="center">
  Made with ❤️ for 賣貨便賣家
</p>
