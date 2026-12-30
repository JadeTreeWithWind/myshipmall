import type { H3Event } from "h3";

interface SearchParams {
  keyword: string;
  /** 只列這家商城的商品 */
  shopId?: string;
  category?: string;
  minPrice: number;
  /** 0 = 不限 */
  maxPrice: number;
  onSale: boolean;
  sort: ProductSort;
  offset: number;
  limit: number;
}

/**
 * 商城頁的第一頁有固定的 key，重新匯入後才刪得掉（confirm-import.post.ts）。
 * 其他查詢把所有條件放進 key，才不會拿到別人的結果
 */
function toCacheKey(params: SearchParams) {
  const { keyword, shopId, category, minPrice, maxPrice, onSale } = params;
  const isShopFirstPage =
    shopId &&
    !(keyword || category || minPrice || maxPrice || onSale) &&
    params.offset === 0 &&
    params.limit === PAGE_SIZE;
  return isShopFirstPage
    ? shopProductsCacheKey(shopId, params.sort)
    : `search:${JSON.stringify(params)}`;
}

async function searchProducts(event: H3Event, params: SearchParams) {
  const supabase = serviceClient(event);
  const { column, ascending } = PRODUCT_SORTS[params.sort];

  let query = supabase
    .from("products")
    .select(PRODUCT_CARD_COLUMNS)
    .eq("status", PRODUCT_STATUS.ACTIVE)
    .order(column, { ascending })
    // 約 9 成商品沒有點擊，熱門分數都是 0，再依上架時間排
    .order("created_at", { ascending: false })
    .order("id") // 同值時順序固定，分頁才不會重複或漏掉
    .range(params.offset, params.offset + params.limit - 1);

  // 贈品和包材費要搭配同一家的商品買，只在商城頁有意義
  if (params.shopId) query = query.eq("shop_id", params.shopId);
  else query = query.neq("category", ADDON_CATEGORY);

  if (params.category) query = query.eq("category", params.category);
  if (params.minPrice) query = query.gte("min_price", params.minPrice);
  if (params.maxPrice) query = query.lte("min_price", params.maxPrice);
  if (params.onSale) query = query.eq("on_sale", true);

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
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const sort = String(query.sort);

  const params: SearchParams = {
    keyword: toSearchKeyword(query.q).toLowerCase(),
    shopId: query.shop ? requireUuid(query.shop, "商城 ID") : undefined,
    // 不認得的分類當作沒選，快取的 key 才不會被亂塞
    category: CATEGORIES.find((c) => c.value === query.category)?.value,
    minPrice: toInt(query.min, 0, 0, 10_000_000),
    maxPrice: toInt(query.max, 0, 0, 10_000_000),
    onSale: query.sale === "1",
    sort: Object.hasOwn(PRODUCT_SORTS, sort)
      ? (sort as ProductSort)
      : DEFAULT_SORT,
    offset: toInt(query.offset, 0, 0, 100_000),
    limit: toInt(query.limit, PAGE_SIZE, 1, 100),
  };

  const products = await cachedRead(event, toCacheKey(params), 300, () =>
    searchProducts(event, params),
  );
  setHeader(
    event,
    "Cache-Control",
    // 商城列表不存：剛重新匯入的人要馬上看到新內容
    params.shopId
      ? "no-cache"
      : "public, max-age=300, stale-while-revalidate=60",
  );
  return products;
});
