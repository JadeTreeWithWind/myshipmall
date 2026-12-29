import assert from "node:assert/strict";
import { test } from "node:test";
import { useSanitize } from "../app/composables/useSanitize.ts";
import { stripHtml, toSummary } from "../app/utils/format.ts";

const { sanitize } = useSanitize();

test("外部連結一定有安全的 rel，賣家自己寫的不算", () => {
  assert.equal(
    sanitize('<a href="https://x.com" rel="opener" onclick="x()">點</a>'),
    '<a rel="noopener noreferrer nofollow ugc" href="https://x.com">點</a>',
  );
});

test("圖片延後載入，危險內容會被移除", () => {
  assert.equal(
    sanitize('<img src="https://x.com/a.jpg" onerror="x()">'),
    '<img loading="lazy" src="https://x.com/a.jpg">',
  );
  assert.equal(sanitize("<p>好<script>alert(1)</script></p>"), "<p>好</p>");
  assert.equal(sanitize("<constructor>x</constructor>"), "x");
  assert.doesNotMatch(
    sanitize('<a href="javascript:alert(1)">x</a>'),
    /javascript/,
  );
});

test("純文字會還原跳脫字元，而且只還原一次", () => {
  assert.equal(stripHtml("<p>A&nbsp;&amp;&nbsp;B</p>"), "A & B");
  assert.equal(stripHtml("&amp;lt;"), "&lt;");
});

test("摘要剛好切在 emoji 時，不會留下半個字元", () => {
  const summary = toSummary("字".repeat(149) + "🧸🧸");
  assert.equal(summary, "字".repeat(149) + "🧸");
  assert.ok(summary.isWellFormed());
});
