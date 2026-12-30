/**
 * 讀取單筆資料；SSR 時找不到回 404、查詢失敗回 503，
 * 避免搜尋引擎把錯誤頁當成正常頁面收錄。
 * @param key useAsyncData 的 key
 * @param url API 路徑
 * @returns useAsyncData 的結果，data 為單筆資料，找不到時是 null
 */
export function useRecord<T>(key: string, url: string) {
  const event = useRequestEvent();

  const result = useAsyncData(key, async () => {
    try {
      return (await $fetch(url)) as T;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      // 400：網址中的 ID 不是 uuid
      const isMissing = status === 404 || status === 400;
      if (event) setResponseStatus(event, isMissing ? 404 : 503);
      if (isMissing) return null;
      throw error;
    }
  });

  return { ...result, data: result.data as Ref<T | null | undefined> };
}
