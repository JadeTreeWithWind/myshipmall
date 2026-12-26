export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const id = Number(getRouterParam(event, "id"));
  const is_read = (await readBody(event))?.is_read;
  if (!Number.isSafeInteger(id) || typeof is_read !== "boolean") {
    throw createError({ statusCode: 400, message: "參數不正確" });
  }

  const { error } = await serviceClient(event)
    .from("contact_submissions")
    .update({ is_read })
    .eq("id", id);
  if (error) throw dbError(error);

  return { success: true };
});
