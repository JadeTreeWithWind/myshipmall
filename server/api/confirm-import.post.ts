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

  const supabase = serviceClient(event);
  const { data: result, error } = await supabase.rpc(
    "upsert_shop_with_products",
    {
      p_data: shopData,
    },
  );
  if (error) throw dbError(error);

  const { data: shop, error: shopError } = await supabase
    .from("shops")
    .select("id")
    .eq("external_id", shopData.external_id)
    .single();
  if (shopError) throw dbError(shopError);

  await scrapeCache.delete(cacheKey);

  return {
    success: true,
    shop_id: shop.id as string,
    shop_name: shopData.name,
    product_count: (result?.product_count ??
      shopData.products.length) as number,
  };
});
