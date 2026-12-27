let lastReport = "";

/**
 * 按「檢舉此商品」時，聯絡表單要填的內容
 * @param draft 表單裡現有的文字，使用者打過的字一律保留
 * @param product 要檢舉的商品
 * @returns 新的表單內容
 */
export function reportMessage(
  draft: string,
  product: { id: string; name: string },
) {
  const idLine = `商品 ID：${product.id}`;
  if (draft.includes(idLine)) return draft; // 同一件商品再按一次
  // 上一件商品的檢舉一個字都沒動過，直接換成這一件
  const kept =
    lastReport && draft.endsWith(lastReport)
      ? draft.slice(0, -lastReport.length)
      : draft;
  lastReport = `【商品檢舉】\n商品名稱：${product.name}\n${idLine}\n\n問題描述：\n`;
  return [kept.trim(), lastReport].filter(Boolean).join("\n\n");
}
