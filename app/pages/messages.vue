<script setup lang="ts">
useHead({
  title: "我的訊息",
  meta: [{ name: "robots", content: "noindex" }],
});

const { user, ready, signIn } = useAuth();
const { contactOpen } = useContact();
const { messages, failed, loadMessages, markReplyRead } = useMessages();

const selectedId = ref<number | null>(null);
const refreshing = ref(false);

const selected = computed(
  () => messages.value?.find((m) => m.id === selectedId.value) ?? null,
);

function selectMessage(m: MyMessage) {
  selectedId.value = m.id;
  if (isUnreadReply(m)) markReplyRead(m);
}

async function handleRefresh() {
  refreshing.value = true;
  await loadMessages();
  refreshing.value = false;
  if (failed.value) useToast().error("載入失敗，請稍後再試");
  else if (selected.value) selectMessage(selected.value);
}

// 直接開這頁時由 layout 載入；從站內切過來才需要更新
onMounted(() => {
  if (user.value) loadMessages();
});
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-base-content text-xl font-bold">我的訊息</h1>
      <div v-if="user" class="flex items-center gap-2">
        <button
          class="btn btn-ghost btn-sm gap-1.5"
          :disabled="refreshing"
          @click="handleRefresh"
        >
          <Icon
            name="heroicons:arrow-path"
            class="h-4 w-4"
            :class="{ 'animate-spin': refreshing }"
          />
          重新整理
        </button>
        <button class="btn btn-primary btn-sm" @click="contactOpen = true">
          發送訊息
        </button>
      </div>
    </div>

    <PushToggle v-if="user" />

    <!-- 未登入 -->
    <div
      v-if="ready && !user"
      class="border-base-300/40 flex flex-col items-center gap-4 rounded-2xl border px-4 py-32 text-center"
    >
      <Icon
        name="heroicons:lock-closed"
        class="text-base-content/20 h-12 w-12"
      />
      <p class="text-base-content/80 text-sm">
        登入可查看之前的訊息和管理員的回覆
      </p>
      <button class="btn btn-primary" @click="signIn">使用 Google 登入</button>
    </div>

    <p v-else-if="failed && !messages" class="py-32 text-center text-sm">
      載入失敗，請重新整理
    </p>

    <div v-else-if="!messages" class="flex justify-center py-32">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- 沒有訊息 -->
    <div
      v-else-if="!messages.length"
      class="border-base-300/40 flex flex-col items-center gap-3 rounded-2xl border py-32 text-center"
    >
      <Icon name="heroicons:inbox" class="text-base-content/20 h-12 w-12" />
      <p class="text-base-content/80 text-sm">目前沒有訊息</p>
    </div>

    <!-- 手機一次只顯示列表或內容，桌面左右並排 -->
    <div
      v-else
      class="grid h-[calc(100dvh-220px)] min-h-96 grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]"
    >
      <ul
        class="border-base-300 min-h-0 flex-col overflow-y-auto rounded-2xl border lg:flex"
        :class="selected ? 'hidden' : 'flex'"
      >
        <li
          v-for="m in messages"
          :key="m.id"
          class="border-base-300/25 border-b last:border-b-0"
        >
          <button
            type="button"
            class="block w-full cursor-pointer px-4 py-3.5 text-left transition-colors"
            :class="
              selectedId === m.id ? 'bg-primary/8' : 'hover:bg-base-200/60'
            "
            :aria-pressed="selectedId === m.id"
            @click="selectMessage(m)"
          >
            <span class="flex items-center justify-between gap-2">
              <span
                class="text-base-content truncate text-sm"
                :class="isUnreadReply(m) ? 'font-semibold' : 'font-normal'"
                >{{ m.subject }}</span
              >
              <span
                class="badge badge-sm shrink-0"
                :class="isUnreadReply(m) ? 'badge-primary' : 'badge-ghost'"
              >
                {{
                  isUnreadReply(m) ? "新回覆" : m.reply ? "已回覆" : "待回覆"
                }}
              </span>
            </span>
            <span class="text-base-content/80 mt-0.5 block truncate text-sm">
              {{ m.message }}
            </span>
            <span class="text-base-content/80 mt-1.5 block text-xs">
              {{ formatDateTime(m.created_at) }}
            </span>
          </button>
        </li>
      </ul>

      <div
        class="border-base-300 min-h-0 flex-col overflow-hidden rounded-2xl border lg:flex"
        :class="selected ? 'flex' : 'hidden'"
      >
        <div
          v-if="!selected"
          class="flex h-full flex-col items-center justify-center gap-3"
        >
          <Icon
            name="heroicons:chat-bubble-left-right"
            class="text-base-content/20 text-3xl"
          />
          <p class="text-base-content/80 text-xl">選擇一則訊息查看</p>
        </div>

        <template v-else>
          <div
            class="border-base-300/40 flex items-start gap-2 border-b px-4 py-4 sm:px-6"
          >
            <button
              class="btn btn-ghost btn-sm btn-square lg:hidden"
              aria-label="返回訊息列表"
              @click="selectedId = null"
            >
              <Icon name="heroicons:arrow-left" class="h-5 w-5" />
            </button>
            <div class="min-w-0 flex-1">
              <h2 class="text-base-content truncate text-lg font-semibold">
                {{ selected.subject }}
              </h2>
              <p class="text-base-content/80 mt-1 text-xs">
                {{ formatDateTime(selected.created_at) }}
                <template v-if="selected.anonymous">
                  · 未登入時以你的 Email 留下
                </template>
              </p>
            </div>
          </div>

          <div class="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <p
              class="text-base-content/90 leading-[1.85] wrap-anywhere whitespace-pre-wrap"
            >
              {{ selected.message }}
            </p>
            <div
              v-if="selected.reply"
              class="bg-base-200 mt-6 rounded-xl px-4 py-4"
            >
              <p class="text-base-content text-sm font-semibold">管理員回覆</p>
              <p
                v-if="selected.replied_at"
                class="text-base-content/80 mt-0.5 text-xs"
              >
                {{ formatDateTime(selected.replied_at) }}
              </p>
              <p
                class="text-base-content/90 mt-3 leading-[1.85] wrap-anywhere whitespace-pre-wrap"
              >
                {{ selected.reply }}
              </p>
            </div>
            <p v-else class="text-base-content/80 mt-6 text-sm">
              管理員還沒回覆
            </p>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
