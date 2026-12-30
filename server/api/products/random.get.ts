import type { H3Event } from "h3";

async function loadPool(event: H3Event) {
  const { data, error } = await serviceClient(event)
    .from("products")
    .select(PRODUCT_CARD_COLUMNS)
    .eq("status", PRODUCT_STATUS.ACTIVE)
    .neq("category", ADDON_CATEGORY)
    .order("hot_score", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id")
    .range(0, 199);
  if (error) throw dbError(error);
  return data.map(toProductCard);
}

export default defineEventHandler(async (event) => {
  const count = toInt(getQuery(event).count, 5, 1, 20);
  // 候選清單（熱門前 200 筆）存 30 分鐘，每次請求只重新抽選
  const pool = await cachedRead(event, "random-products", 1800, () =>
    loadPool(event),
  );
  setHeader(event, "Cache-Control", "no-store");
  return pickRandom(pool, count);
});
