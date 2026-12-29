export type MyMessage = {
  id: number;
  subject: string;
  message: string;
  created_at: string;
  reply: string | null;
  replied_at: string | null;
  reply_read_at: string | null;
  /** 未登入時留的，靠 Email 對應到這個帳號 */
  anonymous: boolean;
};

let version = 0; // 只在瀏覽器用；較慢回來的舊結果要丟掉

/**
 * 自己的聯絡訊息（訊息頁與選單紅點共用）
 * @returns 訊息（null = 還沒載入）、未讀回覆數、載入與標為已讀
 */
export function useMessages() {
  const messages = useState<MyMessage[] | null>("my-messages", () => null);
  const failed = useState("my-messages:failed", () => false);
  const { user, getToken } = useAuth();

  const unreadReplies = computed(
    () => messages.value?.filter(isUnreadReply).length ?? 0,
  );

  async function loadMessages() {
    const userId = user.value?.id;
    if (!userId) {
      messages.value = null;
      return;
    }
    const current = ++version;
    failed.value = false;
    try {
      const token = await getToken();
      const data = await $fetch<MyMessage[]>("/api/messages", {
        headers: { authorization: `Bearer ${token}` },
      });
      // 等待期間登出、換帳號，或已有更新的結果，就不能放進畫面
      if (user.value?.id === userId && current === version) {
        messages.value = data;
      }
    } catch {
      if (user.value?.id === userId && current === version) {
        failed.value = true;
      }
    }
  }

  async function markReplyRead({ id, replied_at }: MyMessage) {
    try {
      const token = await getToken();
      const { updated } = await $fetch(`/api/messages/${id}`, {
        method: "PATCH",
        body: { replied_at },
        headers: { authorization: `Bearer ${token}` },
      });
      // 回覆剛被改過：重新載入，新版維持未讀
      if (!updated) return await loadMessages();
      version++; // 標記前就送出的查詢還是未讀，不能蓋回來
      messages.value =
        messages.value?.map((m) =>
          m.id === id ? { ...m, reply_read_at: new Date().toISOString() } : m,
        ) ?? null;
    } catch {
      // 只影響紅點，下次打開會再試
    }
  }

  return { messages, failed, unreadReplies, loadMessages, markReplyRead };
}

/** 有回覆但還沒看過 */
export const isUnreadReply = (m: MyMessage) => !!m.reply && !m.reply_read_at;
