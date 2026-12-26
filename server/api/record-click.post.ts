export default defineEventHandler(async (event) => {
  const productId = requireUuid((await readBody(event))?.product_id, "商品 ID");
  const supabase = serviceClient(event);
  const ip = clientIp(event);
  const oneHourAgo = new Date(Date.now() - 3_600_000).toISOString();

  // 商品要存在；同 IP + 同商品，過去 1 小時最多 3 次
  const [product, clicks] = await Promise.all([
    supabase
      .from("products")
      .select("id")
      .eq("id", productId)
      .eq("status", PRODUCT_STATUS.ACTIVE)
      .maybeSingle(),
    supabase
      .from("purchase_clicks")
      .select("id", { count: "exact", head: true })
      .eq("product_id", productId)
      .eq("ip", ip)
      .gte("clicked_at", oneHourAgo),
  ]);
  if (product.error || clicks.error) {
    throw dbError(product.error ?? clicks.error);
  }
  if (!product.data) {
    throw createError({ statusCode: 404, message: "商品不存在" });
  }
  if ((clicks.count ?? 0) >= 3) {
    throw createError({ statusCode: 429, message: "已超過點擊頻率限制" });
  }

  const insert = await supabase
    .from("purchase_clicks")
    .insert({ product_id: productId, ip });
  if (insert.error) throw dbError(insert.error);

  const increment = await supabase.rpc("increment_click_count", {
    p_id: productId,
  });
  if (increment.error) throw dbError(increment.error);

  return { success: true };
});
