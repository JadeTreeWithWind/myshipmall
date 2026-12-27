/**
 * 把結果暫存在伺服器記憶體，過期後重新讀取。
 *
 * 不用 Nitro 的 defineCachedFunction：它會讓多個請求共用進行中的查詢。
 * Cloudflare Workers 的請求中斷後，那個查詢永遠不會結束，之後的請求會一直失敗。
 *
 * @param maxAgeSeconds 結果保留幾秒
 * @returns `(key, load)`：有未過期的結果就直接回傳，否則執行 `load` 並存起來；失敗不會存
 *
 * ponytail: 過期瞬間的同時請求會各查一次；流量大到有影響時改用 KV
 */
export function createMemoryCache<T>(maxAgeSeconds: number) {
  const entries = new Map<string, { value: T; expiresAt: number }>();

  return async (key: string, load: () => Promise<T>): Promise<T> => {
    const cached = entries.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    const value = await load();
    entries.set(key, { value, expiresAt: Date.now() + maxAgeSeconds * 1000 });
    return value;
  };
}
