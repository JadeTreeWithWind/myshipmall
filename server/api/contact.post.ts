export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  // 有帶 token 就一定要有效，不能默默變成未登入的訊息
  const user = getRequestHeader(event, "authorization")
    ? await requireUser(event)
    : null;
  const row = {
    user_id: user?.id ?? null,
    name: requireText(body?.name, "姓名", 100),
    // 已登入一律用帳號的 Email，不採用前端傳來的
    email: requireText(
      user ? user.email : body?.email,
      "Email",
      254,
    ).toLowerCase(),
    subject: requireText(body?.subject, "主旨", 200),
    message: requireText(body?.message, "訊息", 5000),
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
    throw createError({ statusCode: 400, message: "Email 格式不正確" });
  }

  await checkRateLimit(event, "contact", 5);

  const { error } = await serviceClient(event)
    .from("contact_submissions")
    .insert(row);
  if (error) throw dbError(error);

  return { success: true };
});
