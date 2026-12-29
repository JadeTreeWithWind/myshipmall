/** 文章清單；內文在 app/pages/articles/{slug}.vue，新增文章兩邊都要加 */
export const ARTICLES = [
  {
    slug: "search-myship",
    title: "賣貨便怎麼搜尋賣場和商品？4 個找法一次看懂",
    desc: "賣貨便官網首頁沒有商品搜尋框。這篇整理 4 個找法：用賣貨便商城搜尋、用賣場編號直接打開、逛官方合作專區、到社群找賣家連結。",
    published: "2026-12-29",
    updated: "2026-12-29",
  },
  {
    slug: "get-more-views",
    title: "賣貨便賣場沒人看？7 個增加曝光的方法",
    desc: "賣貨便賣場主要靠自己分享連結，官網也沒有開放搜尋引擎讀取。這篇整理 7 個免費就能做的方法，從商品名稱、照片到社群與搜尋曝光。",
    published: "2026-12-29",
    updated: "2026-12-29",
  },
  {
    slug: "avoid-scams",
    title: "賣貨便詐騙怎麼分辨？記住官方 3 不原則",
    desc: "要你簽金流協議、做實名認證、加銀行客服，都是詐騙。這篇整理賣貨便常見的詐騙話術、真假網址與客服的分辨方法，以及被騙後該做的事。",
    published: "2026-12-29",
    updated: "2026-12-29",
  },
  {
    slug: "myship-famistore-shopee",
    title: "賣貨便、好賣+、蝦皮怎麼選？運費和手續費比較",
    desc: "比較賣貨便、全家好賣+、蝦皮的成交手續費、店到店運費、免先付運費門檻與客人來源，用同一筆 500 元訂單試算，幫你選出適合的平台。",
    published: "2026-12-29",
    updated: "2026-12-29",
  },
  {
    slug: "what-sells-on-myship",
    title: "賣貨便上都在賣什麼？4,802 件商品的分類與價格統計",
    desc: "統計賣貨便商城收錄的 284 個賣場、4,802 件商品：飾品水晶最多，生鮮美食第二，一半商品在 250 元以下。附各分類的件數與常見價格。",
    published: "2026-12-29",
    updated: "2026-12-29",
  },
] as const;

export type ArticleSlug = (typeof ARTICLES)[number]["slug"];
