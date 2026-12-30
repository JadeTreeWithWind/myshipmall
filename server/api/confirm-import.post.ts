import type { ShopData } from "../utils/types";

export default defineEventHandler(async (event) => {
  const { scrapeCache, cacheKey } = await guardImport(
    event,
    "confirm-import",
    5,
  );

  // 只寫入 server 自己抓的資料，不信任 client 傳來的內容
  const cached = await scrapeCache.get(cacheKey);
  if (!cached) {
    throw createError({
      statusCode: 410,
      message: "預覽資料已過期，請重新讀取賣場資料",
    });
  }
  const shopData: ShopData = JSON.parse(cached);

  const { data: result, error } = await serviceClient(event).rpc(
    "upsert_shop_with_products",
    { p_data: shopData },
  );
  if (error) throw dbError(error);

  await scrapeCache.delete(cacheKey);

  // 匯入的人會馬上去看商城頁，不能還是舊的
  const sorts = Object.keys(PRODUCT_SORTS) as ProductSort[];
  await dropCached(event, [
    shopCacheKey(result.shop_id),
    ...sorts.map((sort) => shopProductsCacheKey(result.shop_id, sort)),
  ]);

  return {
    success: true,
    shop_id: result.shop_id as string,
    shop_name: shopData.name,
    product_count: result.product_count as number,
  };
});
