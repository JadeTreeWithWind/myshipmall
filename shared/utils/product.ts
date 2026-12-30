/** 商品卡片需要的資料（/api/products/* 的回傳格式） */
export interface ProductCardData {
  id: string;
  name: string;
  main_image: string | null;
  min_price: number;
  max_price: number;
  on_sale: boolean;
  shop_name: string;
  shop_id: string;
}

/** 商品頁需要的資料（/api/products/[id] 的回傳格式） */
export interface ProductDetail {
  id: string;
  name: string;
  description: string | null;
  main_image: string | null;
  min_price: number;
  max_price: number;
  click_count: number;
  shop: { id: string; name: string; shop_url: string; updated_at: string };
  product_specs: {
    id: string;
    name: string;
    price: number;
    sale_price: number;
  }[];
  product_images: { id: string; url: string; ordering: number }[];
  review_count: number;
}

/** products.status 的值 */
export const PRODUCT_STATUS = { HIDDEN: 0, ACTIVE: 1 } as const;

/** 商品排序方式與對應欄位 */
export const PRODUCT_SORTS = {
  popular: { column: "hot_score", ascending: false },
  newest: { column: "created_at", ascending: false },
  price_asc: { column: "min_price", ascending: true },
  price_desc: { column: "min_price", ascending: false },
} as const;

export type ProductSort = keyof typeof PRODUCT_SORTS;

export const DEFAULT_SORT: ProductSort = "popular";

/**
 * 商品分類。代號由資料庫的 product_category() 決定（supabase/08_shelf.sql），
 * 兩邊要一致。沒分到類的是 other，不列在選單
 */
export const CATEGORIES = [
  { value: "sweets", label: "甜點烘焙", icon: "heroicons:cake" },
  { value: "food", label: "生鮮美食", icon: "heroicons:shopping-bag" },
  { value: "drinks", label: "茶與咖啡", icon: "heroicons:beaker" },
  { value: "jewelry", label: "飾品水晶", icon: "heroicons:sparkles" },
  { value: "fashion", label: "服飾包包", icon: "heroicons:briefcase" },
  { value: "beauty", label: "美妝保養", icon: "heroicons:eye-dropper" },
  { value: "craft", label: "手作花藝", icon: "heroicons:scissors" },
  { value: "anime", label: "動漫周邊", icon: "heroicons:star" },
  { value: "home", label: "生活居家", icon: "heroicons:home-modern" },
  { value: "pet", label: "寵物用品", icon: "heroicons:heart" },
] as const;

/** 贈品、包材費、客訂等，只在商城頁顯示，不進全站列表 */
export const ADDON_CATEGORY = "addon";

/** 列表每頁筆數；前端用「不滿一頁」判斷到底了，所以前後端必須一致 */
export const PAGE_SIZE = 20;

/** 首頁一排貨架幾件商品 */
export const SHELF_SIZE = 10;
