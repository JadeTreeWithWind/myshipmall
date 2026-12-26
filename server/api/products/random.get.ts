import type { H3Event } from "h3";

// 候選清單（熱門前 200 筆）快取 5 分鐘，每次請求只重新抽選
const loadPool = defineCachedFunction(
  async (event: H3Event) => {
    const { data, error } = await serviceClient(event)
      .from("products")
      .select(PRODUCT_CARD_COLUMNS)
      .eq("status", PRODUCT_STATUS.ACTIVE)
      .order("click_count", { ascending: false })
      .order("id")
      .range(0, 199);
    if (error) throw dbError(error);
    return data.map(toProductCard);
  },
  { name: "random-pool", getKey: () => "all", maxAge: 300, swr: false },
);

export default defineEventHandler(async (event) => {
  const count = toInt(getQuery(event).count, 5, 1, 20);
  const pool = [...(await loadPool(event))];

  // Fisher–Yates：只洗需要的前幾筆
  const picked = Math.min(count, pool.length);
  for (let i = 0; i < picked; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }

  setHeader(event, "Cache-Control", "no-store");
  return pool.slice(0, picked);
});
