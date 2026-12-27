import assert from "node:assert/strict";
import { test } from "node:test";
import { pickRandom } from "../server/utils/pickRandom.ts";

test("隨機抽選：不重複、不超過清單長度、不動到快取的清單", () => {
  const pool = [1, 2, 3, 4, 5];
  for (let i = 0; i < 100; i++) {
    const picked = pickRandom(pool, 3);
    assert.equal(new Set(picked).size, 3);
    assert.ok(picked.every((n) => pool.includes(n)));
  }
  assert.deepEqual(pickRandom(pool, 99).sort(), pool);
  assert.deepEqual(pickRandom([], 3), []);
  assert.deepEqual(pool, [1, 2, 3, 4, 5]);
});
