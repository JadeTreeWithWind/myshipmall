-- ============================================================
-- Step 10：定期重抓商城，關閉的先下架、再刪除
-- 可重複執行。先跑這份，再重跑 02_functions.sql（會用到新欄位）。
-- ============================================================

ALTER TABLE shops ADD COLUMN IF NOT EXISTS checked_at timestamptz; -- 上次檢查成功的時間，NULL = 還沒檢查過
ALTER TABLE shops ADD COLUMN IF NOT EXISTS closed_at  timestamptz; -- 第一次發現關閉的時間，NULL = 營業中
ALTER TABLE shops ADD COLUMN IF NOT EXISTS claimed_at timestamptz; -- 上次被排程領取的時間，只用來限制頻率（匯入不會動到它）
ALTER TABLE shops ADD COLUMN IF NOT EXISTS empty_at   timestamptz; -- 上次發現「開著但沒商品」的時間
-- 分開寫，既有商城才會是 NULL（優先檢查）
ALTER TABLE shops ALTER COLUMN checked_at SET DEFAULT now();

-- 下架中的商城不公開
DROP POLICY IF EXISTS "shops_anon_select" ON shops;
CREATE POLICY "shops_anon_select" ON shops FOR SELECT USING (closed_at IS NULL);

-- ── 領取下一個要檢查的商城 ──────────────────────────────────
-- 全站 10 分鐘最多 1 個、同一商城至少隔 6 天，避免對賣貨便造成負擔
CREATE OR REPLACE FUNCTION public.claim_shop_to_refresh()
RETURNS TABLE (id uuid, external_id text)
LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
BEGIN
  -- 同時有多個請求時只放行一個
  IF NOT pg_try_advisory_xact_lock(hashtext('claim_shop_to_refresh')) THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM shops s WHERE s.claimed_at > now() - interval '10 minutes') THEN
    RETURN;
  END IF;

  -- 先當作失敗：1 天後可重試；抓取成功或確認關閉時才會改成 now()
  RETURN QUERY
  UPDATE shops t SET claimed_at = now(), checked_at = now() - interval '5 days'
  WHERE t.id = (
    SELECT s.id FROM shops s
    WHERE s.checked_at IS NULL OR s.checked_at < now() - interval '6 days'
    ORDER BY s.checked_at NULLS FIRST, s.updated_at
    LIMIT 1
  )
  RETURNING t.id, t.external_id;
END;
$$;

-- ── 近 3 小時內有商城抓成功，才相信「關閉」「沒商品」是真的 ──
-- 賣貨便故障或改版時，所有商城看起來都會像關閉或沒商品
CREATE OR REPLACE FUNCTION public.is_scrape_trusted()
RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM shops WHERE imported_at > now() - interval '3 hours');
$$;

-- ── 商城已關閉：第一次先下架，6 天後還是關閉才刪除 ──────────
-- 刪除會連同商品、規格、圖片、評論一起移除（ON DELETE CASCADE）
CREATE OR REPLACE FUNCTION public.mark_shop_closed(p_id uuid)
RETURNS text
LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
BEGIN
  -- 不動資料；checked_at 維持領取時的值，1 天後重試
  IF NOT is_scrape_trusted() THEN RETURN 'skipped'; END IF;

  DELETE FROM shops WHERE id = p_id AND closed_at < now() - interval '6 days';
  IF FOUND THEN RETURN 'deleted'; END IF;

  UPDATE shops SET closed_at = now(), checked_at = now()
  WHERE id = p_id AND closed_at IS NULL;
  IF NOT FOUND THEN
    UPDATE shops SET checked_at = now() WHERE id = p_id;
    RETURN 'waiting';
  END IF;

  UPDATE products SET status = 0 WHERE shop_id = p_id AND status = 1;
  RETURN 'hidden';
END;
$$;

-- ── 商城開著但沒有商品：隔天再確認一次才下架商品，不刪商城 ──
CREATE OR REPLACE FUNCTION public.mark_shop_empty(p_id uuid)
RETURNS text
LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
BEGIN
  -- 頁面打得開就不算關閉，刪除的倒數要歸零
  UPDATE shops SET closed_at = NULL WHERE id = p_id AND closed_at IS NOT NULL;

  IF NOT is_scrape_trusted() THEN RETURN 'skipped'; END IF;

  -- 匯入成功後、或上次紀錄超過 14 天，都要重新計算
  UPDATE shops SET empty_at = now()
  WHERE id = p_id AND (empty_at IS NULL OR empty_at < imported_at OR empty_at < now() - interval '14 days');
  IF FOUND THEN RETURN 'waiting'; END IF;

  UPDATE products SET status = 0 WHERE shop_id = p_id AND status = 1;
  UPDATE shops SET checked_at = now(), updated_at = now() WHERE id = p_id;
  RETURN 'empty';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_shop_to_refresh(), public.mark_shop_closed(uuid),
  public.mark_shop_empty(uuid), public.is_scrape_trusted()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_shop_to_refresh(), public.mark_shop_closed(uuid),
  public.mark_shop_empty(uuid), public.is_scrape_trusted()
  TO service_role;

-- ── 每 15 分鐘呼叫網站一次；300 多個商城約 3～4 天輪完，同一商城仍至少隔 6 天 ──
-- 停用：SELECT cron.unschedule('refresh-shop');
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
SELECT cron.schedule(
  'refresh-shop',
  '*/15 * * * *',
  $$SELECT net.http_post(url := 'https://myshipmall.org/api/refresh-shop', timeout_milliseconds := 60000)$$
);
