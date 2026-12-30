import type { H3Event } from "h3";

interface ClaimedShop {
  id: string;
  external_id: string;
}

// 何時下架、何時刪除，規則都在這兩個資料庫函式裡
const MARK_FUNCTIONS = {
  closed: "mark_shop_closed",
  empty: "mark_shop_empty",
} as const;

async function refreshShop(event: H3Event) {
  const supabase = serviceClient(event);

  const claim = await supabase.rpc("claim_shop_to_refresh");
  if (claim.error) throw dbError(claim.error);
  const shop: ClaimedShop | undefined = claim.data?.[0];
  if (!shop) return { status: "idle" };

  // 連不上時照樣丟出 502：領取時已先當作失敗，1 天後會重試
  const result = await scrapeMyship(shop.external_id).catch((err) => {
    console.error("[refresh-shop] 連不上賣貨便", shop.external_id);
    throw err;
  });

  switch (result.status) {
    case "ok": {
      const { data, error } = await supabase.rpc("upsert_shop_with_products", {
        p_data: result.shop,
      });
      if (error) throw dbError(error);
      // 都沒變就讓快取留著，不必重新讀取
      if (data.changed === false) return { status: "unchanged" };
      await markShopChanged(event, shop.id);
      return { status: "updated" };
    }
    case "closed":
    case "empty": {
      const { data, error } = await supabase.rpc(
        MARK_FUNCTIONS[result.status],
        {
          p_id: shop.id,
        },
      );
      if (error) throw dbError(error);
      await markShopChanged(event, shop.id);
      return { status: data as string };
    }
    // 維護、被擋、改版：不動資料，1 天後重試
    case "unreadable":
      console.error("[refresh-shop] 看不懂的頁面", shop.external_id);
      return { status: "skipped" };
  }
}

/**
 * 重抓 1 個最久沒檢查的商城，由資料庫排程呼叫（supabase/06_shop_refresh.sql）。
 * 不需要密鑰：不收任何參數，間隔限制在 claim_shop_to_refresh() 裡，外人多打也沒有效果。
 */
export default defineEventHandler((event) => {
  const work = refreshShop(event);
  // 領到名額後就算對方斷線也要做完，否則外人領了就斷線，排程永遠輪不到
  event.waitUntil(work.catch(() => {}));
  return work;
});
