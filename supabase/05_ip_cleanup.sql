-- ============================================================
-- Step 9：定期清除 IP 記錄（對應使用條款「會定期自動清除」）
-- 可重複執行；同名排程會被更新，不會重複建立。
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;

-- purchase_clicks 只用來算「過去 1 小時點幾次」，超過 1 天就沒用了。
-- 執行過 11_rate_limit.sql 並部署新版後不再寫入，這個排程只負責清掉剩下的舊資料。
-- 商品熱度存在 products.click_count 與 hot_score，不受影響。
-- 每半年執行一次：1、7 月 1 日 19:00 UTC（台灣 2 日凌晨 3 點）。IP 最久會留約半年。
SELECT cron.schedule(
  'purge-purchase-clicks',
  '0 19 1 1,7 *',
  $$DELETE FROM public.purchase_clicks WHERE clicked_at < now() - interval '1 day'$$
);
