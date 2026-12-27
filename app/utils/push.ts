// 沒有任何頁面在這個路徑下，才不會搶走快取用的 sw.js 管的頁面
const PUSH_SCOPE = "/push/";

/** 註冊通知用的 Service Worker，等它啟動後才能訂閱 */
export async function registerPushWorker() {
  const registration = await navigator.serviceWorker.register("/push-sw.js", {
    scope: PUSH_SCOPE,
  });
  const worker = registration.installing ?? registration.waiting;
  if (!registration.active && worker) {
    await new Promise<void>((resolve) => {
      const check = () => {
        // redundant = 安裝失敗，接下來的訂閱會丟出錯誤
        if (worker.state === "activated" || worker.state === "redundant") {
          resolve();
        }
      };
      worker.addEventListener("statechange", check);
      check();
    });
  }
  return registration;
}

/** 訂閱是不是用這把公鑰建立的；網站換過金鑰後，舊的訂閱就收不到通知了 */
export function isSubscribedWith(
  { options }: Pick<PushSubscription, "options">,
  publicKey: string,
) {
  const key = options.applicationServerKey;
  if (!key) return true; // 瀏覽器沒提供就無從比對
  return (
    btoa(String.fromCharCode(...new Uint8Array(key)))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "") === publicKey.replace(/=+$/, "")
  );
}

/** 這台裝置目前的通知訂閱；不支援或沒開啟時為 null */
export async function getPushSubscription() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return null;
  }
  const registration =
    await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
  // 找不到時瀏覽器會改給範圍更大的 sw.js，那支沒有訂閱，結果一樣是 null
  return (await registration?.pushManager.getSubscription()) ?? null;
}
