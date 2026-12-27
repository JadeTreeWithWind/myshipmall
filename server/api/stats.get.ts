import type { H3Event } from "h3";

const cached = createMemoryCache<{ products: number; shops: number }>(300);

async function loadStats(event: H3Event) {
  const supabase = serviceClient(event);
  const [products, shops] = await Promise.all([
    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("status", PRODUCT_STATUS.ACTIVE),
    supabase
      .from("shops")
      .select("id", { count: "exact", head: true })
      .is("closed_at", null),
  ]);
  if (products.error || shops.error) {
    throw dbError(products.error ?? shops.error);
  }
  return { products: products.count ?? 0, shops: shops.count ?? 0 };
}

export default defineEventHandler(async (event) => {
  // 先查完再設標頭：失敗的回應不能讓瀏覽器存起來
  const stats = await cached("all", () => loadStats(event));
  setHeader(
    event,
    "Cache-Control",
    "public, max-age=300, stale-while-revalidate=60",
  );
  return stats;
});
