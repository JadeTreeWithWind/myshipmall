/** 假的 Cloudflare Cache API 和它需要的設定，用 Object.assign 放到 globalThis */
export function fakeCaches() {
  const store = new Map<string, string>();
  return {
    caches: {
      open: async () => ({
        match: async (url: string) =>
          store.has(url) ? new Response(store.get(url)) : undefined,
        put: async (url: string, res: Response) => {
          store.set(url, await res.text());
        },
        delete: async (url: string) => store.delete(url),
      }),
    },
    useRuntimeConfig: () => ({
      app: { buildId: "test" },
      public: { siteUrl: "https://example.com" },
    }),
  };
}
