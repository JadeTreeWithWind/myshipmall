import assert from "node:assert/strict";
import { test } from "node:test";
import { safeMyshipUrl } from "../app/utils/safeUrl.ts";
import { requireText, toSearchKeyword } from "../server/utils/validate.ts";

test("賣貨便連結：網域和 https 都要對", () => {
  const url = "https://myship.7-11.com.tw/general/detail/GM1";
  assert.equal(safeMyshipUrl(url), url);
  for (const bad of [
    "javascript://myship.7-11.com.tw/%0aalert(1)",
    "http://myship.7-11.com.tw/x",
    "https://myship.7-11.com.tw.evil.com/x",
    "https://myship.7-11.com.tw@evil.com/x",
    "abc",
    "",
    null,
  ]) {
    assert.equal(safeMyshipUrl(bad), null);
  }
});

test("資料庫存不了的字元會先拿掉，不會變成 500", () => {
  assert.equal(requireText(" 你\0好 ", "姓名", 10), "你好");
  assert.equal(toSearchKeyword("\0"), "");
  // 剛好切在 emoji 中間
  assert.ok(toSearchKeyword(`${"a".repeat(49)}😀`).isWellFormed());
});
