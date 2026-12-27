/**
 * 可選的主題。value 要和 main.css 的主題名稱一致；
 * lofi、halloween 是舊名稱，改掉會讓使用者存在瀏覽器的選擇失效。
 * color 是頁首顏色，用在色票和手機狀態列
 */
export const THEMES = [
  { value: "lofi", label: "湖水綠", color: "#1d7580" },
  { value: "wine", label: "酒紅", color: "#b23a65" },
  { value: "halloween", label: "深色", color: "#182224" },
] as const;

export type ThemeName = (typeof THEMES)[number]["value"];

const DEFAULT_THEME = THEMES[0];

/**
 * 首次載入的主題由 nuxt.config.ts 的 inline script 決定，這裡只負責同步與切換
 * @returns 目前的主題，以及同步與切換函式
 */
export function useTheme() {
  const themeName = useState<ThemeName>("theme", () => DEFAULT_THEME.value);
  const theme = computed(
    () => THEMES.find((t) => t.value === themeName.value) ?? DEFAULT_THEME,
  );

  /** 把畫面目前的主題讀回共用狀態 */
  function syncTheme() {
    const current = document.documentElement.getAttribute("data-theme");
    themeName.value =
      THEMES.find((t) => t.value === current)?.value ?? DEFAULT_THEME.value;
  }

  /** 換主題並記住選擇 */
  function setTheme(value: ThemeName) {
    themeName.value = value;
    document.documentElement.setAttribute("data-theme", value);
    localStorage.setItem("theme", value);
  }

  return { theme, syncTheme, setTheme };
}
