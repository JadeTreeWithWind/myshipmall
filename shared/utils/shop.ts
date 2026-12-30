/** 賣場卡片需要的資料（/api/shops/random 的回傳格式） */
export interface ShopCardData {
  id: string;
  name: string;
  image_url: string | null;
  product_count: number;
  /** 最熱門幾件商品的圖，前三張是門面，其餘是失效時的備用 */
  images: string[];
}

/** 商城頁需要的資料（/api/shops/[id] 的回傳格式） */
export interface ShopDetail {
  id: string;
  name: string;
  image_url: string | null;
  description: string | null;
  shop_url: string;
  updated_at: string;
}

/** 賣場卡片並排幾張商品圖 */
export const SHOP_CARD_IMAGES = 3;
