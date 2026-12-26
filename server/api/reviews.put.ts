export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const { product_id, rating, content } = parseReview(await readBody(event));
  await checkRateLimit(event, "reviews", 20);

  // 只能更新自己的評論
  const { data, error } = await serviceClient(event)
    .from("reviews")
    .update({ rating, content })
    .eq("product_id", product_id)
    .eq("user_id", user.id)
    .select()
    .maybeSingle();

  if (error) throw dbError(error);
  if (!data) throw createError({ statusCode: 404, message: "找不到您的評論" });

  return data;
});
