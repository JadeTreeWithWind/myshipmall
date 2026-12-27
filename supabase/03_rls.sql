-- ============================================================
-- Step 7：Row Level Security (RLS) 政策
-- ============================================================

-- ── shops ────────────────────────────────────────────────────
ALTER TABLE shops ENABLE ROW LEVEL SECURITY;

CREATE POLICY "shops_anon_select"
  ON shops FOR SELECT
  USING (true);

-- ── products ─────────────────────────────────────────────────
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- 匿名只能看到上架商品（status = 1）
CREATE POLICY "products_anon_select"
  ON products FOR SELECT
  USING (status = 1);

-- ── product_specs ────────────────────────────────────────────
ALTER TABLE product_specs ENABLE ROW LEVEL SECURITY;

-- 規格和圖片：09_advisor_fixes.sql 會再收緊成只能讀上架商品的
CREATE POLICY "product_specs_anon_select"
  ON product_specs FOR SELECT
  USING (true);

-- ── product_images ───────────────────────────────────────────
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "product_images_anon_select"
  ON product_images FOR SELECT
  USING (true);

-- ── purchase_clicks ──────────────────────────────────────────
-- 完全封鎖匿名存取；所有寫入透過 service_key 的 server route
ALTER TABLE purchase_clicks ENABLE ROW LEVEL SECURITY;
-- 不建立任何 policy = 匿名無法讀寫

-- ── reviews ──────────────────────────────────────────────────
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- 04_hardening.sql 會再收緊成只能讀自己的
CREATE POLICY "reviews_anon_select"
  ON reviews FOR SELECT
  USING (true);

-- 不建立寫入 policy：新增與編輯一律走 /api/reviews（server 用 secret key 寫入）
