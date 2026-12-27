const STORAGE_KEY = "recent-searches";
const MAX_COUNT = 8;

/**
 * 最近搜尋過的關鍵字，只存在這台裝置的瀏覽器，不會傳到伺服器
 * @returns 清單（新的在前），以及讀取、加入、清除的函式
 */
export function useRecentSearches() {
  const recentSearches = ref<string[]>([]);

  function loadRecent() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
      recentSearches.value = Array.isArray(saved)
        ? saved.filter((q) => typeof q === "string").slice(0, MAX_COUNT)
        : [];
    } catch {
      recentSearches.value = []; // 瀏覽器禁用儲存空間或內容損壞
    }
  }

  function addRecent(q: string) {
    loadRecent(); // 其他分頁可能也加過
    recentSearches.value = [
      q,
      ...recentSearches.value.filter((r) => r !== q),
    ].slice(0, MAX_COUNT);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recentSearches.value));
    } catch {
      // 存不進去就只是不記得，不該擋住搜尋
    }
  }

  function clearRecent() {
    recentSearches.value = [];
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // 禁用儲存空間時本來就沒有紀錄
    }
  }

  return { recentSearches, loadRecent, addRecent, clearRecent };
}
