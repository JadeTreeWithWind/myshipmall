import assert from "node:assert/strict";
import { beforeEach, test, type TestContext } from "node:test";
import * as sharedCache from "../server/utils/sharedCache.ts";
import { fakeCaches } from "./fakeCaches.ts";

const SHOP = "GM1234567890123";
const shop = { name: "測試賣場" } as never;

let isKvDown = false;
let isKvStuck = false;
let kvData = new Map<string, string>();
const run = async <T>(work: () => T) => {
  if (isKvStuck) return new Promise<never>(() => {});
  if (isKvDown) throw new Error("KV put() limit exceeded for the day.");
  return work();
};
const SCRAPE_CACHE = {
  get: (key: string) => run(() => kvData.get(key) ?? null),
  put: (key: string, value: string) => run(() => void kvData.set(key, value)),
  delete: (key: string) => run(() => void kvData.delete(key)),
};
const event = {
  waitUntil: () => {},
  context: { cloudflare: { env: { SCRAPE_CACHE } } },
} as never;

// Nuxt 會自動匯入這些；測試裡沒有 Nuxt，要自己放上去
Object.assign(globalThis, sharedCache, {
  createError: (options: object) => Object.assign(new Error(), options),
});
const { savePreview, loadPreview, clearPreview } =
  await import("../server/utils/importPreview.ts");

beforeEach((t) => {
  isKvDown = false;
  isKvStuck = false;
  kvData = new Map();
  Object.assign(globalThis, fakeCaches());
  (t as TestContext).mock.method(console, "error", () => {});
});

test("平常：存、讀、清掉", async () => {
  await savePreview(event, SHOP, shop);
  assert.deepEqual(await loadPreview(event, SHOP), shop);
  await clearPreview(event, SHOP);
  assert.equal(await loadPreview(event, SHOP), null);
});

test("換了機房：快取沒有，改讀 KV", async () => {
  await savePreview(event, SHOP, shop);
  Object.assign(globalThis, fakeCaches());
  assert.deepEqual(await loadPreview(event, SHOP), shop);
});

test("KV 額度用完：照樣能存、讀、清掉", async () => {
  isKvDown = true;
  await savePreview(event, SHOP, shop);
  assert.deepEqual(await loadPreview(event, SHOP), shop);
  await clearPreview(event, SHOP);
  assert.equal(await loadPreview(event, SHOP), null, "請使用者重新讀取");
});

test("KV 卡住：最多等 3 秒，照樣能匯入", { timeout: 2000 }, async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  isKvStuck = true;
  const wait = async <T>(work: Promise<T>) => {
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    t.mock.timers.tick(3000);
    return work;
  };
  await wait(savePreview(event, SHOP, shop));
  assert.deepEqual(await loadPreview(event, SHOP), shop);
  await wait(clearPreview(event, SHOP));
});

test("KV 和快取都不能用：503", async () => {
  isKvDown = true;
  Object.assign(globalThis, { caches: undefined });
  await assert.rejects(savePreview(event, SHOP, shop), { statusCode: 503 });
  await assert.rejects(loadPreview(event, SHOP), { statusCode: 503 });
});
