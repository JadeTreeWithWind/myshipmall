/** 評論總數與平均分；列表是分頁載入的，前端沒辦法自己算 */
export default defineEventHandler(async (event) => {
  const product_id = requireUuid(
    getRouterParam(event, "product_id"),
    "商品 ID",
  );
  // ponytail: 平均只算最新 1000 則（Supabase 單次上限），超過再改成 SQL 的 avg()
  const { data, count, error } = await serviceClient(event)
    .from("reviews")
    .select("rating", { count: "exact" })
    .eq("product_id", product_id)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw dbError(error);

  const total = data.reduce((sum, { rating }) => sum + rating, 0);
  return { count: count ?? 0, average: total / (data.length || 1) };
});
