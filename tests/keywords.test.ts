import assert from "node:assert/strict";
import { test } from "node:test";
import { rankKeywords } from "../server/utils/keywords.ts";

test("熱門關鍵字：依點擊量排序，不是依商品數，沒商品的不出現", () => {
  // hot_score = 時間 + ln(點擊數)：蛋糕 1 件 100 次，餅乾 3 件各 2 次
  const products = [
    { name: "巴斯克蛋糕", hot_score: 480 + Math.log(100) },
    ...["軟餅乾", "餅乾禮盒", "曲奇餅乾"].map((name) => ({
      name,
      hot_score: 480 + Math.log(2),
    })),
  ];
  assert.deepEqual(rankKeywords(products, ["餅乾", "布丁", "蛋糕"]), [
    "蛋糕",
    "餅乾",
  ]);
  assert.deepEqual(rankKeywords([], ["蛋糕"]), []);
});
