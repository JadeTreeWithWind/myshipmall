/** 商城頁的 useAsyncData key；匯入後要用同一組 key 換掉舊資料 */
export const shopKeys = (shopId: string) => ({
  shop: `shop-${shopId}`,
  products: `shop-products-${shopId}`,
});
