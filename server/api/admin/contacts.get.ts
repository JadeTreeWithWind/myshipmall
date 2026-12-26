export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const { data, error } = await serviceClient(event)
    .from("contact_submissions")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw dbError(error);

  return data;
});
