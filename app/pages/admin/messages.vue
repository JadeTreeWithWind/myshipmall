<script setup lang="ts">
definePageMeta({ middleware: "admin" });

useHead({
  title: "聯絡訊息管理",
  meta: [{ name: "robots", content: "noindex" }],
});

const { user, ready, getToken } = useAuth();

// 在這頁登出時馬上離開，訪客的個資不能留在畫面上
watch([ready, user], () => {
  if (ready.value && !user.value) navigateTo("/");
});

type ContactSubmission = {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
  user_id: string | null;
  reply: string | null;
  replied_at: string | null;
};

const {
  data: messages,
  refresh,
  status,
  error,
} = await useAsyncData<ContactSubmission[]>(
  "admin-contacts",
  async () => {
    const token = await getToken();
    return $fetch("/api/admin/contacts", {
      headers: { authorization: `Bearer ${token}` },
    });
  },
  { server: false, default: () => [] },
);

// 剛打開時是 idle，也算載入中，才不會閃過「目前沒有訊息」
const pending = computed(
  () => status.value === "idle" || status.value === "pending",
);

const selected = ref<ContactSubmission | null>(null);
const refreshing = ref(false);
const isMarkingAll = ref(false);
// 每則各自保留打到一半的回覆，切換訊息才不會不見
const replyDrafts = ref<Record<number, string>>({});
const replyText = computed({
  get: () =>
    selected.value
      ? (replyDrafts.value[selected.value.id] ?? selected.value.reply ?? "")
      : "",
  set: (text) => {
    if (selected.value) replyDrafts.value[selected.value.id] = text;
  },
});
const replySending = ref(false);
const subjectFilter = ref("");

const filteredMessages = computed(() => {
  const q = subjectFilter.value.trim().toLowerCase();
  if (!q) return messages.value ?? [];
  return (messages.value ?? []).filter(
    (m) =>
      m.subject.toLowerCase().includes(q) || m.name.toLowerCase().includes(q),
  );
});

const unreadCount = computed(
  () => messages.value?.filter((m) => !m.is_read).length ?? 0,
);

async function selectMessage(m: ContactSubmission) {
  selected.value = m;
  if (!m.is_read) {
    await markRead(m.id, true);
  }
}

async function adminPost(url: string, options: Record<string, unknown>) {
  try {
    const token = await getToken();
    await $fetch(url, {
      ...options,
      headers: { authorization: `Bearer ${token}` },
    });
    return true;
  } catch {
    useToast().error("更新失敗，請稍後再試");
    return false;
  }
}

async function markRead(id: number, is_read: boolean) {
  const ok = await adminPost(`/api/admin/contacts/${id}`, {
    method: "PATCH",
    body: { is_read },
  });
  if (!ok) return;
  messages.value = messages.value.map((m) =>
    m.id === id ? { ...m, is_read } : m,
  );
  if (selected.value?.id === id) {
    selected.value = { ...selected.value, is_read };
  }
}

async function sendReply() {
  const id = selected.value?.id;
  if (!id || !replyText.value.trim()) return;
  replySending.value = true;
  try {
    const token = await getToken();
    const saved = await $fetch<
      Pick<ContactSubmission, "reply" | "replied_at" | "is_read">
    >(`/api/admin/contacts/${id}/reply`, {
      method: "POST",
      body: { reply: replyText.value },
      headers: { authorization: `Bearer ${token}` },
    });
    messages.value = messages.value.map((m) =>
      m.id === id ? { ...m, ...saved } : m,
    );
    if (selected.value?.id === id) {
      selected.value = { ...selected.value, ...saved };
    }
    delete replyDrafts.value[id];
    useToast().success("回覆已儲存");
  } catch (err) {
    const { data } = err as { data?: { message?: string } };
    useToast().error(data?.message ?? "回覆失敗，請稍後再試");
  } finally {
    replySending.value = false;
  }
}

/** 訪客填的 Email 可能含 ? 或 &，不編碼會變成 cc、bcc 等參數 */
const mailto = (email: string) =>
  `mailto:${encodeURIComponent(email).replace("%40", "@")}`;

// 不放進 mailto：中文編碼後太長，有些郵件程式會打不開
async function copyReply() {
  if (!replyText.value.trim()) return;
  try {
    await navigator.clipboard.writeText(replyText.value);
    useToast().success("回覆已複製，貼到信裡即可");
  } catch {
    useToast().error("複製失敗，請手動複製回覆");
  }
}

async function markAllRead() {
  isMarkingAll.value = true;
  if (await adminPost("/api/admin/contacts/read-all", { method: "POST" })) {
    messages.value = messages.value.map((m) => ({ ...m, is_read: true }));
    if (selected.value) selected.value = { ...selected.value, is_read: true };
  }
  isMarkingAll.value = false;
}

async function handleRefresh() {
  refreshing.value = true;
  await refresh();
  refreshing.value = false;
  if (selected.value) {
    selected.value =
      messages.value?.find((m) => m.id === selected.value!.id) ?? null;
  }
}
</script>

<template>
  <ClientOnly>
    <template #fallback>
      <div class="flex justify-center py-32">
        <span class="loading loading-spinner loading-lg" />
      </div>
    </template>
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <!-- Header -->
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <h1 class="text-base-content text-xl font-bold">聯絡訊息</h1>
          <span
            v-if="unreadCount > 0"
            class="badge badge-primary badge-sm font-medium"
          >
            {{ unreadCount }} 未讀
          </span>
        </div>

        <div class="flex items-center gap-2">
          <!-- 一鍵全部已讀 -->
          <button
            v-if="unreadCount > 0"
            class="btn btn-ghost btn-sm gap-1.5"
            :disabled="isMarkingAll"
            @click="markAllRead"
          >
            <span
              v-if="isMarkingAll"
              class="loading loading-spinner loading-xs"
            />
            <Icon v-else name="heroicons:check-circle" class="h-4 w-4" />
            全部標為已讀
          </button>

          <button
            class="btn btn-ghost btn-sm gap-1.5"
            :disabled="refreshing"
            @click="handleRefresh"
          >
            <Icon
              name="heroicons:arrow-path"
              class="h-4 w-4 transition-transform"
              :class="{ 'animate-spin': refreshing }"
            />
            重新整理
          </button>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="pending" class="flex justify-center py-32">
        <span class="loading loading-spinner loading-lg" />
      </div>

      <p v-else-if="error" class="py-32 text-center text-sm">
        載入失敗，請重新整理
      </p>

      <!-- Empty -->
      <div
        v-else-if="!messages?.length"
        class="border-base-300/40 flex flex-col items-center gap-3 rounded-2xl border py-32 text-center"
      >
        <Icon name="heroicons:inbox" class="text-base-content/20 h-12 w-12" />
        <p class="text-base-content/70 text-sm">目前沒有訊息</p>
      </div>

      <!-- 手機一次只顯示列表或內容，桌面左右並排 -->
      <div
        v-else
        class="grid h-[calc(100dvh-220px)] min-h-96 grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]"
      >
        <!-- 左側列表 -->
        <div
          class="border-base-300 min-h-0 flex-col overflow-hidden rounded-2xl border lg:flex"
          :class="selected ? 'hidden' : 'flex'"
        >
          <!-- 篩選欄 -->
          <div class="border-base-300/30 border-b px-3 py-2.5">
            <label class="input flex items-center gap-2">
              <Icon
                name="heroicons:magnifying-glass"
                class="text-base-content/70 h-3.5 w-3.5 shrink-0"
              />
              <input
                v-model="subjectFilter"
                type="text"
                class="grow"
                aria-label="依主旨或姓名搜尋"
                placeholder="依主旨或姓名搜尋…"
              />
              <button
                v-if="subjectFilter"
                type="button"
                aria-label="清除搜尋"
                class="text-base-content/70 hover:text-base-content cursor-pointer transition-colors"
                @click="subjectFilter = ''"
              >
                <Icon name="heroicons:x-mark" class="h-3.5 w-3.5" />
              </button>
            </label>
          </div>

          <!-- 篩選結果為空 -->
          <div
            v-if="!filteredMessages.length"
            class="flex flex-1 flex-col items-center justify-center gap-2 py-8"
          >
            <Icon
              name="heroicons:magnifying-glass"
              class="text-base-content/20 h-8 w-8"
            />
            <p class="text-base-content/35 text-xs">找不到符合的訊息</p>
          </div>

          <!-- 訊息列表 -->
          <ul class="flex flex-1 flex-col overflow-y-auto">
            <li
              v-for="m in filteredMessages"
              :key="m.id"
              class="border-base-300/25 border-b last:border-b-0"
            >
              <button
                type="button"
                class="relative block w-full cursor-pointer px-4 py-3.5 text-left transition-colors"
                :class="
                  selected?.id === m.id
                    ? 'bg-primary/8'
                    : 'hover:bg-base-200/60'
                "
                :aria-pressed="selected?.id === m.id"
                @click="selectMessage(m)"
              >
                <!-- 未讀指示條 -->
                <span
                  v-if="!m.is_read"
                  class="bg-primary absolute top-0 left-0 h-full w-0.5 rounded-l-2xl"
                />
                <span class="flex items-start justify-between gap-2">
                  <span class="block min-w-0 flex-1">
                    <span class="flex items-center gap-1.5">
                      <span
                        class="text-base-content truncate text-[15px] leading-5"
                        :class="m.is_read ? 'font-normal' : 'font-semibold'"
                        >{{ m.name }}</span
                      >
                    </span>
                    <span
                      class="mt-0.5 block truncate text-sm leading-5"
                      :class="
                        m.is_read
                          ? 'text-base-content/80'
                          : 'text-base-content/80 font-medium'
                      "
                    >
                      {{ m.subject }}
                    </span>
                    <span class="text-base-content/70 mt-1.5 block text-xs">
                      {{ formatDateTime(m.created_at) }}
                      <template v-if="m.reply">· 已回覆</template>
                    </span>
                  </span>
                  <span
                    v-if="!m.is_read"
                    class="bg-primary mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                  />
                </span>
              </button>
            </li>
          </ul>

          <!-- 列表底部計數 -->
          <div class="border-base-300/25 border-t px-4 py-2">
            <p class="text-base-content/80 text-xs">
              {{ filteredMessages.length }} 則
              <template v-if="subjectFilter"
                >（共 {{ messages?.length }} 則）</template
              >
            </p>
          </div>
        </div>

        <!-- 右側詳細 -->
        <div
          class="border-base-300 min-h-0 flex-col overflow-hidden rounded-2xl border lg:flex"
          :class="selected ? 'flex' : 'hidden'"
        >
          <!-- 未選擇 -->
          <div
            v-if="!selected"
            class="flex h-full flex-col items-center justify-center gap-3"
          >
            <Icon
              name="heroicons:chat-bubble-left-right"
              class="text-base-content/12 text-3xl"
            />
            <p class="text-base-content/80 text-xl">選擇一則訊息查看</p>
          </div>

          <!-- 詳細內容 -->
          <template v-else>
            <!-- 標題列 -->
            <div
              class="border-base-300/40 flex flex-wrap items-start justify-between gap-2 border-b px-4 py-4 sm:gap-4 sm:px-6"
            >
              <button
                class="btn btn-ghost btn-sm btn-square lg:hidden"
                aria-label="返回訊息列表"
                @click="selected = null"
              >
                <Icon name="heroicons:arrow-left" class="h-5 w-5" />
              </button>
              <div class="min-w-0 flex-1">
                <h2
                  class="text-base-content truncate text-lg leading-6 font-semibold"
                >
                  {{ selected.subject }}
                </h2>
                <div
                  class="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
                >
                  <span class="text-base-content/85 text-sm font-medium">{{
                    selected.name
                  }}</span>
                  <span class="text-base-content/70 text-sm">·</span>
                  <a
                    :href="mailto(selected.email)"
                    class="text-base-content/80 hover:text-primary text-sm transition-colors"
                    >{{ selected.email }}</a
                  >
                </div>
                <p class="text-base-content/80 mt-1 text-xs">
                  {{ formatDateTime(selected.created_at) }}
                </p>
              </div>
              <button
                class="btn btn-ghost btn-sm shrink-0 gap-1.5"
                @click="markRead(selected.id, !selected.is_read)"
              >
                <Icon
                  :name="
                    selected.is_read
                      ? 'heroicons:envelope'
                      : 'heroicons:envelope-open'
                  "
                  class="h-4 w-4"
                />
                {{ selected.is_read ? "標為未讀" : "標為已讀" }}
              </button>
            </div>

            <!-- 訊息本文 -->
            <div class="flex-1 overflow-y-auto px-6 py-6">
              <p
                class="text-base-content/90 text-lg leading-[1.85] whitespace-pre-wrap"
              >
                {{ selected.message }}
              </p>
            </div>

            <!-- 底部回覆 -->
            <form
              class="border-base-300/40 flex flex-col gap-3 border-t px-6 py-3.5"
              @submit.prevent="sendReply"
            >
              <p v-if="!selected.user_id" class="text-base-content/80 text-xs">
                對方留言時未登入，要用同一個 Email
                登入才看得到站內回覆，建議也用 Email 回覆。
              </p>
              <textarea
                v-model="replyText"
                rows="3"
                maxlength="5000"
                required
                :disabled="replySending"
                aria-label="回覆內容"
                placeholder="回覆內容..."
                class="textarea textarea-bordered w-full resize-none"
              />
              <div class="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  class="btn btn-primary btn-sm gap-1.5"
                  :disabled="replySending || !replyText.trim()"
                >
                  <Icon name="heroicons:paper-airplane" class="h-4 w-4" />
                  {{ selected.reply ? "更新回覆" : "站內回覆" }}
                </button>
                <a
                  :href="`${mailto(selected.email)}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`"
                  class="btn btn-ghost btn-sm gap-1.5"
                  @click="copyReply"
                >
                  <Icon name="heroicons:envelope" class="h-4 w-4" />
                  以 Email 回覆
                </a>
                <span
                  v-if="selected.replied_at"
                  class="text-base-content/80 text-xs"
                >
                  上次回覆：{{ formatDateTime(selected.replied_at) }}
                </span>
              </div>
            </form>
          </template>
        </div>
      </div>
    </div>
  </ClientOnly>
</template>
