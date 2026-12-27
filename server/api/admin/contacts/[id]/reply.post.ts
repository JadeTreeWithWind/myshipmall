export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const id = Number(getRouterParam(event, "id"));
  if (!Number.isSafeInteger(id)) {
    throw createError({ statusCode: 400, message: "參數不正確" });
  }
  const reply = requireText((await readBody(event))?.reply, "回覆", 5000);

  const db = serviceClient(event);
  const { data: before, error: readError } = await db
    .from("contact_submissions")
    .select("replied_at")
    .eq("id", id)
    .maybeSingle();
  if (readError) throw dbError(readError);

  // 改過的回覆要重新算未讀
  const { data, error } = await db
    .from("contact_submissions")
    .update({
      reply,
      replied_at: new Date().toISOString(),
      reply_read_at: null,
      is_read: true,
    })
    .eq("id", id)
    .select("reply, replied_at, is_read, user_id, email")
    .maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw createError({ statusCode: 404, message: "找不到這則訊息" });

  const { user_id, email, ...result } = data;
  // 只有第一次回覆才通知，改錯字不再吵對方；waitUntil 是不讓管理員等
  if (!before?.replied_at) {
    event.waitUntil(sendReplyPush(event, { user_id, email }));
  }
  return result;
});
