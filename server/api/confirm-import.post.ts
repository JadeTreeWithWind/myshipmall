export default defineEventHandler(async (event) => {
  const shopId = await guardImport(event, "confirm-import", 5);

  // 只寫入 server 自己抓的資料，不信任 client 傳來的內容
  const shopData = await loadPreview(event, shopId);
  if (!shopData) {
    throw createError({
      statusCode: 410,
      message: "預覽資料已過期，請重新讀取賣場資料",
    });
  }

  const { data: result, error } = await serviceClient(event).rpc(
    "upsert_shop_with_products",
    { p_data: shopData },
  );
  if (error) throw dbError(error);

  await Promise.all([
    markShopChanged(event, result.shop_id),
    clearPreview(event, shopId),
  ]);

  return {
    success: true,
    shop_id: result.shop_id as string,
    shop_name: shopData.name,
    product_count: result.product_count as number,
  };
});
