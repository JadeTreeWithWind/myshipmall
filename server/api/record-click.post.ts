/** 記錄購買點擊；次數限制和計數都在 record_click()（supabase/11_rate_limit.sql） */
export default defineEventHandler(async (event) => {
  const productId = requireUuid((await readBody(event))?.product_id, "商品 ID");

  const { data: result, error } = await serviceClient(event).rpc(
    "record_click",
    { p_id: productId, p_ip: toIpBucket(clientIp(event)) },
  );
  if (error) throw dbError(error);
  if (result === "missing") {
    throw createError({ statusCode: 404, message: "商品不存在" });
  }
  if (result === "limited") {
    throw createError({ statusCode: 429, message: "已超過點擊頻率限制" });
  }

  return { success: true };
});
