-- ============================================================
-- Step 15：次數限制與購買點擊改在資料庫裡一次完成
-- 可重複執行。要先跑這份再部署程式，否則匯入、聯絡、評論、開啟通知、記錄購買點擊都會失敗。
-- 舊版網站不受影響。
-- ============================================================

-- 原本存在 Cloudflare KV，讀和寫是分開的，同時送很多請求就能超過上限。
-- UNLOGGED：掉了只是重新計算，換來寫入更快
CREATE UNLOGGED TABLE IF NOT EXISTS rate_limits (
  key        text        PRIMARY KEY, -- 用途:IP
  count      int         NOT NULL DEFAULT 1,
  expires_at timestamptz NOT NULL
);

-- 含 IP，不建 policy：只有 server 的 secret key 能用
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON rate_limits FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limits TO service_role;

-- ── 記一次，並回傳還在不在上限內；從第一次算起，1 小時後歸零 ──
CREATE OR REPLACE FUNCTION public.hit_rate_limit(p_key text, p_limit int)
RETURNS boolean
LANGUAGE sql SET search_path = public, pg_temp
AS $$
  INSERT INTO rate_limits AS r (key, expires_at)
  VALUES (p_key, now() + interval '1 hour')
  ON CONFLICT (key) DO UPDATE SET
    count      = CASE WHEN r.expires_at <= now() THEN 1 ELSE r.count + 1 END,
    expires_at = CASE WHEN r.expires_at <= now() THEN EXCLUDED.expires_at ELSE r.expires_at END
  RETURNING count <= p_limit;
$$;

-- ── 記錄購買點擊 ────────────────────────────────────────────
-- 次數改由 rate_limits 算，purchase_clicks 不再寫入，舊資料由 05_ip_cleanup.sql 清掉。
-- 同一 IP 每小時：同一商品最多 3 次，全站最多 200 次（手機網路很多人共用 IP，不能太低）
CREATE OR REPLACE FUNCTION public.record_click(p_id uuid, p_ip text)
RETURNS text -- ok、limited、missing
LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT hit_rate_limit('click:' || p_ip, 200) THEN RETURN 'limited'; END IF;
  IF NOT EXISTS (SELECT 1 FROM products WHERE id = p_id AND status = 1) THEN
    RETURN 'missing';
  END IF;
  IF NOT hit_rate_limit('click:' || p_ip || ':' || p_id, 3) THEN RETURN 'limited'; END IF;

  PERFORM increment_click_count(p_id);
  RETURN 'ok';
END;
$$;

-- product_category 只有匯入時的 trigger 會用；開放給訪客的話，丟很長的字就能吃光 CPU
REVOKE EXECUTE ON FUNCTION public.hit_rate_limit(text, int), public.record_click(uuid, text),
  public.product_category(text, text, int)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hit_rate_limit(text, int), public.record_click(uuid, text),
  public.product_category(text, text, int)
  TO service_role;

-- ── 每天清掉過期的紀錄（19:00 UTC，台灣凌晨 3 點）───────────
SELECT cron.schedule(
  'purge-rate-limits',
  '0 19 * * *',
  $$DELETE FROM public.rate_limits WHERE expires_at < now()$$
);
