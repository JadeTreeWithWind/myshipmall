<script setup lang="ts">
const { user, ready, signIn, signOut } = useAuth();
const { isAdmin } = useAdminCheck();
const { contactOpen } = useContact();
const { unreadReplies } = useMessages();

useHead({
  title: "我的",
  meta: [{ name: "robots", content: "noindex" }],
});
</script>

<template>
  <div class="mx-auto min-h-dvh max-w-lg px-4 py-6">
    <h1 class="sr-only">我的</h1>
    <!-- 使用者資訊卡；未登入時整張可點，還沒確認登入狀態前點了不動作 -->
    <component
      :is="user ? 'div' : 'button'"
      :type="user ? undefined : 'button'"
      class="bg-base-200 mb-6 flex w-full items-center gap-4 rounded-2xl p-4 text-left"
      :class="{ 'active:bg-base-300/50 cursor-pointer': !user }"
      @click="ready && !user && signIn()"
    >
      <div
        class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full"
      >
        <img
          v-if="user?.user_metadata?.avatar_url"
          :src="user.user_metadata.avatar_url"
          :alt="user.user_metadata?.full_name ?? '使用者'"
          class="h-full w-full object-cover"
        />
        <div
          v-else-if="user"
          class="bg-primary text-primary-content flex h-full w-full items-center justify-center text-xl font-bold"
        >
          {{
            (user.user_metadata?.full_name ??
              user.email ??
              "?")[0].toUpperCase()
          }}
        </div>
        <Icon
          v-else
          name="heroicons:user-circle"
          class="text-base-content/70 h-14 w-14 text-5xl"
        />
      </div>
      <div class="min-w-0 flex-1">
        <template v-if="user">
          <p class="text-base-content truncate font-semibold">
            {{ user.user_metadata?.full_name ?? "使用者" }}
          </p>
          <p class="text-base-content/80 truncate text-sm">{{ user.email }}</p>
          <span v-if="isAdmin" class="badge badge-primary badge-sm mt-1"
            >管理員</span
          >
        </template>
        <template v-else>
          <p class="text-base-content font-semibold">尚未登入</p>
          <p class="text-base-content/80 text-sm">使用 Google 登入</p>
        </template>
      </div>
      <span
        v-if="!user"
        class="bg-primary text-primary-content shrink-0 rounded-full px-4 py-2 text-sm font-semibold"
        >登入</span
      >
    </component>

    <!-- 功能 -->
    <section class="mb-4">
      <p
        class="text-base-content/80 mb-1 px-1 text-xs font-semibold tracking-wider uppercase"
      >
        功能
      </p>
      <ul
        class="bg-base-200 divide-base-300/40 divide-y overflow-hidden rounded-2xl"
      >
        <li>
          <NuxtLink
            to="/import"
            class="active:bg-base-300/50 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <Icon
              name="heroicons:arrow-down-tray"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1">匯入賣場</span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </NuxtLink>
        </li>
        <li>
          <button
            class="active:bg-base-300/50 flex w-full items-center gap-3 px-4 py-3.5 transition-colors"
            @click="contactOpen = true"
          >
            <Icon
              name="material-symbols:chat-outline-rounded"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1 text-left">聯絡我</span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </button>
        </li>
        <li>
          <NuxtLink
            to="/messages"
            class="active:bg-base-300/50 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <Icon
              name="heroicons:inbox"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1">我的訊息</span>
            <span v-if="unreadReplies" class="badge badge-error badge-sm">
              {{ unreadReplies }}<span class="sr-only"> 則新回覆</span>
            </span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- 外觀 -->
    <section class="mb-4">
      <p
        class="text-base-content/80 mb-1 px-1 text-xs font-semibold tracking-wider uppercase"
      >
        外觀
      </p>
      <ThemePicker class="bg-base-200 rounded-2xl p-2" />
    </section>

    <!-- 管理員 -->
    <section v-if="isAdmin" class="mb-4">
      <p
        class="text-base-content/80 mb-1 px-1 text-xs font-semibold tracking-wider uppercase"
      >
        管理員
      </p>
      <ul class="bg-base-200 overflow-hidden rounded-2xl">
        <li>
          <NuxtLink
            to="/admin/messages"
            class="active:bg-base-300/50 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <Icon
              name="material-symbols:stacked-email-outline"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1">聯絡訊息</span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- 關於 -->
    <section class="mb-4">
      <p
        class="text-base-content/80 mb-1 px-1 text-xs font-semibold tracking-wider uppercase"
      >
        關於
      </p>
      <ul
        class="bg-base-200 divide-base-300/40 divide-y overflow-hidden rounded-2xl"
      >
        <li>
          <NuxtLink
            to="/pwa"
            class="active:bg-base-300/50 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <Icon
              name="heroicons:device-phone-mobile"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1">安裝 App</span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </NuxtLink>
        </li>
        <li>
          <NuxtLink
            to="/articles"
            class="active:bg-base-300/50 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <Icon
              name="heroicons:book-open"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1">教學文章</span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </NuxtLink>
        </li>
        <li>
          <NuxtLink
            to="/about"
            class="active:bg-base-300/50 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <Icon
              name="material-symbols:info-outline-rounded"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1">關於商城</span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </NuxtLink>
        </li>
        <li>
          <NuxtLink
            to="/terms"
            class="active:bg-base-300/50 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <Icon
              name="material-symbols:docs-outline"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1">服務條款</span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- 帳號 -->
    <section class="mb-8">
      <p
        class="text-base-content/80 mb-1 px-1 text-xs font-semibold tracking-wider uppercase"
      >
        帳號
      </p>
      <ul class="bg-base-200 overflow-hidden rounded-2xl">
        <li v-if="user">
          <button
            class="active:bg-base-300/50 text-error flex w-full items-center gap-3 px-4 py-3.5 transition-colors"
            @click="signOut"
          >
            <Icon
              name="material-symbols:mobile-arrow-right-outline-rounded"
              class="h-5 w-5 shrink-0"
            />
            <span class="flex-1 text-left">登出</span>
          </button>
        </li>
        <li v-else>
          <button
            class="active:bg-base-300/50 flex w-full items-center gap-3 px-4 py-3.5 transition-colors"
            @click="signIn"
          >
            <Icon
              name="material-symbols:account-circle-outline"
              class="text-primary h-5 w-5 shrink-0"
            />
            <span class="text-base-content flex-1 text-left">登入</span>
            <Icon
              name="heroicons:chevron-right"
              class="text-base-content/30 h-4 w-4"
            />
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>
