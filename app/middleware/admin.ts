export default defineNuxtRouteMiddleware(async () => {
  if (import.meta.server) return;

  const { getToken } = useAuth();

  // 不看 user：重新整理時它可能還是 null，但 session 已存在
  const token = await getToken();

  if (!token) return navigateTo("/");

  try {
    await $fetch("/api/admin/verify", {
      headers: { authorization: `Bearer ${token}` },
    });
  } catch {
    return navigateTo("/");
  }
});
