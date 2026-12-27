export const PRODUCT_CARD_COLUMNS =
  "id, name, main_image, min_price, max_price, on_sale, click_count, updated_at, shops!inner(id, name)";

/**
 * 把 join 出來的 shops 攤平成商品卡片格式
 * @param row 用 PRODUCT_CARD_COLUMNS 查出來的一列
 * @returns 商品卡片資料
 */
export function toProductCard(row: Record<string, unknown>) {
  const { shops, ...product } = row;
  const shop = shops as { id: string; name: string } | null;
  return {
    ...product,
    shop_name: shop?.name ?? "",
    shop_id: shop?.id ?? "",
  } as ProductCardData;
}
