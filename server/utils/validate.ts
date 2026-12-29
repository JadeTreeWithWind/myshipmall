const badRequest = (message: string) =>
  createError({ statusCode: 400, message });

/**
 * 拿掉資料庫存不了的字元（NUL、被切一半的 emoji），否則會變成 500
 * @param text 使用者輸入
 * @returns 可以存進資料庫的文字
 */
export const cleanText = (text: string) =>
  text.replaceAll("\0", "").toWellFormed();

/**
 * 必填文字：去頭尾空白，並限制長度
 * @param value 使用者輸入
 * @param label 錯誤訊息用的欄位名稱
 * @param max 最多字數
 * @returns 整理後的文字，不合格時丟出 400
 */
export function requireText(value: unknown, label: string, max: number) {
  const text = typeof value === "string" ? cleanText(value).trim() : "";
  if (!text) throw badRequest(`${label}為必填`);
  if (text.length > max) throw badRequest(`${label}不可超過 ${max} 字`);
  return text;
}

/**
 * 匯入前要確認是賣家本人或已取得賣家同意
 * @param value 前端勾選的結果，不是 true 時丟出 400
 */
export function requireSellerPermission(value: unknown) {
  if (value !== true) {
    throw badRequest(
      "請先勾選「我是這個賣場的賣家，或已取得賣家同意」。沒看到的話，請重新整理頁面",
    );
  }
}

/**
 * 必填 UUID，擋掉格式錯誤的 ID 才不會送進資料庫
 * @param value 使用者輸入
 * @param label 錯誤訊息用的欄位名稱
 * @returns 原本的 UUID，不合格時丟出 400
 */
export function requireUuid(value: unknown, label: string) {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
  ) {
    throw badRequest(`${label} 格式不正確`);
  }
  return value;
}

/**
 * 搜尋關鍵字：會影響 PostgREST 語法的字元換成 _（比對任一字元），原文仍找得到
 * @param value 使用者輸入
 * @returns 可以安全放進 ilike 的文字，最多 50 字
 */
export const toSearchKeyword = (value: unknown) =>
  cleanText(
    String(value ?? "")
      .trim()
      .slice(0, 50),
  ).replace(/[%*,()"\\]/g, "_");

/**
 * query 數字：無效時用預設值，並夾在 min～max 之間
 * @param value 使用者輸入
 * @param fallback 預設值
 * @param min 最小值
 * @param max 最大值
 * @returns 範圍內的整數
 */
export function toInt(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  const n = Math.trunc(Number(value ?? fallback));
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback;
}

/**
 * 評論 body（新增與編輯共用）
 * @param body 未驗證的 request body
 * @returns 驗證過的評論，不合格時丟出 400
 */
export function parseReview(
  body: Partial<Record<"product_id" | "rating" | "content", unknown>> | null,
) {
  const rating = Number.isInteger(body?.rating) ? (body!.rating as number) : 0;
  if (rating < 1 || rating > 5) {
    throw badRequest("評分需為 1～5 的整數");
  }
  return {
    product_id: requireUuid(body?.product_id, "商品 ID"),
    rating,
    content: requireText(body?.content, "評論內容", 500),
  };
}
