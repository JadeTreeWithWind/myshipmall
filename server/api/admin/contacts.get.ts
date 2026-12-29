export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  // ponytail: 只給最近 1000 則（Supabase 單次上限），超過再做分頁
  const { data, error } = await serviceClient(event)
    .from("contact_submissions")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw dbError(error);

  return data;
});
