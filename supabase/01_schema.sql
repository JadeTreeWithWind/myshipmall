-- ============================================================
-- Step 4：完整資料表結構（依序貼到 Supabase SQL Editor 執行）
-- ============================================================

-- 啟用 Trigram 模糊搜尋（ILIKE '%keyword%' 可走索引）
CREATE EXTENSION IF NOT EXISTS pg_trgm;


-- ── 賣場 ────────────────────────────────────────────────────
CREATE TABLE shops (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id text        UNIQUE NOT NULL,   -- 賣貨便賣場 ID，例如 GM2412088560889
  name        text        NOT NULL,
  shop_url    text,
  image_url   text,
  description text,                          -- 保留 HTML 格式
  imported_at timestamptz,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- 賣場名稱模糊搜尋索引
CREATE INDEX idx_shops_name_trgm ON shops USING gin (name gin_trgm_ops);


-- ── 商品 ────────────────────────────────────────────────────
CREATE TABLE products (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id       uuid        NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  external_id   text        UNIQUE NOT NULL,  -- 賣貨便 Cgdd_Id
  name          text        NOT NULL,
  description   text,                         -- 保留 HTML 格式
  main_image    text,
  status        int         NOT NULL DEFAULT 1,  -- 1 = 上架中, 0 = 已下架
  min_order     int         NOT NULL DEFAULT 0,
  max_order     int         NOT NULL DEFAULT 0,
  min_price     int         NOT NULL DEFAULT 0,  -- 從 specs 計算後快取
  max_price     int         NOT NULL DEFAULT 0,  -- 從 specs 計算後快取
  click_count   int         NOT NULL DEFAULT 0,  -- 每次購買點擊 +1
  search_vector tsvector,                        -- 全文搜尋向量（trigger 自動更新）
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_click_count    ON products (click_count DESC);
CREATE INDEX idx_products_min_price      ON products (min_price);
CREATE INDEX idx_products_max_price      ON products (max_price);
CREATE INDEX idx_products_updated_at     ON products (updated_at DESC);
CREATE INDEX idx_products_search_vector  ON products USING gin (search_vector);
CREATE INDEX idx_products_name_trgm      ON products USING gin (name gin_trgm_ops);

-- 自動更新 search_vector（商品名稱 A 權重 + 商城名稱 B 權重）
CREATE OR REPLACE FUNCTION update_product_search_vector()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  shop_name text;
BEGIN
  SELECT name INTO shop_name FROM shops WHERE id = NEW.shop_id;
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.name, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(shop_name, '')), 'B');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_products_search_vector
BEFORE INSERT OR UPDATE OF name, shop_id ON products
FOR EACH ROW EXECUTE FUNCTION update_product_search_vector();


-- ── 規格（品項）────────────────────────────────────────────
CREATE TABLE product_specs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id text UNIQUE,                  -- 賣貨便 Cgds_Id
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name        text,
  price       int  NOT NULL DEFAULT 0,
  sale_price  int  NOT NULL DEFAULT 0,      -- 0 = 無特價
  image       text,
  stock       int  NOT NULL DEFAULT 0
);

CREATE INDEX idx_product_specs_product_id ON product_specs (product_id);


-- ── 商品圖片 ─────────────────────────────────────────────────
CREATE TABLE product_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url        text NOT NULL,
  ordering   int  NOT NULL DEFAULT 0
);

CREATE INDEX idx_product_images_product_id ON product_images (product_id);


-- ── 購買點擊記錄 ─────────────────────────────────────────────
CREATE TABLE purchase_clicks (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid        NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  ip         text        NOT NULL,
  clicked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_purchase_clicks_product_ip_time
  ON purchase_clicks (product_id, ip, clicked_at DESC);


-- ── 商品評論 ─────────────────────────────────────────────────
CREATE TABLE reviews (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid        NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating     smallint    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  content    text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, user_id)
);

CREATE INDEX idx_reviews_product_id ON reviews (product_id, created_at DESC);
