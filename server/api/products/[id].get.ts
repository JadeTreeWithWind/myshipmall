import type { H3Event } from "h3";

async function loadProduct(event: H3Event, id: string) {
  const { data, error } = await serviceClient(event)
    .from("products")
    .select(
      `
      id, name, description, main_image, min_price, max_price, click_count,
      shops!inner(id, name, shop_url, updated_at),
      product_specs(id, name, price, sale_price),
      product_images(id, url, ordering),
      reviews(count)
    `,
    )
    .eq("id", id)
    .eq("status", PRODUCT_STATUS.ACTIVE)
    .is("shops.closed_at", null)
    .maybeSingle();
  if (error) throw dbError(error);
  if (!data) return null;

  const { reviews, shops, ...product } = data;
  return {
    ...product,
    shop: shops as unknown as ProductDetail["shop"],
    review_count: reviews[0]?.count ?? 0,
  };
}

export default defineEventHandler(async (event): Promise<ProductDetail> => {
  const id = requireUuid(getRouterParam(event, "id"), "商品 ID");
  const product = await cachedRead(
    event,
    `product:${id.toLowerCase()}`,
    600,
    () => loadProduct(event, id),
    (value) => value?.shop.id,
  );
  if (!product) throw createError({ statusCode: 404, message: "商品不存在" });

  // 瀏覽器不存：剛評論完的人要馬上看到自己的評論
  setHeader(event, "Cache-Control", "no-cache");
  return product;
});
