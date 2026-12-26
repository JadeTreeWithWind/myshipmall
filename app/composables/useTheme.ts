const LIGHT = "lofi";
const DARK = "halloween";

/**
 * 首次載入的主題由 nuxt.config.ts 的 inline script 決定，這裡只負責同步與切換
 * @returns 是否為深色，以及同步與切換函式
 */
export function useTheme() {
  const theme = useState("theme", () => DARK);
  const isDark = computed(() => theme.value === DARK);

  /** 把畫面目前的主題讀回共用狀態 */
  function syncTheme() {
    theme.value = document.documentElement.getAttribute("data-theme") ?? DARK;
  }

  /** 切換深淺色並記住選擇 */
  function toggleTheme() {
    theme.value = isDark.value ? LIGHT : DARK;
    document.documentElement.setAttribute("data-theme", theme.value);
    localStorage.setItem("theme", theme.value);
  }

  return { isDark, syncTheme, toggleTheme };
}
