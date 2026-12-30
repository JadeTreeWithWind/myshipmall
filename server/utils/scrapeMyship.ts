import { parse } from "node-html-parser";
import { filterXSS } from "xss";
import type { ShopData, ProductData, SpecData, ImageData } from "./types";

// 允許的 HTML tags/attributes（只保留排版用的，砍掉 script/iframe/on* 等）
const sanitize = (html: string) =>
  filterXSS(html, {
    allowList: {
      p: [],
      br: [],
      span: ["style"],
      b: [],
      strong: [],
      i: [],
      em: [],
      u: [],
      s: [],
      ul: [],
      ol: [],
      li: [],
      a: ["href", "target"],
      img: ["src", "alt"],
    },
    stripIgnoreTag: true,
    stripIgnoreTagBody: ["script", "style", "iframe", "object", "embed"],
  });

/** 驗證賣貨便賣場網址，回傳賣場 ID（GM...） */
export function parseMyshipUrl(url: unknown): string {
  const id =
    typeof url === "string" &&
    url.match(
      /^https:\/\/myship\.7-11\.com\.tw\/general\/detail(?:\/|\?id=)(GM\d{10,16})$/,
    )?.[1];
  if (!id) {
    throw createError({
      statusCode: 400,
      message:
        "網址格式不正確，請輸入賣貨便賣場網址（https://myship.7-11.com.tw/general/detail/GM1234567890123）",
    });
  }
  return id;
}

/**
 * 讀取賣貨便賣場頁面的結果。
 * closed、empty 是確定的結論，會影響下架與刪除；認不出來的頁面一律是 unreadable
 */
export type ScrapeResult =
  | { status: "ok"; shop: ShopData }
  | { status: "closed" | "empty" | "unreadable" };

/**
 * 抓取並解析賣貨便賣場
 * @param shopId 賣貨便賣場 ID（GM...）
 * @returns 四種結果之一；連不上賣貨便時丟出 502
 */
export async function scrapeMyship(shopId: string): Promise<ScrapeResult> {
  const url = `https://myship.7-11.com.tw/general/detail/${shopId}`;

  const html = await $fetch<string>(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
    },
    responseType: "text",
    timeout: 15_000,
  }).catch(() => {
    throw createError({
      statusCode: 502,
      message: "無法存取賣貨便頁面，請確認網址是否正確",
    });
  });

  return parseFromHtml(shopId, url, html);
}

// 賣貨便錯誤頁 <h1> 的「關閉」訊息；禁賣可能會解除，所以和其他關閉一樣先藏起來：
// 約 6 天後再檢查一次，恢復了就重新上架，還是禁賣才刪除（連同評論）。
// 其他情況（維護、被擋、改版）都不算關閉
const CLOSED_MESSAGE =
  /^(?:本賣場已結束|此賣場已由賣家自行下架|查詢資料失敗-賣場資料不存在|因賣場疑似違反賣貨便規範，賣場已被管理員暫時禁賣下架)/;

// 賣貨便為傳統 ASP.NET MVC SSR，商品資料完整存於 data-product JSON attribute
/**
 * 從賣場頁面 HTML 取出賣場與商品
 * @param shopExternalId 賣貨便賣場 ID（GM...）
 * @param url 賣場網址
 * @param html 頁面原始碼
 * @returns 四種結果之一
 */
export function parseFromHtml(
  shopExternalId: string,
  url: string,
  html: string,
): ScrapeResult {
  const root = parse(html);

  const meta = (property: string) =>
    root
      .querySelector(`meta[property="${property}"]`)
      ?.getAttribute("content") ?? "";

  // 賣場名稱
  const name =
    meta("og:title") ||
    root.querySelector("a.index-title span")?.text.trim() ||
    root
      .querySelector("title")
      ?.text.replace(/[|\-–].*$/, "")
      .trim() ||
    shopExternalId;

  // 賣場主圖（og:image 為相對路徑）
  const ogImage = meta("og:image");
  const resolvedOgImage = ogImage
    ? ogImage.startsWith("http")
      ? ogImage
      : `https://myship.7-11.com.tw${ogImage}`
    : "";
  const imageUrl = safeImageUrl(resolvedOgImage);

  // 賣場說明：.col-lg-12.mb-20 下，去掉第一個「賣場說明：」段落
  const descContainer = root.querySelector(".main_content .col-lg-12.mb-20");
  descContainer?.querySelector("p")?.remove();
  const description = sanitize(descContainer?.innerHTML.trim() ?? "");

  // 商品列表：只取 div.product，避免 .magnific-popup-ajax 上的重複 data-product。
  // 只認最後一個 #divGoodList：說明排在它前面，又是賣家自己寫的 HTML，可能放假的商品或清單
  const goodsList = root.querySelectorAll("#divGoodList").at(-1);
  const products: ProductData[] = [];
  const seen = new Set<string>();

  for (const el of goodsList?.querySelectorAll("div.product[data-product]") ??
    []) {
    const raw = el.getAttribute("data-product");
    if (!raw) continue;

    let p: Record<string, unknown> | null;
    try {
      p = JSON.parse(raw);
    } catch {
      continue;
    }
    if (!p) continue;

    const externalId = str(p.Cgdd_Id);
    // 沒有 ID 就無法判斷是哪個商品，寫進資料庫會蓋掉別家的
    if (!externalId || seen.has(externalId)) continue;
    seen.add(externalId);

    const productName = str(p.Cgdd_Product_Name || "");
    const desc = sanitize(str(p.Cgdd_Product_Description || ""));

    const imgBase = `https://myship.7-11.com.tw/i/cgdm/${shopExternalId}/`;
    const goodsFirstImg = str(p.GoodsFirstImg || "");
    const mainImage = goodsFirstImg ? `${imgBase}${goodsFirstImg}` : "";

    // 規格（JSON Spec array）
    // 賣貨便每次給的順序不固定，排好才比得出內容有沒有變；編號開頭是日期，等於依新增時間排
    const specs: SpecData[] = objects(p.Spec)
      .map((s) => ({
        external_id: str(s.Cgds_Id || ""),
        name: str(s.Cgds_Spec || ""),
        price: num(s.Cgds_Price ?? 0),
        sale_price: num(s.Cgds_SPrice ?? 0),
        image: s.Cgds_CgimImagePath ? `${imgBase}${s.Cgds_CgimImagePath}` : "",
        stock: num(s.Inventory ?? s.Cgds_Inventory ?? 0),
      }))
      .sort((a, b) => compare(a.external_id, b.external_id));

    // 商品圖片（JSON Images array）
    const images: ImageData[] = objects(p.Images)
      .filter((img) => img.Cgim_Image_Path)
      .map((img) => ({
        url: `${imgBase}${img.Cgim_Image_Path}`,
        ordering: num(img.Cgim_Ordering ?? 0),
      }))
      .sort((a, b) => a.ordering - b.ordering || compare(a.url, b.url));

    if (images.length === 0 && mainImage) {
      images.push({ url: mainImage, ordering: 0 });
    }

    const resolvedMainImage = mainImage || images[0]?.url || "";

    products.push({
      external_id: externalId,
      name: productName,
      description: desc,
      main_image: resolvedMainImage,
      min_order: num(p.Cgdd_Product_MinOrder ?? 0),
      max_order: num(p.Cgdd_Product_MaxOrder ?? 0),
      specs,
      images,
    });
  }

  if (products.length === 0) {
    // 關閉頁沒有賣場版面；只要有其中一種，<h1> 就可能是賣家自己寫的
    const isShopPage =
      !!meta("og:title") ||
      !!root.querySelector(".main_content, #divGoodList, .product");
    if (
      !isShopPage &&
      CLOSED_MESSAGE.test(root.querySelector("h1")?.text.trim() ?? "")
    ) {
      return { status: "closed" };
    }
    // 商品區塊還在、裡面卻連一張圖都沒有，才可能是「開著但沒商品」
    if (goodsList && !goodsList.querySelector("img, .product")) {
      return { status: "empty" };
    }
    return { status: "unreadable" };
  }

  return {
    status: "ok",
    shop: {
      external_id: shopExternalId,
      name,
      shop_url: url,
      image_url: imageUrl,
      description,
      products,
    },
  };
}

// ─── helpers ──────────────────────────────────────────────────────────────────

const ALLOWED_IMAGE_HOSTS = new Set([
  "myship.7-11.com.tw",
  "img.7-11.com.tw",
  "static.7-11.com.tw",
]);

/** 驗證圖片 URL 必須屬於白名單 domain，否則回傳空字串 */
function safeImageUrl(url: string): string {
  if (!url) return "";
  try {
    const { hostname } = new URL(url);
    return ALLOWED_IMAGE_HOSTS.has(hostname) ? url : "";
  } catch {
    return "";
  }
}

function str(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

/** 整數；去掉千分位，否則 "1,280" 會變成 1。上限是資料庫 int 的最大值 */
function num(val: unknown): number {
  const n = parseInt(String(val ?? 0).replaceAll(",", ""), 10);
  return isNaN(n) ? 0 : Math.min(n, 2_147_483_647);
}

/** 排序用：依字元順序比較 */
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** 陣列裡的物件；不是陣列時為空 */
function objects(val: unknown): Record<string, unknown>[] {
  return Array.isArray(val)
    ? val.filter((item) => item && typeof item === "object")
    : [];
}
