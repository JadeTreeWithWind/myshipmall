import assert from "node:assert/strict";
import { test } from "node:test";
import { cachedRead } from "../server/utils/sharedCache.ts";
import { fakeCaches } from "./fakeCaches.ts";

let isDown = true;
let headers: string[] = [];

const query = {
  select: () => query,
  eq: () => query,
  is: () => query,
  then: (resolve: (value: unknown) => void) =>
    resolve(isDown ? { error: new Error("down") } : { count: 7, error: null }),
};

// Nuxt 會自動匯入這些；測試裡沒有 Nuxt，要自己放上去
Object.assign(globalThis, fakeCaches(), {
  cachedRead,
  PRODUCT_STATUS: { ACTIVE: 1 },
  serviceClient: () => ({ from: () => query }),
  dbError: (error: unknown) => error,
  defineEventHandler: (handler: unknown) => handler,
  setHeader: (_event: unknown, name: string) => headers.push(name),
});
const { default: handler } = await import("../server/api/stats.get.ts");
const stats = () => (handler as unknown as (event: object) => unknown)({});

test("統計失敗時不讓瀏覽器暫存，恢復後馬上正常", async () => {
  await assert.rejects(async () => stats(), /down/);
  assert.deepEqual(headers, []);

  isDown = false;
  headers = [];
  assert.deepEqual(await stats(), { products: 7, shops: 7 });
  assert.deepEqual(headers, ["Cache-Control"]);
});
