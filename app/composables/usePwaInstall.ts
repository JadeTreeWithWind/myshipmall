export const usePwaInstall = () => {
  const deferredPrompt = useState<any>("pwa-prompt", () => null);
  const showInstallBanner = useState("pwa-show-banner", () => false);

  const initInstallPrompt = () => {
    if (import.meta.server) return;

    if (window.matchMedia("(display-mode: standalone)").matches) return;

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt.value = e;

      // 使用者 3 天內關掉過就不主動顯示（/pwa 頁仍可安裝）
      const dismissed = Number(localStorage.getItem("pwa-dismissed"));
      const hasShown = sessionStorage.getItem("pwa-shown"); // 同一次瀏覽只跳一次
      if (hasShown || Date.now() - dismissed <= 3 * 24 * 60 * 60 * 1000) return;
      sessionStorage.setItem("pwa-shown", "1");
      showInstallBanner.value = true;
    });

    window.addEventListener("appinstalled", () => {
      showInstallBanner.value = false;
      deferredPrompt.value = null;
    });
  };

  const install = async () => {
    if (!deferredPrompt.value) return;
    deferredPrompt.value.prompt();
    const { outcome } = await deferredPrompt.value.userChoice;
    if (outcome === "accepted") {
      showInstallBanner.value = false;
    }
    deferredPrompt.value = null;
  };

  const dismiss = () => {
    showInstallBanner.value = false;
    localStorage.setItem("pwa-dismissed", String(Date.now()));
  };

  return {
    deferredPrompt,
    showInstallBanner,
    initInstallPrompt,
    install,
    dismiss,
  };
};
