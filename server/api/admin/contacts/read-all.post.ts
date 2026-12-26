export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const { error } = await serviceClient(event)
    .from("contact_submissions")
    .update({ is_read: true })
    .eq("is_read", false);
  if (error) throw dbError(error);

  return { success: true };
});
