import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { ARTICLES } from "../shared/utils/articles.ts";

test("文章清單和文章頁一一對應，站內文章連結都存在", () => {
  const dir = "app/pages/articles/";
  const files = readdirSync(dir).filter((f) => f !== "index.vue");
  const slugs = new Set<string>(ARTICLES.map((a) => a.slug));
  assert.deepEqual(files.sort(), [...slugs].map((s) => `${s}.vue`).sort());

  for (const file of files) {
    const html = readFileSync(dir + file, "utf8");
    assert.ok(html.includes(`<ArticlePage slug="${file.slice(0, -4)}">`), file);
    for (const [, slug] of html.matchAll(/"\/articles\/([\w-]+)"/g))
      assert.ok(slugs.has(slug!), `${file} 連到不存在的文章 ${slug}`);
  }
});
