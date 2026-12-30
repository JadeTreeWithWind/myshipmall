import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { cachedRead, dropCached } from "../server/utils/sharedCache.ts";
import { fakeCaches } from "./fakeCaches.ts";

const event = { waitUntil: () => {} } as never;
const down = () => Promise.reject(new Error("down"));
const hang = () => new Promise<never>(() => {});

function setup(t: TestContext) {
  Object.assign(globalThis, fakeCaches());
  t.mock.method(console, "error", () => {});
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
}

test("期限內共用結果，過期或刪掉後重新讀取", async (t) => {
  setup(t);
  let reads = 0;
  const load = async () => ++reads;

  assert.equal(await cachedRead(event, "a", 60, load), 1);
  assert.equal(await cachedRead(event, "a", 60, load), 1);
  assert.equal(await cachedRead(event, "b", 60, load), 2);
  t.mock.timers.tick(60_000);
  assert.equal(await cachedRead(event, "a", 60, load), 3);
  await dropCached(event, ["a"]);
  assert.equal(await cachedRead(event, "a", 60, load), 4);
});

test("找不到（null）也會存，不會一直重查", async (t) => {
  setup(t);
  assert.equal(await cachedRead(event, "a", 60, async () => null), null);
  assert.equal(await cachedRead(event, "a", 60, down), null);
});

test("過期後資料庫故障：先用舊資料，而且不會一直重查", async (t) => {
  setup(t);
  await cachedRead(event, "a", 60, async () => "old");
  t.mock.timers.tick(60_000);
  assert.equal(await cachedRead(event, "a", 60, down), "old");

  let reads = 0;
  const load = async () => `new${++reads}`;
  assert.equal(await cachedRead(event, "a", 60, load), "old");
  assert.equal(reads, 0, "30 秒內不再查資料庫");
  t.mock.timers.tick(30_000);
  assert.equal(await cachedRead(event, "a", 60, load), "new1");
});

test("過期後資料庫卡住：等 3 秒就用舊資料", { timeout: 2000 }, async (t) => {
  setup(t);
  await cachedRead(event, "a", 60, async () => "old");
  t.mock.timers.tick(60_000);
  const result = cachedRead(event, "a", 60, hang);
  while (true) {
    const done = await Promise.race([
      result,
      new Promise((resolve) => setImmediate(resolve, "waiting")),
    ]);
    if (done === "old") break;
    t.mock.timers.tick(1000);
  }
});

test("沒有舊資料：卡住或失敗不影響下一個請求", { timeout: 2000 }, async (t) => {
  setup(t);
  void cachedRead(event, "a", 60, hang);
  await assert.rejects(cachedRead(event, "a", 60, down), /down/);
  assert.equal(await cachedRead(event, "a", 60, async () => "ok"), "ok");
});

test("快取本身壞掉時，直接查資料庫", async (t) => {
  setup(t);
  const broken = { match: down, put: down, delete: down };
  Object.assign(globalThis, { caches: { open: async () => broken } });
  assert.equal(await cachedRead(event, "a", 60, async () => "ok"), "ok");
  await dropCached(event, ["a"]);
  Object.assign(globalThis, { caches: { open: down } });
  assert.equal(await cachedRead(event, "a", 60, async () => "ok"), "ok");
});
