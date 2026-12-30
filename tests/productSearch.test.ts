import assert from "node:assert/strict";
import { test } from "node:test";
import * as product from "../shared/utils/product.ts";
import { cachedRead, markShopChanged } from "../server/utils/sharedCache.ts";
import { fakeCaches } from "./fakeCaches.ts";
import {
  PRODUCT_CARD_COLUMNS,
  toProductCard,
} from "../server/utils/products.ts";
import {
  requireUuid,
  toInt,
  toSearchKeyword,
} from "../server/utils/validate.ts";

const SHOP_A = "11111111-1111-4111-8111-111111111111";
const SHOP_B = "22222222-2222-4222-8222-222222222222";

let queries: string[][] = [];

// 假的資料庫：記下查詢條件，並把商城 ID 原樣放進結果
const fakeClient = () => ({
  from(table: string) {
    const calls = [table];
    queries.push(calls);
    let shopId = "all";
    const query: Record<string, unknown> = {
      then: (resolve: (value: unknown) => void) =>
        resolve({
          data: [{ id: "p1", shops: { id: shopId, name: "商城" } }],
          error: null,
        }),
    };
    for (const method of [
      "select",
      "eq",
      "neq",
      "gte",
      "lte",
      "order",
      "range",
      "or",
      "ilike",
      "limit",
    ]) {
      query[method] = (...args: unknown[]) => {
        calls.push(`${method}:${args.join(",")}`);
        if (method === "eq" && args[0] === "shop_id") shopId = String(args[1]);
        return query;
      };
    }
    return query;
  },
});

// Nuxt 會自動匯入這些；測試裡沒有 Nuxt，要自己放上去
Object.assign(globalThis, product, fakeCaches(), {
  PRODUCT_CARD_COLUMNS,
  toProductCard,
  requireUuid,
  toInt,
  toSearchKeyword,
  serviceClient: fakeClient,
  cachedRead,
  defineEventHandler: (handler: unknown) => handler,
  getQuery: (event: unknown) => event,
  setHeader: () => {},
  createError: (options: object) => Object.assign(new Error(), options),
});
const { default: handler } =
  await import("../server/api/products/search.get.ts");
const search = async (query: object) => {
  queries = [];
  return (await (handler as unknown as (event: object) => unknown)(
    query,
  )) as product.ProductCardData[];
};

test("商城列表：不會拿到全站或別家商城的快取", async () => {
  assert.equal((await search({}))[0]?.shop_id, "all");
  assert.equal((await search({ shop: SHOP_A }))[0]?.shop_id, SHOP_A);
  assert.equal((await search({ shop: SHOP_B }))[0]?.shop_id, SHOP_B);
  assert.equal((await search({}))[0]?.shop_id, "all");
  assert.equal(queries.length, 0, "全站第一頁要用快取");
});

test("首頁貨架（10 筆）也用快取，和 20 筆的分開", async () => {
  await search({ limit: "10" });
  await search({ limit: "10" });
  assert.equal(queries.length, 0);
  await search({ limit: "11" });
  assert.ok(queries.length > 0, "筆數不同不能共用");
});

test("首頁貨架存 30 分鐘，搜尋列表存 5 分鐘", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const shelf = { limit: "10", sort: "newest" };
  await search(shelf);
  await search({ sort: "newest" });
  t.mock.timers.tick(6 * 60_000);
  await search(shelf);
  assert.equal(queries.length, 0);
  await search({ sort: "newest", waitUntil: () => {} });
  assert.ok(queries.length > 0);
});

test("關鍵字和後面的頁數：各存各的，第二次不用查", async () => {
  for (const query of [{ q: "蛋糕" }, { q: "茶" }, { offset: "40" }]) {
    await search(query);
    assert.ok(queries.length > 0, JSON.stringify(query));
    await search(query);
    assert.equal(queries.length, 0, JSON.stringify(query));
  }
});

test("重新匯入後，這家商城的每一頁都重新查，別家不受影響", async (t) => {
  t.mock.method(console, "error", () => {});
  const pages = [{}, { offset: "20" }, { sort: "newest" }];
  for (const page of [...pages, ...pages]) {
    await search({ shop: SHOP_A, ...page });
    await search({ shop: SHOP_B, ...page });
  }
  assert.equal(queries.length, 0);

  await markShopChanged({ context: {} } as never, SHOP_A);
  for (const page of pages) {
    await search({ shop: SHOP_A, ...page, waitUntil: () => {} });
    assert.ok(queries.length > 0, JSON.stringify(page));
    await search({ shop: SHOP_B, ...page });
    assert.equal(queries.length, 0, JSON.stringify(page));
  }
});

test("只列上架商品，排序固定，每頁筆數一致", async () => {
  await search({ shop: SHOP_A, sort: "price_asc", offset: "20" });
  const [calls] = queries;
  assert.ok(calls?.includes("eq:status,1"));
  assert.ok(calls?.includes("order:min_price,[object Object]"));
  assert.ok(calls?.includes("order:id"));
  assert.ok(calls?.includes(`range:20,${20 + product.PAGE_SIZE - 1}`));
});

test("贈品和包材費只出現在商城頁", async () => {
  await search({ offset: "60" });
  assert.ok(queries[0]?.includes("neq:category,addon"));
  await search({ shop: SHOP_A, offset: "60" });
  assert.ok(!queries[0]?.includes("neq:category,addon"));
});

test("篩選：條件有送進查詢，也不會拿到沒篩選的快取", async () => {
  await search({});
  await search({ category: "food", min: "100", max: "300", sale: "1" });
  for (const call of [
    "eq:category,food",
    "gte:min_price,100",
    "lte:min_price,300",
    "eq:on_sale,true",
  ]) {
    assert.ok(queries[0]?.includes(call), call);
  }
  for (const query of [{ min: "1" }, { max: "9" }, { sale: "1" }]) {
    await search(query);
    assert.ok(queries.length > 0, JSON.stringify(query));
  }
  await search({ category: "sweets" });
  assert.ok(queries[0]?.includes("eq:category,sweets"));
  await search({ category: "亂打" });
  assert.equal(queries.length, 0, "不認得的分類等於沒選，用全站快取");
});

test("商城 ID 格式錯誤：400", async () => {
  await assert.rejects(search({ shop: "abc" }), { statusCode: 400 });
});
