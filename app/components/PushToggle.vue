<script setup lang="ts">
// 只在登入後顯示；開關的是「這台裝置」，不是整個帳號
const { getToken } = useAuth();
const { vapidPublicKey } = useRuntimeConfig().public;

const status = ref<
  "unsupported" | "ios" | "iosOutdated" | "off" | "on" | "denied"
>("unsupported");
const isBusy = ref(false);

/** 告訴伺服器要通知這台裝置 */
async function registerDevice({ endpoint }: PushSubscription) {
  await $fetch("/api/push", {
    method: "POST",
    body: { endpoint },
    headers: { authorization: `Bearer ${await getToken()}` },
  });
}

async function subscribe() {
  // 一定要由點擊直接觸發，瀏覽器才會跳出詢問
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    if (permission === "denied") status.value = "denied";
    return;
  }
  const registration = await registerPushWorker();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: vapidPublicKey,
  });
  try {
    await registerDevice(subscription);
  } catch (e) {
    // 伺服器沒記到就不能顯示成已開啟
    await subscription.unsubscribe();
    throw e;
  }
  status.value = "on";
}

async function handleToggle() {
  isBusy.value = true;
  try {
    if (status.value === "on") {
      // 不用告訴伺服器：下次發送時通知服務會回「已失效」，那時再刪
      await (await getPushSubscription())?.unsubscribe();
      status.value = "off";
    } else {
      await subscribe();
    }
  } catch (e) {
    console.error("[push]", e);
    useToast().error("通知設定失敗，請稍後再試");
  } finally {
    isBusy.value = false;
  }
}

async function refreshStatus() {
  if (!("PushManager" in window) || !("Notification" in window)) {
    if (!isIos()) return;
    // iPhone 要加入主畫面後才有通知功能；加了還是沒有，就是系統太舊
    status.value = window.matchMedia("(display-mode: standalone)").matches
      ? "iosOutdated"
      : "ios";
    return;
  }
  if (Notification.permission === "denied") {
    status.value = "denied";
    return;
  }
  let subscription = await getPushSubscription().catch(() => null);
  if (subscription && !isSubscribedWith(subscription, vapidPublicKey)) {
    await subscription.unsubscribe().catch(() => {});
    subscription = null;
  }
  status.value = subscription ? "on" : "off";
  // 補登記：伺服器那筆可能已被刪掉，或這台裝置換了帳號
  if (subscription) registerDevice(subscription).catch(() => {});
}

/** 使用者可能剛從設定裡解除封鎖回來 */
function recheckDenied() {
  if (!document.hidden && status.value === "denied") refreshStatus();
}

const listeners = new AbortController();
onMounted(async () => {
  if (!vapidPublicKey) return;
  refreshStatus();
  const { signal } = listeners;
  document.addEventListener("visibilitychange", recheckDenied, { signal });
  // Android 安裝成 App 後，Chrome 在 App 啟動時才去問手機的設定，
  // 頁面打開當下讀到的可能還是舊的「封鎖」
  const permission = await navigator.permissions
    ?.query({ name: "notifications" })
    .catch(() => null);
  permission?.addEventListener("change", recheckDenied, { signal });
  recheckDenied();
});
onUnmounted(() => listeners.abort());
</script>

<template>
  <div
    v-if="status !== 'unsupported'"
    class="bg-base-200 mb-4 flex items-center gap-3 rounded-2xl px-4 py-3"
  >
    <Icon
      :name="status === 'on' ? 'heroicons:bell-alert' : 'heroicons:bell'"
      class="text-primary shrink-0 text-xl"
    />
    <p class="text-base-content min-w-0 flex-1 text-sm">
      <template v-if="status === 'on'">有回覆時會通知這台裝置</template>
      <template v-else-if="status === 'denied'">
        通知被封鎖了，請到手機或瀏覽器的設定裡允許，再關掉重開。
        <span class="mt-1 block">
          有用擋廣告的 App（例如
          AdGuard）嗎？請先暫時關閉，按下「開啟通知」後，再把它開回來。
        </span>
      </template>
      <template v-else-if="status === 'ios'">
        把網站加入主畫面，就能收到回覆通知
      </template>
      <template v-else-if="status === 'iosOutdated'">
        系統更新到 iOS 16.4 以上，才能收到回覆通知
      </template>
      <template v-else>管理員回覆時通知我</template>
    </p>
    <NuxtLink
      v-if="status === 'ios'"
      to="/pwa"
      class="btn btn-primary btn-sm shrink-0"
      >看教學</NuxtLink
    >
    <button
      v-else-if="status === 'on' || status === 'off'"
      type="button"
      class="btn btn-sm shrink-0"
      :class="status === 'on' ? 'btn-ghost' : 'btn-primary'"
      :disabled="isBusy"
      @click="handleToggle"
    >
      {{ status === "on" ? "關閉通知" : "開啟通知" }}
    </button>
  </div>
</template>
