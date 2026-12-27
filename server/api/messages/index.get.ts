export default defineEventHandler(async (event) => {
  const user = await requireUser(event);

  // ponytail: 只給最近 100 則，真的有人超過再做分頁
  const { data, error } = await serviceClient(event)
    .from("contact_submissions")
    .select(
      "id, user_id, subject, message, created_at, reply, replied_at, reply_read_at",
    )
    .or(ownMessagesFilter(user))
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw dbError(error);

  setResponseHeader(event, "Cache-Control", "private, no-store");
  return data.map(({ user_id, ...m }) => ({ ...m, anonymous: !user_id }));
});
