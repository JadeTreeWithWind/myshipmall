/** 記住這台裝置，管理員回覆時通知它 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event);

  const endpoint = parsePushEndpoint((await readBody(event))?.endpoint);
  if (!endpoint) {
    throw createError({ statusCode: 400, message: "不支援這個瀏覽器的通知" });
  }

  // 每次打開訊息頁都會補登記，上限不能太低
  await checkRateLimit(event, "push", 60);

  // 少了私鑰就發不出通知，不能讓使用者以為開好了
  if (!useRuntimeConfig(event).vapidPrivateKey) {
    console.error("VAPID private key 未設定");
    throw createError({ statusCode: 503, message: "通知功能暫時無法使用" });
  }

  // 同一台裝置換帳號時，改通知新的帳號
  const { error } = await serviceClient(event)
    .from("push_subscriptions")
    .upsert({ endpoint, user_id: user.id, email: googleEmail(user) });
  if (error) throw dbError(error);

  return { success: true };
});
