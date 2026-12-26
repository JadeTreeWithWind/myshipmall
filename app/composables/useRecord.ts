import type { PostgrestError } from "@supabase/supabase-js";

/**
 * 讀取單筆資料；SSR 時找不到回 404、查詢失敗回 503，
 * 避免搜尋引擎把錯誤頁當成正常頁面收錄。
 * @param key useAsyncData 的 key
 * @param query 執行 Supabase 查詢的函式
 * @returns useAsyncData 的結果，data 為單筆資料或 null
 */
export function useRecord<
  R extends { data: unknown; error: PostgrestError | null },
>(key: string, query: () => PromiseLike<R>) {
  type Row = NonNullable<R["data"]>;
  const event = useRequestEvent();

  const result = useAsyncData(key, async () => {
    const { data, error } = await query();
    const isInvalidId = error?.code === "22P02"; // 網址中的 ID 不是 uuid
    if (error && !isInvalidId) {
      if (event) setResponseStatus(event, 503);
      throw error;
    }
    if (!data && event) setResponseStatus(event, 404);
    return data;
  });

  return { ...result, data: result.data as Ref<Row | null | undefined> };
}
