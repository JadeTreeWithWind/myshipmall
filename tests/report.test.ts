import assert from "node:assert/strict";
import { test } from "node:test";
import { reportMessage } from "../app/utils/report.ts";

const A = { id: "a1", name: "蛋糕" };
const B = { id: "b2", name: "餅乾" };
const blank = (p: typeof A) =>
  `【商品檢舉】\n商品名稱：${p.name}\n商品 ID：${p.id}\n\n問題描述：\n`;

test("檢舉：打過的字都留著，重複按不會多一段", () => {
  assert.equal(reportMessage("", A), blank(A));

  const withDraft = reportMessage("你好", A);
  assert.equal(withDraft, `你好\n\n${blank(A)}`);
  assert.equal(reportMessage(withDraft, A), withDraft);

  const filled = `${withDraft}是假貨`;
  assert.equal(reportMessage(filled, A), filled);
});

test("檢舉另一件商品：沒動過的換掉，動過的留著", () => {
  assert.equal(reportMessage(reportMessage("", A), B), blank(B));
  assert.equal(
    reportMessage(reportMessage("你好", A), B),
    `你好\n\n${blank(B)}`,
  );
  // 不管字打在樣板的哪裡
  for (const [from, to] of [
    ["問題描述：\n", "問題描述：\n是假貨"],
    ["\n\n問題描述", "\n是假貨\n問題描述"],
    ["蛋糕", "蛋糕（是假貨）"],
  ] as const) {
    const typed = reportMessage("", A).replace(from, to);
    assert.equal(
      reportMessage(typed, B),
      `${typed.trim()}\n\n${blank(B)}`,
      typed,
    );
  }
  const ask = "請回覆我的問題描述：";
  assert.equal(reportMessage(ask, A), `${ask}\n\n${blank(A)}`);
});
