import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { cachedRead, markShopChanged } from "../server/utils/sharedCache.ts";
import { fakeCaches } from "./fakeCaches.ts";

const event = { waitUntil: () => {}, context: {} } as never;
const MINUTE = 60_000;
const down = () => Promise.reject(new Error("down"));
const hang = () => new Promise<never>(() => {});

/** 等進行中的非同步工作設好計時器，再把時間往前推 */
async function tickAsync(t: TestContext, ms: number) {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  t.mock.timers.tick(ms);
}

/** 換一個機房：看得到自己存過的資料，看不到別的機房留的變動記號 */
function useOtherColo() {
  const { caches } = globalThis;
  return {
    open: async (name: string) => {
      const store = await caches.open(name);
      return {
        match: async (url: string) =>
          url.includes("changed") ? undefined : store.match(url),
        put: (url: string, res: Response) => store.put(url, res),
      };
    },
  };
}

function setup(t: TestContext) {
  Object.assign(globalThis, fakeCaches());
  t.mock.method(console, "error", () => {});
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.now() });
}

test("期限內共用結果，過期後重新讀取", async (t) => {
  setup(t);
  let reads = 0;
  const load = async () => ++reads;

  assert.equal(await cachedRead(event, "a", 60, load), 1);
  assert.equal(await cachedRead(event, "a", 60, load), 1);
  assert.equal(await cachedRead(event, "b", 60, load), 2);
  t.mock.timers.tick(60_000);
  assert.equal(await cachedRead(event, "a", 60, load), 3);
});

test("找不到（null）也會存，不會一直重查", async (t) => {
  setup(t);
  assert.equal(await cachedRead(event, "a", 60, async () => null), null);
  assert.equal(await cachedRead(event, "a", 600, down), null);
  t.mock.timers.tick(MINUTE);
  const back = await cachedRead(event, "a", 600, async () => "重新上架");
  assert.equal(back, "重新上架", "只存 1 分鐘");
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
  Object.assign(globalThis, { caches: { open: down } });
  assert.equal(await cachedRead(event, "a", 60, async () => "ok"), "ok");
});

/** 有 KV 的請求；mode 可以切換成故障或卡住 */
function withKv() {
  const data = new Map<string, string>();
  const kv = { mode: "ok", reads: 0 };
  const run = async <T>(work: () => T) => {
    if (kv.mode === "hang") return hang();
    if (kv.mode === "limit") throw new Error("KV limit exceeded");
    return work();
  };
  const SCRAPE_CACHE = {
    get: (key: string) => {
      kv.reads++;
      return run(() => data.get(key) ?? null);
    },
    put: (key: string, value: string) => run(() => void data.set(key, value)),
  };
  const kvEvent = {
    waitUntil: () => {},
    context: { cloudflare: { env: { SCRAPE_CACHE } } },
  } as never;
  let reads = 0;
  const read = () =>
    cachedRead(
      kvEvent,
      "product",
      600,
      async () => ++reads,
      () => "SHOP",
    );
  return { kv, kvEvent, read };
}

test("商城沒變動：最多用 6 小時；變動後約 1 分鐘重新讀取", async (t) => {
  setup(t);
  const { kv, kvEvent, read } = withKv();
  assert.equal(await read(), 1);
  assert.equal(await read(), 1);
  assert.equal(kv.reads, 0, "剛讀的不必檢查");

  t.mock.timers.tick(5 * 60 * MINUTE);
  assert.equal(await read(), 1);
  await markShopChanged(kvEvent, "shop");
  Object.assign(globalThis, { caches: useOtherColo() }); // 別的機房只看得到 KV
  t.mock.timers.tick(MINUTE);
  assert.equal(await read(), 2);

  t.mock.timers.tick(5 * 60 * MINUTE);
  assert.equal(await read(), 2, "重讀後不會一直重查");
  t.mock.timers.tick(60 * MINUTE);
  assert.equal(await read(), 3, "滿 6 小時");
});

test("和變動同時讀到的資料，之後會再讀一次", async (t) => {
  setup(t);
  const { kvEvent, read } = withKv();
  assert.equal(await read(), 1);
  t.mock.timers.tick(1000);
  await markShopChanged(kvEvent, "shop");
  t.mock.timers.tick(MINUTE);
  assert.equal(await read(), 2);
});

test("同一個機房：變動後馬上重讀，同時的請求也拿到新資料", async (t) => {
  setup(t);
  const { kv, kvEvent, read } = withKv();
  kv.mode = "limit"; // KV 寫不進去也一樣
  assert.equal(await read(), 1);
  t.mock.timers.tick(3000);
  await markShopChanged(kvEvent, "shop");
  const [a, b] = await Promise.all([read(), read()]);
  assert.ok(a > 1 && b > 1, `${a}, ${b}`);
});

test("慢的更新：先回舊資料，並交給 waitUntil 存起來", async (t) => {
  setup(t);
  const pending: Promise<unknown>[] = [];
  const slowEvent = {
    context: {},
    waitUntil: (work: Promise<unknown>) => pending.push(work),
  } as never;
  await cachedRead(event, "a", 60, async () => "old");
  t.mock.timers.tick(MINUTE);
  let finish = (_value: string) => {};
  const slow = () => new Promise<string>((resolve) => (finish = resolve));
  const result = cachedRead(slowEvent, "a", 60, slow);
  await tickAsync(t, 3000);
  assert.equal(await result, "old");
  finish("new");
  await Promise.all(pending);
  assert.equal(await cachedRead(event, "a", 60, down), "new");
});

test("寫入 KV 卡住：最多等 3 秒", { timeout: 2000 }, async (t) => {
  setup(t);
  const { kv, kvEvent } = withKv();
  kv.mode = "hang";
  const work = markShopChanged(kvEvent, "shop");
  await tickAsync(t, 3000);
  await work;
});

test("KV 超過額度：退回 10 分鐘更新一次，寫入失敗也不出錯", async (t) => {
  setup(t);
  const { kv, kvEvent, read } = withKv();
  kv.mode = "limit";
  assert.equal(await read(), 1);
  t.mock.timers.tick(9 * MINUTE);
  assert.equal(await read(), 1);
  t.mock.timers.tick(MINUTE);
  assert.equal(await read(), 2);
  await markShopChanged(kvEvent, "shop");
});

test("KV 卡住：等 1 秒就退回", { timeout: 2000 }, async (t) => {
  setup(t);
  const { kv, read } = withKv();
  assert.equal(await read(), 1);
  t.mock.timers.tick(5 * MINUTE);
  kv.mode = "hang";
  const result = read();
  await tickAsync(t, 1000);
  assert.equal(await result, 1);
});
