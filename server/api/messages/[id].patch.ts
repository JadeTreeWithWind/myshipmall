/** 使用者看過回覆了 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event);

  const id = Number(getRouterParam(event, "id"));
  const repliedAt = (await readBody(event))?.replied_at;
  if (
    !Number.isSafeInteger(id) ||
    typeof repliedAt !== "string" ||
    // Date.parse 連 "2020" 都收，資料庫不收。不能重新格式化，會少掉微秒而對不到
    !/^\d{4}-\d\d-\d\dT[\d:.]{5,15}(Z|[+-]\d\d:\d\d)$/.test(repliedAt) ||
    Number.isNaN(Date.parse(repliedAt))
  ) {
    throw createError({ statusCode: 400, message: "參數不正確" });
  }

  const { data, error } = await serviceClient(event)
    .from("contact_submissions")
    .update({ reply_read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("replied_at", repliedAt) // 管理員剛改過回覆的話，新版還沒看過，不能算已讀
    .or(ownMessagesFilter(user))
    .select("id");
  if (error) throw dbError(error);

  return { updated: data.length > 0 };
});
