import assert from "node:assert/strict";
import { test } from "node:test";
import * as product from "../shared/utils/product.ts";
import {
  PRODUCT_CARD_COLUMNS,
  toProductCard,
} from "../server/utils/products.ts";
import { requireUuid, toInt } from "../server/utils/validate.ts";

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
    for (const method of ["select", "eq", "order", "range", "or", "ilike"]) {
      query[method] = (...args: unknown[]) => {
        calls.push(`${method}:${args.join(",")}`);
        if (method === "eq" && args[0] === "shop_id") shopId = String(args[1]);
        return query;
      };
    }
    return query;
  },
});

// 和 Nitro 的 defineCachedFunction 一樣，依 getKey 與 shouldBypassCache 決定是否共用結果
function fakeCached(
  fn: (...args: unknown[]) => unknown,
  options: {
    getKey: (...args: unknown[]) => string;
    shouldBypassCache: (...args: unknown[]) => boolean;
  },
) {
  const cache = new Map<string, unknown>();
  return async (...args: unknown[]) => {
    if (options.shouldBypassCache(...args)) return fn(...args);
    const key = options.getKey(...args);
    if (!cache.has(key)) cache.set(key, await fn(...args));
    return cache.get(key);
  };
}

// Nuxt 會自動匯入這些；測試裡沒有 Nuxt，要自己放上去
Object.assign(globalThis, product, {
  PRODUCT_CARD_COLUMNS,
  toProductCard,
  requireUuid,
  toInt,
  serviceClient: fakeClient,
  defineCachedFunction: fakeCached,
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

test("只列上架商品，排序固定，每頁筆數一致", async () => {
  await search({ shop: SHOP_A, sort: "price_asc", offset: "20" });
  const [calls] = queries;
  assert.ok(calls?.includes("eq:status,1"));
  assert.ok(calls?.includes("order:min_price,[object Object]"));
  assert.ok(calls?.includes("order:id"));
  assert.ok(calls?.includes(`range:20,${20 + product.PAGE_SIZE - 1}`));
});

test("商城 ID 格式錯誤：400", async () => {
  await assert.rejects(search({ shop: "abc" }), { statusCode: 400 });
});
