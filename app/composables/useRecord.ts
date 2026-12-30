/**
 * 讀取單筆資料；SSR 時找不到回 404、查詢失敗回 503，
 * 避免搜尋引擎把錯誤頁當成正常頁面收錄。
 * @param key useAsyncData 的 key
 * @param api API 路徑
 * @param id 網址中的 ID
 * @returns useAsyncData 的結果，data 為單筆資料，找不到時是 null
 */
export function useRecord<T>(key: string, api: string, id: string) {
  const requestFetch = useRequestFetch();
  const event = useRequestEvent();

  const result = useAsyncData(key, async () => {
    // 不像 uuid 就不查：/product/random 會打到 /api/products/random，那是別的 API
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      if (event) setResponseStatus(event, 404);
      return null;
    }
    try {
      return (await requestFetch(`${api}/${id}`)) as T;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      const isMissing = status === 404 || status === 400;
      if (event) setResponseStatus(event, isMissing ? 404 : 503);
      if (isMissing) return null;
      throw error;
    }
  });

  return { ...result, data: result.data as Ref<T | null | undefined> };
}
