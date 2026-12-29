import assert from "node:assert/strict";
import { test } from "node:test";
import { safeMyshipUrl } from "../app/utils/safeUrl.ts";
import { toIpBucket } from "../server/utils/guard.ts";
import {
  requireSellerPermission,
  requireText,
  toSearchKeyword,
} from "../server/utils/validate.ts";

test("次數限制：IPv6 換後半段仍算同一個人，換網段才是別人", () => {
  assert.equal(toIpBucket("203.0.113.7"), "203.0.113.7");
  assert.equal(toIpBucket("unknown"), "unknown");
  assert.equal(toIpBucket("::ffff:203.0.113.7"), "::ffff:203.0.113.7");

  const home = toIpBucket("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
  assert.equal(home, "2001:db8:1:2");
  assert.equal(toIpBucket("2001:db8:1:2::9"), home);
  assert.equal(toIpBucket("2001:0db8:0001:0002::"), home);
  assert.notEqual(toIpBucket("2001:db8:1:3::9"), home);
  assert.equal(toIpBucket("2001:db8::1"), "2001:db8:0:0");
  assert.equal(toIpBucket("::1"), "0:0:0:0");
});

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

test("匯入：沒有確認賣家同意就擋下", () => {
  // Nitro 裡是自動匯入的
  Object.assign(globalThis, {
    createError: (e: object) => Object.assign(new Error(), e),
  });
  assert.doesNotThrow(() => requireSellerPermission(true));
  for (const value of [undefined, false, "true", 1]) {
    assert.throws(() => requireSellerPermission(value), { statusCode: 400 });
  }
});
