import type { H3Event } from "h3";

const PAGE = 1000; // Supabase 單次查詢上限
const MAX_ROWS = 20_000; // sitemap 規格上限是 50,000 個網址

// 整份要查很多次資料庫，1 小時內重複使用
const cached = createMemoryCache<string>(3600);

async function loadRows(event: H3Event, table: "products" | "shops") {
  const supabase = serviceClient(event);
  const rows: { id: string; updated_at: string }[] = [];

  while (rows.length < MAX_ROWS) {
    const q = supabase.from(table).select("id, updated_at");
    const { data, error } = await (
      table === "products"
        ? q.eq("status", PRODUCT_STATUS.ACTIVE)
        : q.is("closed_at", null)
    )
      .order("updated_at", { ascending: false })
      .order("id")
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw dbError(error);
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return rows;
}

async function buildSitemap(event: H3Event) {
  const { siteUrl } = useRuntimeConfig(event).public;
  const [shops, products] = await Promise.all([
    loadRows(event, "shops"),
    loadRows(event, "products"),
  ]);

  const url = (path: string, lastmod?: string) =>
    `<url><loc>${siteUrl}${path}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ""}</url>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[
  ...["/", "/about", "/terms", "/pwa", "/articles"].map((path) => url(path)),
  ...ARTICLES.map((a) => url(`/articles/${a.slug}`, a.updated)),
  ...CATEGORIES.map((c) => url(`/search?category=${c.value}`)),
  ...shops.map((s) => url(`/shop/${s.id}`, s.updated_at)),
  ...products.map((p) => url(`/product/${p.id}`, p.updated_at)),
].join("\n")}
</urlset>`;
}

export default defineEventHandler(async (event) => {
  // 先查完再設標頭：失敗的回應不能讓瀏覽器存起來
  const sitemap = await cached("all", () => buildSitemap(event));
  setHeader(event, "Content-Type", "application/xml; charset=utf-8");
  setHeader(event, "Cache-Control", "public, max-age=3600");
  return sitemap;
});
