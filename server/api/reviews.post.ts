export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const review = parseReview(await readBody(event));
  await checkRateLimit(event, "reviews", 20);

  // user_metadata 使用者可以自己改，所以限制長度，頭像也只收 Google 的網址
  const meta = user.user_metadata ?? {};
  const avatar = String(meta.avatar_url ?? meta.picture ?? "").slice(0, 500);

  const { data, error } = await serviceClient(event)
    .from("reviews")
    .insert({
      ...review,
      user_id: user.id,
      user_name: cleanText(
        String(meta.full_name ?? meta.name ?? "匿名").slice(0, 50),
      ),
      user_avatar: /^https:\/\/[\w-]+\.googleusercontent\.com\//.test(avatar)
        ? avatar
        : null,
    })
    .select("*, products(shop_id)")
    .single();

  // unique(product_id, user_id) 衝突
  if (error?.code === "23505") {
    throw createError({
      statusCode: 409,
      message: "您已評論過此商品，如需修改請使用編輯功能",
    });
  }
  // 外鍵對不到：商品已被刪除
  if (error?.code === "23503") {
    throw createError({ statusCode: 404, message: "商品不存在" });
  }
  if (error) throw dbError(error);

  // 商品頁存著評論數，是 0 時不會載入評論
  const { products, ...saved } = data;
  await markShopChanged(event, products.shop_id);

  return saved;
});
