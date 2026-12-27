import type { User } from "@supabase/supabase-js";

export function useAuth() {
  const user = useState<User | null>("auth:user", () => null);
  /** 已確認過有沒有登入；在這之前 user 是 null 不代表未登入 */
  const ready = useState("auth:ready", () => false);
  const supabase = useSupabase();
  const { saveContactDraft } = useContact();

  /**
   * 初始化：讀取現有 session，並監聽後續 auth 狀態變更。
   * 只在 app.vue 的 onMounted 呼叫一次。
   * @returns {() => void} 呼叫後可取消 auth 狀態監聽，避免 memory leak
   */
  async function init(): Promise<() => void> {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();
    user.value = session?.user ?? null;
    ready.value = true;
    // 有 error 可能只是沒網路，不算登出
    if (!session && !error) stopPush();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      user.value = session?.user ?? null;
      if (event === "SIGNED_OUT") stopPush();
    });

    return () => subscription.unsubscribe();
  }

  /** 登出後裝置可能換人用，不能再收到這個帳號的通知；在別處登出或過期也算 */
  async function stopPush() {
    const subscription = await getPushSubscription().catch(() => null);
    await subscription?.unsubscribe().catch(() => {});
  }

  async function signIn() {
    saveContactDraft();
    localStorage.setItem(
      "auth:redirect",
      window.location.pathname + window.location.search,
    );
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  async function signOut() {
    // 只登出這台；預設會連其他裝置一起登出，那邊的通知也會跟著關掉
    await supabase.auth.signOut({ scope: "local" });
  }

  /** 取得 JWT token，用於 API 呼叫的 Authorization header */
  async function getToken(): Promise<string | null> {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  }

  return { user, ready, init, signIn, signOut, getToken };
}
