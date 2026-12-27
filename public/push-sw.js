// 手機通知專用的 Service Worker，由 app/utils/push.ts 註冊。
// 和快取用的 sw.js 分開：那支是套件產生的，沒有地方能加自己的程式。
// 伺服器只送「有回覆」的訊號，文字寫在這裡
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("管理員回覆了你的訊息", {
      body: "點這裡查看回覆",
      icon: "/pwa-192x192.png",
      lang: "zh-Hant",
      tag: "reply", // 連續幾則只留一個
      renotify: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/messages"));
});
