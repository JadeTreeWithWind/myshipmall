import type { H3Event } from "h3";

/** 分類代號 → 該分類最熱門幾件商品的圖，前面的失效時前端會換下一張 */
type CategoryImages = Record<string, string[]>;

const IMAGES_PER_CATEGORY = 3;
const cached = createMemoryCache<CategoryImages>(600);

async function loadCategoryImages(event: H3Event): Promise<CategoryImages> {
  const supabase = serviceClient(event);
  const entries = await Promise.all(
    CATEGORIES.map(async ({ value }) => {
      const { data, error } = await supabase
        .from("products")
        .select("main_image")
        .eq("status", PRODUCT_STATUS.ACTIVE)
        .eq("category", value)
        .not("main_image", "is", null)
        .order("hot_score", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
        .limit(IMAGES_PER_CATEGORY);
      if (error) throw dbError(error);
      return [value, data.map((row) => row.main_image as string)] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export default defineEventHandler(async (event) => {
  // 先查完再設標頭：失敗的回應不能讓瀏覽器存起來
  const images = await cached("all", () => loadCategoryImages(event));
  setHeader(
    event,
    "Cache-Control",
    "public, max-age=600, stale-while-revalidate=60",
  );
  return images;
});
