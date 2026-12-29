export function useAdminCheck() {
  const isAdmin = useState<boolean>("auth:is-admin", () => false);
  const { user, getToken } = useAuth();

  async function checkAdmin() {
    isAdmin.value = false;
    const userId = user.value?.id;
    if (!userId) return;
    try {
      const token = await getToken();
      await $fetch("/api/admin/verify", {
        headers: { authorization: `Bearer ${token}` },
      });
      // 等待期間登出或換帳號，結果就不算數
      isAdmin.value = user.value?.id === userId;
    } catch {
      // 不是管理員
    }
  }

  return { isAdmin, checkAdmin };
}
