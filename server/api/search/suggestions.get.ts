import type { H3Event } from "h3";

const POPULAR_LIMIT = 10;
const cached = createMemoryCache<string[]>(600);

async function loadPopularKeywords(event: H3Event) {
  const { data, error } = await serviceClient(event)
    .from("products")
    .select("name, hot_score")
    .eq("status", PRODUCT_STATUS.ACTIVE)
    .neq("category", ADDON_CATEGORY)
    .gt("hot_score", 0)
    .order("hot_score", { ascending: false })
    .limit(500);
  if (error) throw dbError(error);
  return rankKeywords(data);
}

/** 沒輸入時回傳熱門關鍵字；有輸入時回傳名稱相符的關鍵字、商品與商城 */
export default defineEventHandler(async (event): Promise<SearchSuggestions> => {
  const input = String(getQuery(event).q ?? "").trim();
  const popular = await cached("all", () => loadPopularKeywords(event));

  if (!input) {
    setHeader(event, "Cache-Control", "public, max-age=600");
    return {
      keywords: popular.slice(0, POPULAR_LIMIT),
      products: [],
      shops: [],
    };
  }

  const supabase = serviceClient(event);
  const pattern = `%${toSearchKeyword(input)}%`;
  const [products, shops] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, main_image")
      .eq("status", PRODUCT_STATUS.ACTIVE)
      .neq("category", ADDON_CATEGORY)
      .ilike("name", pattern)
      .order("hot_score", { ascending: false })
      .order("id")
      .limit(5),
    supabase
      .from("shops")
      .select("id, name, image_url")
      .is("closed_at", null)
      .ilike("name", pattern)
      .order("id")
      .limit(3),
  ]);
  if (products.error || shops.error) {
    throw dbError(products.error ?? shops.error);
  }

  setHeader(event, "Cache-Control", "public, max-age=60");
  return {
    keywords: popular
      .filter((k) => k !== input && k.includes(input))
      .slice(0, 3),
    products: products.data,
    shops: shops.data,
  };
});
