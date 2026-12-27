import xss from "xss";

/**
 * 過濾 HTML 內容，防止 XSS 攻擊。
 * 只保留 allowList 內的格式標籤；不允許 class，避免外部內容用本站樣式蓋住畫面
 * 移除 script, onclick 等危險內容。
 * <a> 連結會由 ExternalLinkGuard 元件攔截，在跳轉前顯示確認彈窗。
 */
export function useSanitize() {
  const options = {
    allowList: {
      a: ["href", "title", "target"],
      b: [],
      blockquote: [],
      br: [],
      em: [],
      i: [],
      img: ["src", "alt", "title", "width", "height"],
      li: [],
      ol: [],
      p: [],
      strong: [],
      ul: [],
      span: [],
      div: [],
    },
    stripIgnoreTag: true,
    stripIgnoreTagBody: ["script", "style"],
    // rel 和 loading 不在 allowList，外部內容自己寫的會被移除，不會重複
    onTag(tag: string, html: string, { isClosing }: { isClosing?: boolean }) {
      if (isClosing) return;
      const extra =
        tag === "a"
          ? 'rel="noopener noreferrer nofollow ugc"'
          : tag === "img" && 'loading="lazy"';
      if (!extra) return;
      return xss(html, { allowList: options.allowList }).replace(
        /^<\w+/,
        `$& ${extra}`,
      );
    },
  };

  function sanitize(html: string): string {
    return xss(html, options);
  }

  return { sanitize };
}
