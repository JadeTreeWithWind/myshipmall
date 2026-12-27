import type { H3Event } from "h3";

// 候選清單快取 10 分鐘，每次請求只重新抽選
const cached = createMemoryCache<ShopCardData[]>(600);

async function loadPool(event: H3Event): Promise<ShopCardData[]> {
  // ponytail: 一次讀全部賣場（目前約 300 家，PostgREST 上限 1000）；破千時改由 DB function 抽選
  const { data, error } = await serviceClient(event)
    .from("shops")
    // 兩份 products 都要取別名，否則排序會套到算件數的那份而出錯
    .select(
      "id, name, image_url, photos:products!inner(main_image), counted:products(count)",
    )
    .is("closed_at", null)
    .eq("photos.status", PRODUCT_STATUS.ACTIVE)
    .neq("photos.category", ADDON_CATEGORY)
    .like("photos.main_image", "http%")
    .order("hot_score", { referencedTable: "photos", ascending: false })
    .order("id", { referencedTable: "photos" })
    .limit(SHOP_CARD_IMAGES * 2, { referencedTable: "photos" })
    .eq("counted.status", PRODUCT_STATUS.ACTIVE)
    .neq("counted.category", ADDON_CATEGORY);
  if (error) throw dbError(error);

  return (
    data
      .map(({ photos, counted, ...shop }) => ({
        ...shop,
        product_count: counted[0]?.count ?? 0,
        images: photos.map((p) => p.main_image as string),
      }))
      // 圖不夠排滿一張卡片的賣場不推薦
      .filter((shop) => shop.images.length >= SHOP_CARD_IMAGES)
  );
}

export default defineEventHandler(async (event) => {
  const count = toInt(getQuery(event).count, 6, 1, 20);
  const pool = await cached("all", () => loadPool(event));
  setHeader(event, "Cache-Control", "no-store");
  return pickRandom(pool, count);
});
