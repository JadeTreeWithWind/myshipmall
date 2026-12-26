// 依序比對：註解、整段 script/style/title、其他標籤。
// 屬性值與 script 內容會被整段吃掉，商品名稱裡的「<script」就不會被當成真的標籤
const HTML_TOKEN =
  /<!--[\s\S]*?-->|<(script|style|title)(?=[\s>])(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>|<[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi;

/**
 * 只替真正的 script 標籤加上 nonce
 * @param html unhead 產生的標籤（屬性值已跳脫引號）
 * @param nonce 本次回應的一次性代碼
 * @returns 加上 nonce 的 HTML
 */
export const addNonce = (html: string, nonce: string) =>
  html.replace(HTML_TOKEN, (token, tag?: string) =>
    tag?.toLowerCase() === "script"
      ? `<script nonce="${nonce}"${token.slice("<script".length)}`
      : token,
  );

/**
 * 每次輸出 HTML 時產生一次性 nonce，只有本站自己的 inline script 能執行。
 * 其他安全標頭在 nuxt.config.ts 的 routeRules。
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("render:html", (html, { event }) => {
    if (import.meta.dev) return; // 開發工具需要 eval 與 websocket

    const nonce = btoa(
      String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))),
    );
    const withNonce = (chunk: string) => addNonce(chunk, nonce);

    // 不處理 html.body：裡面有外部匯入的內容，混進來的 script 不該拿到 nonce
    html.head = html.head.map(withNonce);
    html.bodyPrepend = html.bodyPrepend.map(withNonce);
    html.bodyAppend = html.bodyAppend.map(withNonce);

    const { supabaseUrl } = useRuntimeConfig(event).public;
    setResponseHeader(
      event,
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        `script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com https://static.cloudflareinsights.com`,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: https:",
        `connect-src 'self' ${supabaseUrl} https://cloudflareinsights.com`,
        "frame-src https://challenges.cloudflare.com",
        "worker-src 'self'",
        "manifest-src 'self'",
      ].join("; "),
    );
  });

  nitroApp.hooks.hook("render:response", (response) => {
    delete response.headers?.["x-powered-by"];
  });
});
