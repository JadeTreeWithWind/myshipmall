/** 商品卡片需要的資料（/api/products/* 的回傳格式） */
export interface ProductCardData {
  id: string;
  name: string;
  main_image: string | null;
  min_price: number;
  max_price: number;
  click_count: number;
  updated_at: string;
  shop_name: string;
  shop_id: string;
}

/** products.status 的值 */
export const PRODUCT_STATUS = { HIDDEN: 0, ACTIVE: 1 } as const;

/** 商品排序方式與對應欄位 */
export const PRODUCT_SORTS = {
  popular: { column: "click_count", ascending: false },
  newest: { column: "updated_at", ascending: false },
  price_asc: { column: "min_price", ascending: true },
  price_desc: { column: "max_price", ascending: false },
} as const;

export type ProductSort = keyof typeof PRODUCT_SORTS;

export const DEFAULT_SORT: ProductSort = "popular";

/** 列表每頁筆數；前端用「不滿一頁」判斷到底了，所以前後端必須一致 */
export const PAGE_SIZE = 20;
