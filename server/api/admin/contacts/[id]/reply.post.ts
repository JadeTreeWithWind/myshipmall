export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const id = Number(getRouterParam(event, "id"));
  if (!Number.isSafeInteger(id)) {
    throw createError({ statusCode: 400, message: "參數不正確" });
  }
  const reply = requireText((await readBody(event))?.reply, "回覆", 5000);

  // 改過的回覆要重新算未讀
  const { data, error } = await serviceClient(event)
    .from("contact_submissions")
    .update({
      reply,
      replied_at: new Date().toISOString(),
      reply_read_at: null,
      is_read: true,
    })
    .eq("id", id)
    .select("reply, replied_at, is_read")
    .maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw createError({ statusCode: 404, message: "找不到這則訊息" });

  return data;
});
