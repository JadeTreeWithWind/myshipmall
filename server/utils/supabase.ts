import { createClient } from "@supabase/supabase-js";
import type { H3Event } from "h3";

/** 使用 secret key 的 client（繞過 RLS），只能在 server 使用 */
export function serviceClient(event: H3Event) {
  const config = useRuntimeConfig(event);
  return createClient(config.public.supabaseUrl, config.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** 詳細錯誤只留在 server log，不回傳給使用者 */
export function dbError(error: unknown) {
  console.error("[db]", error);
  return createError({
    statusCode: 500,
    message: "系統忙碌中，請稍後再試",
  });
}

/** 驗證 JWT，回傳登入中的使用者 */
export async function requireUser(event: H3Event) {
  const token = getRequestHeader(event, "authorization")
    ?.replace(/^Bearer /i, "")
    .trim();
  if (!token) throw createError({ statusCode: 401, message: "請先登入" });

  const {
    data: { user },
    error,
  } = await serviceClient(event).auth.getUser(token);
  // 驗證服務連不上、故障或太忙（429），不能說成登入失效
  const status = error?.status ?? 0;
  if (error && (status < 400 || status === 429 || status >= 500)) {
    throw dbError(error);
  }
  if (error || !user) {
    throw createError({ statusCode: 401, message: "登入已失效，請重新登入" });
  }
  return user;
}

/** 驗證管理員；adminEmail 沒設定時一律拒絕 */
export async function requireAdmin(event: H3Event) {
  const user = await requireUser(event);
  const { adminEmail } = useRuntimeConfig(event);
  if (!adminEmail || googleEmail(user) !== adminEmail.toLowerCase()) {
    throw createError({ statusCode: 403, message: "無權限" });
  }
}
