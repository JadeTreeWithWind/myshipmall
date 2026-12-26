export default defineEventHandler(async (event) => {
  const product_id = requireUuid(
    getRouterParam(event, "product_id"),
    "商品 ID",
  );
  const query = getQuery(event);
  const limit = toInt(query.limit, PAGE_SIZE, 1, 100);
  const offset = toInt(query.offset, 0, 0, 100_000);

  const { data, error } = await serviceClient(event)
    .from("reviews")
    .select("id, rating, content, created_at, user_name, user_avatar")
    .eq("product_id", product_id)
    .order("created_at", { ascending: false })
    .order("id")
    .range(offset, offset + limit - 1);
  if (error) throw dbError(error);

  return data;
});
