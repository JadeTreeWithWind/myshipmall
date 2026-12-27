import type { User } from "@supabase/supabase-js";

/**
 * Google 驗證過的 Email。只有它能證明身分：
 * 用密碼註冊的帳號可以填別人的 Email，不能拿來判斷權限
 * @param user 登入中的使用者（來自 requireUser）
 * @returns 小寫的 Email，沒有時為 null
 */
export function googleEmail(user: Pick<User, "identities">): string | null {
  const google = user.identities?.find((i) => i.provider === "google");
  const email = google?.identity_data?.email_verified
    ? google.identity_data.email
    : null;
  return typeof email === "string" && email ? email.toLowerCase() : null;
}

/**
 * 「我的訊息」的範圍：登入時留的，加上未登入但 Email 相同的
 * 只認 Google 驗證過的 Email，否則註冊別人的 Email 就能看到對方的訊息。
 * @param user 登入中的使用者（來自 requireUser）
 * @returns 給 supabase `.or()` 用的條件
 */
export function ownMessagesFilter(user: Pick<User, "id" | "identities">) {
  const email = googleEmail(user);
  const own = `user_id.eq.${user.id}`;
  if (!email) return own;

  // Email 可能含逗號或引號，要跳脫才不會變成別的條件
  const quoted = `"${email.replace(/[\\"]/g, "\\$&")}"`;
  return `${own},and(user_id.is.null,email.eq.${quoted})`;
}
