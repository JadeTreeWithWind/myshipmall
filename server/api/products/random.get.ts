import type { H3Event } from "h3";

// 候選清單（熱門前 200 筆）快取 5 分鐘，每次請求只重新抽選
const cached = createMemoryCache<ProductCardData[]>(300);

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
  const pool = [...(await cached("all", () => loadPool(event)))];

  // Fisher–Yates：只洗需要的前幾筆
  const picked = Math.min(count, pool.length);
  for (let i = 0; i < picked; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }

  setHeader(event, "Cache-Control", "no-store");
  return pool.slice(0, picked);
});
