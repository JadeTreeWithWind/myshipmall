// ponytail: supabase-js 一定會帶進即時通訊和檔案儲存，本站的前端都沒用到，
// 打包時換成這些空殼，主程式少約 15%（設定在 nuxt.config.ts 的 vite.resolve.alias）。
// 之後前端要用 supabase.channel() 或 supabase.storage，就把 alias 拿掉。
export class RealtimeClient {
  setAuth() {}
}
export class StorageClient {}
export class StorageApiError extends Error {}
