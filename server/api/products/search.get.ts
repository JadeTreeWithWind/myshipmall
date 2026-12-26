import type { H3Event } from "h3";

interface SearchParams {
  keyword: string;
  /** 只列這家商城的商品 */
  shopId?: string;
  sort: ProductSort;
  offset: number;
  limit: number;
}

const searchProducts = defineCachedFunction(
  async (event: H3Event, params: SearchParams) => {
    const supabase = serviceClient(event);
    const { column, ascending } = PRODUCT_SORTS[params.sort];

    let query = supabase
      .from("products")
      .select(PRODUCT_CARD_COLUMNS)
      .eq("status", PRODUCT_STATUS.ACTIVE)
      .order(column, { ascending })
      .order("id") // 同值時順序固定，分頁才不會重複或漏掉
      .range(params.offset, params.offset + params.limit - 1);

    if (params.shopId) query = query.eq("shop_id", params.shopId);

    if (params.keyword) {
      // PostgREST 的 or() 不能跨表，先找出名稱符合的商城
      // ponytail: 最多比對 100 家，避免網址過長；商城很多時改用 DB function join
      const { data: shops, error } = await supabase
        .from("shops")
        .select("id")
        .ilike("name", `%${params.keyword}%`)
        .order("id")
        .limit(100);
      if (error) throw dbError(error);

      query = shops.length
        ? query.or(
            `name.ilike."%${params.keyword}%",shop_id.in.(${shops.map((s) => s.id).join(",")})`,
          )
        : query.ilike("name", `%${params.keyword}%`);
    }

    const { data, error } = await query;
    if (error) throw dbError(error);
    return data.map(toProductCard);
  },
  {
    name: "product-list",
    maxAge: 120,
    swr: false,
    getKey: (_event, params) => `${params.sort}:${params.limit}`,
    // 只快取全站列表第一頁：key 不含關鍵字和商城，其他情況快取會拿到別人的結果
    shouldBypassCache: (_event, params) =>
      !!params.keyword || !!params.shopId || params.offset > 0,
  },
);

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const sort = String(query.sort);

  const params: SearchParams = {
    // 會影響 PostgREST 語法的字元換成 _（比對任一字元），原文仍找得到
    keyword: String(query.q ?? "")
      .trim()
      .slice(0, 50)
      .replace(/[%*,()"\\]/g, "_"),
    shopId: query.shop ? requireUuid(query.shop, "商城 ID") : undefined,
    sort: Object.hasOwn(PRODUCT_SORTS, sort)
      ? (sort as ProductSort)
      : DEFAULT_SORT,
    offset: toInt(query.offset, 0, 0, 100_000),
    limit: toInt(query.limit, PAGE_SIZE, 1, 100),
  };

  const products = await searchProducts(event, params);
  setHeader(
    event,
    "Cache-Control",
    `public, max-age=${params.keyword || params.shopId ? 30 : 120}, stale-while-revalidate=60`,
  );
  return products;
});
