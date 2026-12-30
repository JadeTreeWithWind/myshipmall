import type { H3Event } from "h3";

async function loadShop(event: H3Event, id: string) {
  const { data, error } = await serviceClient(event)
    .from("shops")
    .select("id, name, image_url, description, shop_url, updated_at")
    .eq("id", id)
    .is("closed_at", null)
    .maybeSingle();
  if (error) throw dbError(error);
  return data;
}

export default defineEventHandler(async (event): Promise<ShopDetail> => {
  const id = requireUuid(getRouterParam(event, "id"), "商城 ID");
  const shop = await cachedRead(
    event,
    `shop:${id.toLowerCase()}`,
    600,
    () => loadShop(event, id),
    (value) => value?.id,
  );
  if (!shop) throw createError({ statusCode: 404, message: "商城不存在" });

  // 瀏覽器不存：剛重新匯入的人要馬上看到新內容
  setHeader(event, "Cache-Control", "no-cache");
  return shop;
});
