-- ============================================================
-- Step 13：處理 Supabase Advisor 的警告，移除沒在用的欄位與索引
-- 可重複執行。先重跑 04_hardening.sql（評論權限有改），再跑這份。
-- 新舊版網站都不受影響，上線前後都能執行。
-- ============================================================

-- ── 全文搜尋沒有在用（搜尋走 pg_trgm），卻拖慢每次匯入 ──────
DROP TRIGGER IF EXISTS trg_products_search_vector ON products;
DROP FUNCTION IF EXISTS public.update_product_search_vector();
ALTER TABLE products DROP COLUMN IF EXISTS search_vector; -- 索引會一起移除

-- ── 沒有查詢用到的索引；click_count 每次點擊都要更新，更不該有 ──
DROP INDEX IF EXISTS idx_products_click_count;
DROP INDEX IF EXISTS idx_products_max_price;

-- ── 外鍵補索引：商城頁列商品、刪除商城或帳號時會用到 ────────
CREATE INDEX IF NOT EXISTS idx_products_shop_id ON products (shop_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id  ON reviews (user_id);

-- ── 固定 search_path；線上的版本是手動建的，沒有這個設定 ────
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT oid::regprocedure AS sig FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace AND proname = 'increment_click_count'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', f.sig);
  END LOOP;
END $$;

-- ── 擴充套件移出 public；既有索引不受影響 ───────────────────
-- pg_net 不支援搬移，它的函式本來就在 net schema，警告可忽略
CREATE SCHEMA IF NOT EXISTS extensions;
ALTER EXTENSION pg_trgm SET SCHEMA extensions;

-- ── 規格和圖片跟著商品走：商品下架後，訪客也讀不到 ──────────
-- 子查詢會套用 products 自己的 policy（只看得到上架商品）
DROP POLICY IF EXISTS "product_specs_anon_select" ON product_specs;
CREATE POLICY "product_specs_anon_select" ON product_specs FOR SELECT
  USING (EXISTS (SELECT 1 FROM products p WHERE p.id = product_id));
DROP POLICY IF EXISTS "product_images_anon_select" ON product_images;
CREATE POLICY "product_images_anon_select" ON product_images FOR SELECT
  USING (EXISTS (SELECT 1 FROM products p WHERE p.id = product_id));
