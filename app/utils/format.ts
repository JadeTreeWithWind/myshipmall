/** 資料超過幾天沒更新就提醒買家 */
export const STALE_DAYS = 30;

/**
 * 日期；固定台灣時區，伺服器（UTC）和瀏覽器才會顯示同一天
 * @param iso ISO 時間字串
 * @returns 例如「2026年3月25日」，沒有值時為空字串
 */
export function formatDate(iso: string | null | undefined) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("zh-TW", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Taipei",
  });
}

/**
 * 日期加時間（台灣時區）
 * @param iso ISO 時間字串
 * @returns 例如「2026/03/25 下午03:10」
 */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Taipei",
  });

/**
 * 金額加上千分位
 * @param amount 金額
 * @returns 例如「1,280」，沒有值時為空字串
 */
export const formatPrice = (amount: number | null | undefined) =>
  amount?.toLocaleString("zh-TW") ?? "";

/**
 * 距離現在幾天
 * @param iso ISO 時間字串
 * @returns 無條件捨去的天數，沒有值時為 0
 */
export const daysSince = (iso: string | null | undefined) =>
  iso
    ? Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000))
    : 0;

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&amp;": "&",
};

/**
 * 移除 HTML 標籤並還原常見的跳脫字元，只留文字。
 * 結果可能含有 <，只能當文字用，不能放進 v-html
 * @param html HTML 字串
 * @returns 純文字
 */
export const stripHtml = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:nbsp|lt|gt|quot|#39|amp);/g, (entity) => ENTITIES[entity]!);

/**
 * 給搜尋結果和分享預覽用的摘要，最多 150 字；不會切出亂碼，但組合 emoji（例如全家福）可能只剩一部分
 * @param html HTML 字串
 * @returns 純文字
 */
export const toSummary = (html: string) =>
  [...stripHtml(html)].slice(0, 150).join("");
