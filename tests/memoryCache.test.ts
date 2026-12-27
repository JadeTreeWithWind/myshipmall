import assert from "node:assert/strict";
import { test } from "node:test";
import { createMemoryCache } from "../server/utils/memoryCache.ts";

test("期限內共用結果，過期後重新讀取", async (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const cached = createMemoryCache<number>(60);
  let reads = 0;
  const load = async () => ++reads;

  assert.equal(await cached("a", load), 1);
  assert.equal(await cached("a", load), 1);
  assert.equal(await cached("b", load), 2);
  t.mock.timers.tick(60_000);
  assert.equal(await cached("a", load), 3);
});

test("前一個查詢卡住或失敗，不影響下一個請求", { timeout: 2000 }, async () => {
  const cached = createMemoryCache<string>(60);
  void cached("a", () => new Promise(() => {}));
  await assert.rejects(cached("a", () => Promise.reject(new Error("down"))));
  assert.equal(await cached("a", async () => "ok"), "ok");
});
