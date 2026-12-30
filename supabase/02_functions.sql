-- ============================================================
-- Step 5：原子性匯入 DB Function
-- ============================================================
--
-- 輸入 JSON 格式：
-- {
--   "external_id": "GM2412088560889",
--   "name": "賣場名稱",
--   "shop_url": "https://...",
--   "image_url": "https://...",
--   "description": "<p>...</p>",
--   "products": [
--     {
--       "external_id": "GM_PROD_001",
--       "name": "商品名稱",
--       "description": "<p>...</p>",
--       "main_image": "https://...",
--       "min_order": 1,
--       "max_order": 10,
--       "specs": [
--         {
--           "external_id": "SPEC_001",
--           "name": "規格名稱",
--           "price": 299,
--           "sale_price": 0,
--           "image": "https://...",
--           "stock": 50
--         }
--       ],
--       "images": [
--         { "url": "https://...", "ordering": 0 }
--       ]
--     }
--   ]
-- }

CREATE OR REPLACE FUNCTION upsert_shop_with_products(p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_shop_id               uuid;
  v_shop_external_id      text;
  v_product_id            uuid;
  v_product               jsonb;
  v_spec                  jsonb;
  v_image                 jsonb;
  v_min_price             int;
  v_max_price             int;
  v_on_sale               boolean;
  v_new_external_ids      text[];
  v_changed_ids           text[];
  v_shop_changed          boolean;
  v_hidden_count          int := 0;
BEGIN
  v_shop_external_id := p_data->>'external_id';

  -- 新賣場、重新開張，或名稱、圖片、說明有變
  SELECT NOT EXISTS (
    SELECT 1 FROM shops
    WHERE external_id = v_shop_external_id
      AND closed_at IS NULL
      AND (name, shop_url, image_url, description) IS NOT DISTINCT FROM
        (p_data->>'name', p_data->>'shop_url', p_data->>'image_url', p_data->>'description')
  ) INTO v_shop_changed;

  -- 1. Upsert 賣場
  INSERT INTO shops (external_id, name, shop_url, image_url, description, imported_at, updated_at)
  VALUES (
    v_shop_external_id,
    p_data->>'name',
    p_data->>'shop_url',
    p_data->>'image_url',
    p_data->>'description',
    now(),
    now()
  )
  ON CONFLICT (external_id) DO UPDATE SET
    name        = EXCLUDED.name,
    shop_url    = EXCLUDED.shop_url,
    image_url   = EXCLUDED.image_url,
    description = EXCLUDED.description,
    imported_at = now(),
    updated_at  = now(),
    checked_at  = now(),
    closed_at   = NULL  -- 還抓得到商品就代表營業中（欄位在 06_shop_refresh.sql）
  RETURNING id INTO v_shop_id;

  -- 2. 收集本次匯入的 product external_id 清單（用於之後軟刪除判斷）
  SELECT array_agg(prod->>'external_id')
  INTO v_new_external_ids
  FROM jsonb_array_elements(p_data->'products') AS prod;

  -- 內容和上次相同、也還在架上的商品就跳過，不重寫（欄位在 13_skip_unchanged.sql）。
  -- 指紋含賣場名稱，因為分類會參考它
  SELECT COALESCE(array_agg(prod->>'external_id'), '{}')
  INTO v_changed_ids
  FROM jsonb_array_elements(p_data->'products') AS prod
  WHERE NOT EXISTS (
    SELECT 1 FROM products p
    WHERE p.external_id = prod->>'external_id'
      AND p.shop_id = v_shop_id
      AND p.status = 1
      AND p.source_hash = md5(concat(p_data->>'name', prod::text))
  );

  -- 規格先刪後寫，賣家移除的規格才不會殘留
  DELETE FROM product_specs s
  USING products p
  WHERE s.product_id = p.id
    AND p.shop_id = v_shop_id
    AND p.external_id = ANY(v_changed_ids);

  -- 3. 逐一處理有變動的商品
  FOR v_product IN
    SELECT prod FROM jsonb_array_elements(p_data->'products') AS prod
    WHERE prod->>'external_id' = ANY(v_changed_ids)
  LOOP
    -- 計算價格範圍（取有效售價：sale_price > 0 時用 sale_price）
    -- 最低價不算 0 元規格；算法要和 08_shelf.sql 一致
    SELECT
      COALESCE(MIN(NULLIF(price, 0)), 0),
      COALESCE(MAX(price), 0),
      COALESCE(bool_or(is_sale), false)
    INTO v_min_price, v_max_price, v_on_sale
    FROM (
      SELECT
        CASE WHEN (spec->>'sale_price')::int > 0
          THEN (spec->>'sale_price')::int
          ELSE (spec->>'price')::int
        END AS price,
        (spec->>'sale_price')::int > 0
          AND (spec->>'sale_price')::int < (spec->>'price')::int AS is_sale
      FROM jsonb_array_elements(v_product->'specs') AS spec
    ) AS specs;

    -- Upsert 商品
    INSERT INTO products (
      shop_id, external_id, name, description, main_image,
      status, min_order, max_order, min_price, max_price, on_sale, source_hash, updated_at
    )
    VALUES (
      v_shop_id,
      v_product->>'external_id',
      v_product->>'name',
      v_product->>'description',
      v_product->>'main_image',
      1,
      COALESCE((v_product->>'min_order')::int, 0),
      COALESCE((v_product->>'max_order')::int, 0),
      v_min_price,
      v_max_price,
      v_on_sale,
      md5(concat(p_data->>'name', v_product::text)),
      now()
    )
    ON CONFLICT (external_id) DO UPDATE SET
      name        = EXCLUDED.name,
      description = EXCLUDED.description,
      main_image  = EXCLUDED.main_image,
      status      = 1,
      min_order   = EXCLUDED.min_order,
      max_order   = EXCLUDED.max_order,
      min_price   = EXCLUDED.min_price,
      max_price   = EXCLUDED.max_price,
      on_sale     = EXCLUDED.on_sale,
      source_hash = EXCLUDED.source_hash,
      -- 名稱、價格或上架狀態有變才算更新，每週重抓才不會打亂「最新」排序
      updated_at  = CASE
        WHEN (products.name, products.min_price, products.max_price, products.status)
          IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.min_price, EXCLUDED.max_price, 1)
        THEN now() ELSE products.updated_at
      END
    -- 商品已屬於別的賣場時不更新，避免被搶走
    WHERE products.shop_id = EXCLUDED.shop_id
    RETURNING id INTO v_product_id;

    CONTINUE WHEN v_product_id IS NULL;

    -- 規格
    FOR v_spec IN
      SELECT * FROM jsonb_array_elements(v_product->'specs')
    LOOP
      INSERT INTO product_specs (
        external_id, product_id, name, price, sale_price, image, stock
      )
      VALUES (
        NULLIF(v_spec->>'external_id', ''),
        v_product_id,
        v_spec->>'name',
        COALESCE((v_spec->>'price')::int, 0),
        COALESCE((v_spec->>'sale_price')::int, 0),
        v_spec->>'image',
        COALESCE((v_spec->>'stock')::int, 0)
      )
      ON CONFLICT (external_id) DO NOTHING;
    END LOOP;

    -- 圖片：先刪後寫（確保順序正確）
    DELETE FROM product_images WHERE product_id = v_product_id;

    FOR v_image IN
      SELECT * FROM jsonb_array_elements(v_product->'images')
    LOOP
      INSERT INTO product_images (product_id, url, ordering)
      VALUES (
        v_product_id,
        v_image->>'url',
        COALESCE((v_image->>'ordering')::int, 0)
      );
    END LOOP;
  END LOOP;

  -- 4. 軟刪除：本次不在新資料中的商品標記為下架
  IF v_new_external_ids IS NOT NULL AND array_length(v_new_external_ids, 1) > 0 THEN
    UPDATE products
    SET status = 0
    WHERE shop_id = v_shop_id
      AND status = 1
      AND external_id != ALL(v_new_external_ids);
    GET DIAGNOSTICS v_hidden_count = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'success',       true,
    'shop_id',       v_shop_id,
    'shop_name',     p_data->>'name',
    'product_count', (
      SELECT count(*) FROM products
      WHERE shop_id = v_shop_id AND external_id = ANY(v_new_external_ids)
    ),
    -- 都沒變時，網站不必讓這家的快取作廢
    'changed',       v_shop_changed OR v_changed_ids <> '{}' OR v_hidden_count > 0
  );
END;
$$;


-- ── 手動測試（確認 function 可執行）─────────────────────────
-- SELECT upsert_shop_with_products('{
--   "external_id": "TEST_SHOP_001",
--   "name": "測試賣場",
--   "shop_url": "https://myship.7-11.com.tw/general/detail/GMTEST",
--   "image_url": "",
--   "description": "",
--   "products": [
--     {
--       "external_id": "TEST_PROD_001",
--       "name": "測試商品",
--       "description": "",
--       "main_image": "",
--       "min_order": 1,
--       "max_order": 99,
--       "specs": [
--         { "external_id": "TEST_SPEC_001", "name": "預設", "price": 299, "sale_price": 0, "image": "", "stock": 10 }
--       ],
--       "images": [
--         { "url": "https://example.com/img.jpg", "ordering": 0 }
--       ]
--     }
--   ]
-- }'::jsonb);
