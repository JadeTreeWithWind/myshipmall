import type { ShopData } from "../utils/types";

interface ClaimedShop {
  id: string;
  external_id: string;
}

const MARK_FUNCTIONS = {
  closed: "mark_shop_closed",
  empty: "mark_shop_empty",
} as const;

/**
 * 重抓 1 個最久沒檢查的商城，由資料庫排程呼叫（supabase/06_shop_refresh.sql）。
 * 不需要密鑰：不收任何參數，間隔限制在 claim_shop_to_refresh() 裡，外人多打也沒有效果。
 */
export default defineEventHandler(async (event) => {
  const supabase = serviceClient(event);

  const claim = await supabase.rpc("claim_shop_to_refresh");
  if (claim.error) throw dbError(claim.error);
  const shop: ClaimedShop | undefined = claim.data?.[0];
  if (!shop) return { status: "idle" };

  let shopData: ShopData;
  try {
    shopData = await scrapeMyship(shop.external_id);
  } catch (err) {
    const { data, message } = err as {
      data?: ScrapeErrorData;
      message?: string;
    };

    // 關閉：先下架，6 天後仍關閉才刪。沒商品：隔天再確認一次才下架商品
    if (data?.reason) {
      const marked = await supabase.rpc(MARK_FUNCTIONS[data.reason], {
        p_id: shop.id,
      });
      if (marked.error) throw dbError(marked.error);
      return { status: marked.data as string };
    }

    // 連不上、被擋、改版都不動資料，1 天後再試
    console.error("[refresh-shop]", shop.external_id, message);
    return { status: "skipped" };
  }

  const { error } = await supabase.rpc("upsert_shop_with_products", {
    p_data: shopData,
  });
  if (error) throw dbError(error);
  return { status: "updated" };
});
