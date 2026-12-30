import assert from "node:assert/strict";
import { test } from "node:test";
import { parseFromHtml } from "../server/utils/scrapeMyship.ts";

// 只保留賣貨便頁面中會影響判斷的結構，內容是假的
const PRODUCT = {
  Cgdd_Id: "P1",
  Cgdd_Product_Name: "測試商品",
  Cgdd_Product_Description: "<p>說明</p><script>alert(1)</script>",
  GoodsFirstImg: "a.jpg",
  Spec: [{ Cgds_Id: "S1", Cgds_Spec: "紅", Cgds_Price: 100, Cgds_SPrice: 80 }],
  Images: [],
};

const page = (goods: string, description = "") => `<html><head>
  <meta property="og:title" content="測試賣場"></head><body>
  <div class="main_content"><div class="col-lg-12 mb-20"><p>賣場說明：</p>${description}</div></div>
  <div id="divGoodList"><style>.x{}</style><input type="hidden">${goods}</div></body></html>`;

const productHtml = `<div class="product" data-product="${JSON.stringify(
  PRODUCT,
).replaceAll('"', "&quot;")}"><img src="a.jpg"></div>`;

const errorPage = (message: string) =>
  `<html><body><h1>${message}</h1></body></html>`;

const parse = (html: string) => parseFromHtml("GM1", "https://x", html);

test("有商品：回傳整理過的賣場資料", () => {
  const result = parse(page(productHtml));
  assert.equal(result.status, "ok");
  if (result.status !== "ok") return;

  const [product] = result.shop.products;
  assert.equal(result.shop.name, "測試賣場");
  assert.equal(product?.external_id, "P1");
  assert.equal(product?.description, "<p>說明</p>");
  assert.equal(
    product?.main_image,
    "https://myship.7-11.com.tw/i/cgdm/GM1/a.jpg",
  );
  assert.equal(product?.specs[0]?.sale_price, 80);
});

test("規格和圖片的順序固定，不受賣貨便每次亂跳影響", () => {
  const Spec = ["S2", "S1", "S3"].map((id) => ({ Cgds_Id: id }));
  const Images = ["b.jpg", "a.jpg"].map((path) => ({ Cgim_Image_Path: path }));
  const shop = (product: object) =>
    parse(
      page(
        productHtml.replace(
          /data-product="[^"]*"/,
          () =>
            `data-product="${JSON.stringify({ ...PRODUCT, ...product }).replaceAll('"', "&quot;")}"`,
        ),
      ),
    );
  assert.deepEqual(
    shop({ Spec, Images }),
    shop({ Spec: Spec.toReversed(), Images: Images.toReversed() }),
  );
});

test("賣貨便的關閉訊息：closed", () => {
  for (const message of [
    "本賣場已結束",
    "此賣場已由賣家自行下架",
    "查詢資料失敗-賣場資料不存在",
    "因賣場疑似違反賣貨便規範，賣場已被管理員暫時禁賣下架，若有問題請詢問客服人員。",
  ]) {
    assert.equal(parse(errorPage(message)).status, "closed", message);
  }
});

test("開著但沒有商品：empty，賣家自己寫「本賣場已結束」不算關閉", () => {
  assert.equal(parse(page("")).status, "empty");
  for (const tag of ["p", "h1"]) {
    const description = `<${tag}>本賣場已結束</${tag}>`;
    assert.equal(parse(page("", description)).status, "empty", tag);
  }
});

test("改版後，賣家寫的「本賣場已結束」仍然不算關閉", () => {
  const html = page("", "<h1>本賣場已結束</h1>");
  const withoutGoods = html.replace("divGoodList", "goods");
  assert.equal(parse(withoutGoods).status, "unreadable");
  // 版面只剩任何一種線索，都還認得出是賣場頁
  for (const clue of [
    '<meta property="og:title" content="測試賣場">',
    '<div class="main_content"></div>',
    '<div class="product"></div>',
    '<div id="divGoodList"><img></div>',
  ]) {
    const result = parse(`${clue}<h1>本賣場已結束</h1>`);
    assert.equal(result.status, "unreadable", clue);
  }
});

test("認不出來的頁面：unreadable，不能當成關閉或空賣場", () => {
  const cases = {
    空白: "",
    維護: errorPage("系統維護中"),
    被擋: errorPage("Access Denied"),
    其他錯誤: errorPage("查詢資料失敗"),
    商品屬性改名: page(productHtml.replace("data-product", "data-item")),
    商品區塊改名: page("").replace("divGoodList", "goods"),
  };
  for (const [name, html] of Object.entries(cases)) {
    assert.equal(parse(html).status, "unreadable", name);
  }
});

test("說明裡的假商品不算數", () => {
  const fake = productHtml.replace("P1", "OTHER_SHOP_PRODUCT");
  // 多餘的結束標籤會讓假商品跑到說明區塊外面
  for (const html of [
    fake,
    `</div></div>${fake}`,
    `</div></div><div id="divGoodList">${fake}</div>`,
    `<div id="divGoodList">${fake}`,
  ]) {
    assert.equal(parse(page("", html)).status, "empty", html);
    const result = parse(page(productHtml, html));
    assert.deepEqual(
      result.status === "ok" && result.shop.products.map((p) => p.external_id),
      ["P1"],
      html,
    );
  }
});

test("商品資料格式不對：略過壞的部分，不會整頁失敗", () => {
  const html = [
    null,
    {
      ...PRODUCT,
      Spec: [null, { Cgds_Id: "S1", Cgds_Price: "1,280" }],
      Images: [{ Cgim_Ordering: 0 }, { Cgim_Image_Path: "b.jpg" }],
    },
    { ...PRODUCT, Cgdd_Id: "P2", Spec: "x", Images: {} },
  ]
    .map(
      (p) =>
        `<div class="product" data-product="${JSON.stringify(p).replaceAll('"', "&quot;")}"></div>`,
    )
    .join("");
  const result = parse(page(html));
  assert.equal(result.status, "ok");
  if (result.status !== "ok") return;
  const [first, second] = result.shop.products;
  assert.deepEqual(
    first?.specs.map((s) => s.price),
    [1280],
  );
  assert.equal(first?.images.length, 1);
  assert.deepEqual(second?.specs, []);
});
