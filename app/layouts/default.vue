<script setup lang="ts">
// 外部引用
import {
  BOTTOM_NAV_ITEMS,
  CONTACT_SUBJECTS,
  SALE_PATH,
} from "~/constants/text";

const route = useRoute();
const router = useRouter();
const config = useRuntimeConfig();
const { user, signIn, signOut, getToken } = useAuth();
const { isAdmin, checkAdmin } = useAdminCheck();
const { messages, unreadReplies, loadMessages } = useMessages();

// 常量宣告
const SCROLL_UP_THRESHOLD = 60;

// 響應式狀態/變數
const { theme, syncTheme } = useTheme();
const { contactOpen, contactForm, restoreContactDraft, clearContactDraft } =
  useContact();
const contactSending = ref(false);
const contactSent = ref(false);
const navVisible = ref(true);
const contactPanel = useTemplateRef<HTMLElement>("contactPanel");
let focusBeforeContact: HTMLElement | null = null;
let lastScrollY = 0;
let scrollUpAccum = 0;
let scrollRafId: number | null = null;

// 計算屬性
/** 底部導覽目前在哪一格；熱門和特價同一頁，靠網址參數分辨 */
const activeNav = computed(() =>
  route.path === "/search" && route.query.sale === "1" ? SALE_PATH : route.path,
);

// 核心邏輯與函數
function closeDropdown() {
  (document.activeElement as HTMLElement)?.blur();
}

/** 熱門和特價是同一頁，換網址參數時 Nuxt 不會捲回頂端 */
function handleNavClick(path: string) {
  if (path.split("?")[0] === route.path) window.scrollTo(0, 0);
}

function goBack() {
  history.state?.back ? router.back() : router.push("/");
}

async function submitContact() {
  if (
    !contactForm.value.name.trim() ||
    (!user.value && !contactForm.value.email.trim()) ||
    !contactForm.value.message.trim()
  )
    return;
  contactSending.value = true;
  try {
    await $fetch("/api/contact", {
      method: "POST",
      body: { ...contactForm.value },
      headers: user.value
        ? { authorization: `Bearer ${await getToken()}` }
        : undefined,
    });
    if (user.value) loadMessages();
    contactSent.value = true;
    clearContactDraft();
    contactForm.value.name = "";
    contactForm.value.email = "";
    contactForm.value.message = "";
  } catch (err) {
    const { data } = err as { data?: { message?: string } };
    useToast().error(data?.message ?? "訊息送出失敗，請稍後再試");
  } finally {
    contactSending.value = false;
  }
}

// 用 rAF 節流，避免高頻 scroll 事件過度更新響應式狀態
function handleScroll() {
  if (scrollRafId !== null) return;
  scrollRafId = requestAnimationFrame(() => {
    scrollRafId = null;
    const currentY = window.scrollY;
    const delta = lastScrollY - currentY;

    if (currentY < 10) {
      navVisible.value = true;
      scrollUpAccum = 0;
    } else if (delta > 0) {
      scrollUpAccum += delta;
      if (scrollUpAccum >= SCROLL_UP_THRESHOLD) {
        navVisible.value = true;
      }
    } else {
      scrollUpAccum = 0;
      navVisible.value = false;
    }

    lastScrollY = currentY;
  });
}

// 偵聽器
// 不管從哪裡打開聯絡視窗，都回到表單畫面；焦點跟著視窗走，鍵盤和讀屏才找得到
watch(contactOpen, async (open) => {
  if (!open) {
    await nextTick(); // 等頁面解除 inert 才能取得焦點
    return focusBeforeContact?.focus();
  }
  contactSent.value = false;
  const opener = document.activeElement as HTMLElement | null;
  // 選單裡的按鈕不能還原焦點，daisyUI 的選單會跟著彈開
  focusBeforeContact = opener?.closest(".dropdown") ? null : opener;
  // 等選單的 closeDropdown 跑完，否則剛拿到的焦點會被它清掉
  await nextTick();
  requestAnimationFrame(() => contactPanel.value?.focus());
});

// 已登入時先帶入名稱，仍可修改
watch([contactOpen, user], () => {
  if (contactOpen.value && user.value && !contactForm.value.name) {
    contactForm.value.name = user.value.user_metadata?.full_name ?? "";
  }
});

watch(
  () => user.value?.id,
  (_, oldId) => {
    // 換帳號或登出：上一個人的訊息和名稱都不能留
    if (oldId) {
      messages.value = null;
      contactForm.value.name = "";
    }
    checkAdmin();
    loadMessages();
  },
  { immediate: true },
);

// 生命週期鉤子
const { initInstallPrompt } = usePwaInstall();

useHead({
  // 瀏覽器與 App 的狀態列跟著主題走
  meta: [
    {
      name: "theme-color",
      content: () => theme.value.color,
    },
  ],
  titleTemplate: (title) =>
    title ? `${title} | 賣貨商城` : "賣貨商城 — 賣貨便商品瀏覽平台",
  link: [
    {
      rel: "canonical",
      href: () => `${config.public.siteUrl}${route.path}`,
    },
  ],
});

onMounted(() => {
  initInstallPrompt();
  syncTheme();
  restoreContactDraft();
  window.addEventListener("scroll", handleScroll, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener("scroll", handleScroll);
  if (scrollRafId !== null) cancelAnimationFrame(scrollRafId);
});
</script>

<template>
  <div
    class="bg-page relative flex min-h-screen flex-col overflow-x-hidden pb-8 sm:pb-0"
  >
    <!-- ── Navbar ── -->
    <!-- inert：聯絡視窗開著時，Tab 和讀屏不能跑到遮罩後面 -->
    <nav
      :inert="contactOpen"
      class="bg-header text-header-content fixed top-0 z-50 w-full transition-transform duration-300"
      :class="
        navVisible ? 'translate-y-0' : '-translate-y-full sm:translate-y-0'
      "
    >
      <div
        class="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:h-20 sm:gap-3 sm:px-6"
      >
        <!-- Logo -->
        <button
          v-if="route.path !== '/'"
          class="btn btn-ghost btn-sm btn-square text-header-content hover:text-base-content text-xl sm:hidden"
          aria-label="返回上一頁"
          @click="goBack"
        >
          <Icon name="heroicons:arrow-left" class="h-5 w-5" />
        </button>
        <NuxtLink
          to="/"
          :class="route.path !== '/' ? 'hidden sm:flex' : 'flex'"
          class="shrink-0 cursor-pointer items-center gap-2"
        >
          <span class="text-lg font-bold sm:text-2xl">賣貨商城</span>
        </NuxtLink>

        <!-- 搜尋框 -->
        <div class="ml-3 flex flex-1 sm:mx-4">
          <SearchBox />
        </div>

        <!-- 右側 -->
        <div class="flex items-center gap-0.5">
          <!-- 主題切換 -->
          <div class="dropdown dropdown-end hidden sm:block">
            <!-- 不用 button：Safari 點按鈕不會取得焦點，選單會打不開 -->
            <div
              tabindex="0"
              role="button"
              aria-label="切換主題"
              class="btn btn-ghost btn-sm btn-circle text-header-content hover:text-base-content"
            >
              <Icon name="heroicons:swatch" class="text-xl" />
            </div>
            <div
              tabindex="-1"
              class="dropdown-content bg-base-100 border-base-300 z-50 mt-3 rounded-2xl border p-2 shadow-lg"
            >
              <ThemePicker />
            </div>
          </div>

          <!-- 桌面導覽 -->

          <NuxtLink
            to="/import"
            class="btn bg-base-100 text-primary ml-1 hidden rounded-full border-0 sm:flex"
            >匯入賣場</NuxtLink
          >

          <!-- 漢堡選單 -->
          <div class="dropdown dropdown-end relative ml-1 hidden sm:block">
            <span
              v-if="unreadReplies"
              class="bg-error pointer-events-none absolute top-0 right-0 z-1 h-2.5 w-2.5 rounded-full"
            />
            <div
              tabindex="0"
              role="button"
              aria-label="開啟選單"
              class="btn btn-ghost btn-sm btn-circle avatar text-header-content hover:text-base-content cursor-pointer"
            >
              <div
                class="flex w-7 items-center justify-center overflow-hidden rounded-full"
              >
                <div v-if="user">
                  <img
                    v-if="user.user_metadata?.avatar_url"
                    :src="user.user_metadata.avatar_url"
                    :alt="user.user_metadata?.full_name ?? '使用者'"
                  />
                  <div
                    v-else
                    class="bg-primary text-primary-content flex h-full w-full items-center justify-center text-xs font-bold"
                  >
                    {{
                      (user.user_metadata?.full_name ??
                        user.email ??
                        "?")[0].toUpperCase()
                    }}
                  </div>
                </div>
                <Icon v-else name="heroicons:bars-3" class="h-5 w-5" />
              </div>
            </div>
            <ul
              tabindex="0"
              class="menu dropdown-content text-base-content bg-base-100 border-base-300/50 z-50 mt-2 w-52 rounded-xl border p-2 shadow-lg"
              @click="closeDropdown"
            >
              <li
                v-if="user"
                class="menu-title text-base-content/90 truncate px-3 py-2"
              >
                {{ user.user_metadata?.full_name ?? user.email }}
              </li>
              <li v-if="user">
                <NuxtLink to="/messages" class="rounded-lg text-base">
                  <Icon
                    name="heroicons:inbox"
                    class="text-base-content/90 text-xl"
                  />
                  我的訊息
                  <span v-if="unreadReplies" class="badge badge-error badge-sm">
                    {{ unreadReplies }}<span class="sr-only"> 則新回覆</span>
                  </span>
                </NuxtLink>
              </li>
              <li v-if="isAdmin">
                <NuxtLink to="/admin/messages" class="rounded-lg text-base">
                  <Icon
                    name="material-symbols:stacked-email-outline"
                    class="text-base-content/90 text-xl"
                  />
                  聯絡訊息
                </NuxtLink>
              </li>

              <li>
                <NuxtLink to="/pwa" class="rounded-lg text-base">
                  <Icon
                    name="heroicons:device-phone-mobile"
                    class="text-base-content/90 text-xl"
                  />
                  安裝 App
                </NuxtLink>
              </li>
              <li>
                <NuxtLink to="/articles" class="rounded-lg text-base">
                  <Icon
                    name="heroicons:book-open"
                    class="text-base-content/90 text-xl"
                  />
                  教學文章
                </NuxtLink>
              </li>
              <li>
                <NuxtLink to="/about" class="rounded-lg text-base">
                  <Icon
                    name="material-symbols:info-outline-rounded"
                    class="text-base-content/90 text-xl"
                  />
                  關於商城
                </NuxtLink>
              </li>
              <li>
                <NuxtLink to="/terms" class="rounded-lg text-base">
                  <Icon
                    name="material-symbols:docs-outline"
                    class="text-base-content/90 text-xl"
                  />
                  服務條款
                </NuxtLink>
              </li>
              <li>
                <button
                  class="rounded-lg text-base"
                  @click="contactOpen = true"
                >
                  <Icon
                    name="material-symbols:chat-outline-rounded"
                    class="text-base-content/90 text-xl"
                  />
                  聯絡我
                </button>
              </li>
              <li v-if="user">
                <button class="rounded-lg text-base" @click="signOut">
                  <Icon
                    name="material-symbols:mobile-arrow-right-outline-rounded"
                    class="text-base-content/90 text-xl"
                  />
                  登出
                </button>
              </li>
              <li v-else>
                <button class="rounded-lg text-base" @click="signIn">
                  <Icon
                    name="material-symbols:account-circle-outline"
                    class="text-base-content/90 text-xl"
                  />
                  登入
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </nav>

    <!-- ── 手機底部導航列 ── -->
    <nav
      :inert="contactOpen"
      aria-label="主要導覽"
      class="border-base-300 bg-base-100 fixed bottom-0 left-0 z-99 flex w-full items-end justify-around border-t pb-2 shadow-xl [view-transition-name:bottom-nav] sm:hidden"
    >
      <NuxtLink
        v-for="item in BOTTOM_NAV_ITEMS"
        :key="item.path"
        :to="item.path"
        class="flex flex-1 flex-col items-center gap-0.5 py-2 text-2xl font-semibold whitespace-nowrap transition-colors"
        :class="
          activeNav !== item.path
            ? 'text-base-content/80'
            : item.path === SALE_PATH
              ? 'text-error'
              : 'text-primary'
        "
        :aria-current="activeNav === item.path ? 'page' : undefined"
        @click="handleNavClick(item.path)"
      >
        <!-- 特價是主打，做成凸起的圓鈕 -->
        <span
          v-if="item.path === SALE_PATH"
          class="bg-error text-error-content ring-base-100 -mt-7 flex size-12 items-center justify-center rounded-full shadow-lg ring-4"
        >
          <Icon :name="item.activeIcon" />
        </span>
        <span v-else class="relative flex">
          <span
            v-if="item.path === '/settings' && user?.user_metadata?.avatar_url"
            class="size-6 overflow-hidden rounded-full"
          >
            <FallbackImage :sources="[user.user_metadata.avatar_url]" alt="">
              <Icon :name="item.activeIcon" class="text-base-content/80" />
            </FallbackImage>
          </span>
          <Icon
            v-else
            :name="activeNav === item.path ? item.activeIcon : item.icon"
          />
          <span
            v-if="item.path === '/settings' && unreadReplies"
            class="bg-error absolute -top-0.5 -right-1 h-2 w-2 rounded-full"
          />
        </span>
        <span class="text-xs">{{ item.label }}</span>
      </NuxtLink>
    </nav>

    <!-- ── 頁面內容 ── -->
    <main :inert="contactOpen" class="mt-14 flex-1 pb-16 sm:mt-20 sm:pb-0">
      <slot />
    </main>

    <!-- ── Toast 通知 ── -->
    <ToastContainer />

    <!-- ── PWA 安裝提示 ── -->
    <PwaInstallBanner />

    <!-- ── 聯絡我浮動視窗 ── -->
    <Teleport to="body">
      <div
        v-if="contactOpen"
        class="fixed inset-0 z-99 cursor-pointer bg-black/10"
        @click="contactOpen = false"
      />
      <Transition name="contact-panel">
        <div
          v-if="contactOpen"
          ref="contactPanel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-title"
          tabindex="-1"
          @keydown.esc="contactOpen = false"
          class="bg-base-100 border-primary/50 fixed right-0 bottom-0 z-100 w-full rounded-t-2xl border border-b-0 p-2 shadow-2xl outline-none sm:right-4 sm:bottom-4 sm:max-w-96 sm:rounded-b-2xl sm:border-b"
        >
          <div
            class="border-base-300/40 flex items-center justify-between border-b px-4 py-3"
          >
            <div class="flex items-center gap-2">
              <Icon
                name="heroicons:chat-bubble-left-ellipsis"
                class="text-primary h-4 w-4 text-lg"
              />
              <h2
                id="contact-title"
                class="text-base-content text-lg font-semibold"
              >
                聯絡我
              </h2>
            </div>
            <button
              class="btn btn-ghost btn-circle"
              aria-label="關閉"
              @click="contactOpen = false"
            >
              <Icon name="heroicons:x-mark" class="text-xl" />
            </button>
          </div>

          <div class="p-4">
            <template v-if="!contactSent">
              <form
                class="flex flex-col gap-2.5"
                @submit.prevent="submitContact"
              >
                <p v-if="user" class="text-base-content/80 text-sm">
                  以 {{ user.email }} 送出，回覆會出現在「我的訊息」
                </p>
                <p v-else class="text-base-content/80 text-sm">
                  <button
                    type="button"
                    class="link link-primary"
                    @click="signIn"
                  >
                    登入</button
                  >可查看之前的訊息和管理員的回覆（需為相同 Email）
                </p>
                <input
                  v-model="contactForm.name"
                  type="text"
                  placeholder="你的名稱"
                  aria-label="你的名稱"
                  maxlength="100"
                  required
                  class="input input-lg w-full"
                />
                <input
                  v-if="!user"
                  v-model="contactForm.email"
                  type="email"
                  placeholder="電子郵件"
                  aria-label="電子郵件"
                  maxlength="254"
                  required
                  class="input input-lg w-full"
                />
                <select
                  v-model="contactForm.subject"
                  aria-label="主旨"
                  required
                  class="select select-lg w-full cursor-pointer"
                >
                  <option value="" disabled>選擇主旨</option>
                  <option
                    v-for="subject in CONTACT_SUBJECTS"
                    :key="subject"
                    :value="subject"
                  >
                    {{ subject }}
                  </option>
                </select>
                <textarea
                  v-model="contactForm.message"
                  placeholder="留言內容..."
                  aria-label="留言內容"
                  maxlength="5000"
                  required
                  rows="5"
                  class="textarea textarea-lg w-full resize-none"
                />
                <button
                  type="submit"
                  class="btn btn-primary w-full"
                  :disabled="contactSending"
                >
                  <span v-if="contactSending" class="loading loading-spinner" />
                  {{ contactSending ? "傳送中..." : "送出" }}
                </button>
              </form>
            </template>

            <template v-else>
              <div class="flex flex-col items-center gap-4 py-4 text-center">
                <Icon
                  name="heroicons:check-circle"
                  class="text-success text-5xl"
                />
                <p class="text-base-content text-lg font-medium">
                  訊息已送出，謝謝！
                </p>
                <NuxtLink
                  v-if="user"
                  to="/messages"
                  class="btn btn-primary"
                  @click="contactOpen = false"
                >
                  查看我的訊息
                </NuxtLink>
                <button
                  class="btn"
                  :class="user ? 'btn-ghost' : 'btn-primary'"
                  @click="contactOpen = false"
                >
                  關閉
                </button>
              </div>
            </template>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ── Footer ── -->
    <footer
      :inert="contactOpen"
      class="border-base-300/60 bg-base-100 border-t sm:mt-16"
    >
      <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div
          class="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center"
        >
          <div class="flex flex-1 flex-col gap-1.5">
            <div class="flex items-center gap-2">
              <Icon
                name="heroicons:shopping-bag"
                class="text-primary h-4 w-4"
              />
              <span class="text-sm font-semibold">賣貨商城</span>
            </div>
            <p class="text-base-content/80 max-w-xs text-xs leading-relaxed">
              本站為獨立開發者建立的非官方展示平台，與統一超商、賣貨便官方無任何隸屬或合作關係。本站不販售商品、不經手金流，所有購買行為均導向賣貨便官方頁面完成。商品資訊由第三方匯入，本站不保證其準確性，實際內容請以賣貨便為準。
            </p>
          </div>
          <div
            class="flex w-full flex-1 justify-between gap-4 whitespace-nowrap"
          >
            <div class="flex flex-col gap-2 text-sm">
              <div class="text-base-content/90 text-lg font-semibold">功能</div>
              <NuxtLink
                to="/import"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* 匯入賣場</NuxtLink
              >
              <button
                type="button"
                class="text-base-content/90 hover:text-primary cursor-pointer text-left transition-colors"
                @click="contactOpen = true"
              >
                * 聯絡我
              </button>
              <NuxtLink
                to="/messages"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* 我的訊息</NuxtLink
              >
            </div>
            <div class="flex flex-col gap-2 text-sm">
              <div class="text-base-content/90 text-lg font-semibold">
                教學文章
              </div>
              <NuxtLink
                to="/articles/import-shop"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* 怎麼匯入</NuxtLink
              >
              <NuxtLink
                to="/articles/how-to-buy"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* 怎麼購買</NuxtLink
              >
              <NuxtLink
                to="/articles/avoid-scams"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* 分辨詐騙</NuxtLink
              >
              <NuxtLink
                to="/articles"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* 全部文章</NuxtLink
              >
            </div>
            <div class="flex flex-col gap-2 text-sm">
              <div class="text-base-content/90 text-lg font-semibold">關於</div>
              <NuxtLink
                to="/about"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* 關於商城</NuxtLink
              >
              <NuxtLink
                to="/terms"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* 條款與免責</NuxtLink
              >
              <a
                href="https://github.com/JadeTreeWithWind/myshipmall"
                target="_blank"
                rel="noopener noreferrer"
                class="text-base-content/90 hover:text-primary cursor-pointer transition-colors"
                >* GitHub</a
              >
            </div>
          </div>
        </div>
        <div class="border-base-300/40 mt-8 border-t pt-6">
          <p class="text-base-content/80 text-center text-xs">
            © {{ new Date().getFullYear() }} All rights reserved.
          </p>
          <p class="text-base-content/80 mt-2 text-center text-xs">
            Made with ♥ by TJ
          </p>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.contact-panel-enter-active,
.contact-panel-leave-active {
  transition: transform 0.35s cubic-bezier(0.32, 0.72, 0, 1);
}
.contact-panel-enter-from,
.contact-panel-leave-to {
  transform: translateY(100%);
}
</style>
