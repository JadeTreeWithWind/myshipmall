export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const row = {
    name: requireText(body?.name, "姓名", 100),
    email: requireText(body?.email, "Email", 254),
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
