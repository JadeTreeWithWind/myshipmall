-- ============================================================
-- Step 12：貨架（分類、特價、最新上架、熱門分數）
-- 可重複執行。先跑這份，再重跑 02_functions.sql（會用到新欄位）。
-- 要在新版網站上線「之前」執行；舊版網站不受影響。
-- ============================================================

ALTER TABLE products ADD COLUMN IF NOT EXISTS category   text NOT NULL DEFAULT 'other';
ALTER TABLE products ADD COLUMN IF NOT EXISTS on_sale    boolean NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS hot_score  double precision NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS created_at timestamptz; -- 第一次匯入的時間，改價不會變
-- 舊商品沒有紀錄，用最後變動時間代替
UPDATE products SET created_at = updated_at WHERE created_at IS NULL;
ALTER TABLE products ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE products ALTER COLUMN created_at SET NOT NULL;

-- ── 分類：先看商品名稱，看不出來才看商城名稱 ────────────────
-- 由上往下，第一個符合的為準。代號要和 shared/utils/product.ts 的 CATEGORIES 一致。
-- addon = 贈品、包材費、客訂等，不是能單獨買的商品，全站列表不顯示。
-- ponytail: 關鍵字比對，會有分錯的；要更準再改成賣家自選或 AI 分類
CREATE OR REPLACE FUNCTION public.product_category(p_name text, p_shop text, p_max_price int)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp
AS $$
  WITH rules(ord, slug, pattern) AS (VALUES
    (1, 'pet', '寵物(?!機)|狗狗貓咪|毛孩|貓砂|貓草|逗貓|公狗|零食舖（🐶'),
    (2, 'anime', '同人|通販|通飯|周邊|週邊|吉伊|卡哇|崩壞|星穹|原神|明日方舟|深空|恋と|排球少年|咒術|我英|葬送|柯南|鬼滅|寶可夢|三麗鷗|初音|彩虹社|nijisanji|假面騎士|超人力|哥吉拉|公仔|扭蛋|盲盒|立牌|徽章|吧唧|飯友|棉花娃|娃衣|娃用|娃包|捏捏|色紙|小卡|拍立得|明信片|貼紙|漫畫|小說|畫集|BL(漫|書|小說|系列)|韓漫|壓克力|CWT|NiCE ?[2場]|眼珠|年曆|i-dle|傳說對決|追星'),
    (3, 'beauty', '唇|睫毛|眼影|眼線|腮紅|修容|粉底|氣墊|美妝|保養|面膜|精華液|乳液|化妝水|隔離霜|護手霜|膚霜|乳霜|防曬|護甲|美甲|指甲油|香水|洗髮|護髮|沐浴|洗面|潔顏|保濕|cleanser|花露|純露|香皂|手工皂|AMUSE|KYA SHOP'),
    (4, 'jewelry', '戒指|戒$|耳環|耳夾|耳針|項鍊|項鏈|手鍊|手鏈|手串|手環|手鐲|半鐲|腳鍊|吊墜|墜子|排戒|銀戒|鎖骨鍊|蛇骨鍊|胸針|髮夾|髮圈|髮箍|鯊魚夾|飾品|首飾|珠寶|水晶|礦石|礦物|瑪瑙|翡翠|碧璽|月光石|黑曜|串珠|925 ?銀|純銀|編繩|織珠時光|T!NG|時羽|Hosia|少少礦|ミネラル|O.?Nicole|珠寐'),
    (5, 'fashion', '上衣|洋裝|裙|外套|褲|襯衫|T恤|帽|襪|拖鞋|鞋|內衣|套裝|針織衫|毛衣|圍巾|手套|包包|(背|肩|斜|托特|帆布|腋下|手提|小方|胖方|購物)包|帆布袋|手提袋|(飲料|水壺|多功能|咖啡)提袋|肩背袋|錢包|短夾|長夾|皮夾|零錢包|女裝|服飾|童裝|lolita|gogomo|皮帶|墨鏡'),
    (6, 'sweets', '蛋糕|布朗尼|餅乾|曲奇|可麗露|司康|貝果|麵包|吐司|瑪德蓮|費南雪|布丁|甜點|烘焙|塔(皮)?$|檸檬塔|蛋塔|巴斯克|提拉米蘇|巧克力|馬卡龍|磅蛋|雪Q|牛軋|達克瓦茲|泡芙|生乳|可頌|鬆餅|米餅|脆餅|奶酪|毛巾捲|千層|鳳梨酥|月餅|糕點|銅鑼燒|雞蛋糕|麻糬|大福|QQ球|糖果$|米瑪芬|瑪芬|麥芽餅|bake|baking|bakes|Mr\.好好|思唯特'),
    (7, 'drinks', '咖啡(豆|館|粉|專區)|濾掛|茶包|茶葉|茶磚|原葉|(烏龍|紅|綠|高山|包種|花|黑豆|麥|奶)茶|果汁|果\.汁|汽泡飲|氣泡[水飲]|飲品|沖泡|梅釀|茶庄|茶業|烘大師|6 AM Juice|cafecar|TEA BAR'),
    (8, 'food', '牛(小排|肋|排|肉|腱|五花|梅花)|豬|羊(排|肉|小排|雪花|肩)|雞(胸|腿|翅|肉|湯|塊|排|丁)|鹹酥|橘皮|果片|果乾|蟹|鴨|鵝|火鍋|肉片|絞肉|培根|火腿|臘腸(切片|沙拉米)|香腸|熱狗|魚(片|排|肚|蛋|卵|丸|漿)|鱈|鮭|鯖|鮪|鱸|蝦|干貝|生蠔|小卷|花枝|透抽|海鮮|水產|水餃|餛飩|抄手|小籠包|餃子|包子|滷|辣椒醬|醬油|果醬|草莓醬|花生|堅果|開心果|杏仁|腰果|起司|乳酪|奶油|松露|橄欖油|冷凍|生鮮|農會|農場|地瓜|菇|蔬|毛豆|蔓越莓|藍莓|櫻桃|綜合莓|芒果|水果|米糕|糕$|年糕|咖哩|泡菜|肉乾|肉鬆|零食|鼠條|海蜇|豆花|綠豆|紅豆|蒜|麥片|雞蛋|湯圓|仙草|肉舖|肉肉|武鶴|麻營|果好日|二姐夫|森品|冰品|剉冰|冰淇淋$'),
    (9, 'craft', '手作|手工|鉤織|編織|毛線|花束|乾燥花|永生花|鑰匙圈|吊飾|掛飾|掛件|提繩|掛繩|揹繩|手機鍊|手機繩|夜燈|macrame|刺繡|盆栽|畫圖'),
    (10, 'home', '毛巾|浴巾|童巾|長巾|蠟燭|擴香|香氛|杯|碗|盤|餐具|餐墊|收納|壓模|模板|托盤|抱枕|枕頭|寢具|棉被|毯|掃帚|掃把|雨傘|摺疊傘|清潔|洗手|洗衣|濾網|手機殼|耳機|文具|便條|筆記本|紙膠帶|紅包袋|印章|卡套|日用|生活(用品|百貨|小物)|雜貨|玩具|工具|好市多|擺件')
  )
  SELECT CASE
    WHEN p_max_price <= 0
      OR (p_max_price <= 50 AND p_name ~ '包材|手續費')
      OR p_name ~ '^[^[:alnum:]]*(贈品|贈送|滿額|購物贈|無料|手續費|加購)|^[^[:alnum:]]*客[製制]化?(商品)?$|客[製制]化?(專區|區|賣場|訂單|單|下單|方式)|加購(專|配件)?區|禮盒加購|加購(精美)?禮盒|補單區|(專屬|尾款)下單|專屬賣場|匯款後的?下單|測試單|客訂|不可下單|(?<!未成年(者|人)?請?)勿(自行|隨意|此)?下單'
      THEN 'addon'
    ELSE COALESCE(
      (SELECT slug FROM rules WHERE p_name ~* pattern ORDER BY ord LIMIT 1),
      (SELECT slug FROM rules WHERE p_shop ~* pattern ORDER BY ord LIMIT 1),
      'other')
  END
$$;

-- 不改原本的函式，用 trigger 接上：匯入、重抓、點擊都會經過這裡
CREATE OR REPLACE FUNCTION public.set_product_shelf()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
DECLARE
  -- 熱門分數：每次點擊的份量每 30 天減半。
  -- 不去扣舊的分數，改讓新的點擊越來越重（存成 log），所以不需要排程重算
  c_tau constant double precision := 30 * 86400 / ln(2);
  v_now double precision := extract(epoch FROM now()) / c_tau;
  v_clicks int;
BEGIN
  NEW.category := product_category(
    NEW.name, (SELECT name FROM shops WHERE id = NEW.shop_id), NEW.max_price);

  v_clicks := NEW.click_count - CASE WHEN TG_OP = 'UPDATE' THEN OLD.click_count ELSE 0 END;
  IF v_clicks > 0 THEN
    NEW.hot_score := v_now + ln(exp(NEW.hot_score - v_now) + v_clicks);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_shelf ON products;
CREATE TRIGGER trg_products_shelf
BEFORE INSERT OR UPDATE OF name, shop_id, max_price, click_count ON products
FOR EACH ROW EXECUTE FUNCTION set_product_shelf();

-- ── 補上既有商品的資料 ──────────────────────────────────────
-- 上架時間不可能晚於第一次點擊
UPDATE products p SET created_at = c.first_click
FROM (SELECT product_id, min(clicked_at) AS first_click FROM purchase_clicks GROUP BY product_id) c
WHERE c.product_id = p.id AND c.first_click < p.created_at;

-- 熱門分數依每次點擊的時間重算；紀錄不齊的部分，當作剛上架時點的。
-- purchase_clicks 每半年會清空（05_ip_cleanup.sql），紀錄不齊又已有分數的不能重算，否則分數會消失
UPDATE products p SET hot_score = ln(
  COALESCE(c.weight, 0)
  + GREATEST(p.click_count - COALESCE(c.clicks, 0), 0)
    * exp(extract(epoch FROM p.created_at)::double precision / (30 * 86400 / ln(2)::double precision))
)
FROM products x
LEFT JOIN (
  SELECT product_id, count(*) AS clicks,
    sum(exp(extract(epoch FROM clicked_at)::double precision / (30 * 86400 / ln(2)::double precision))) AS weight
  FROM purchase_clicks GROUP BY product_id
) c ON c.product_id = x.id
WHERE x.id = p.id AND p.click_count > 0
  AND (p.hot_score = 0 OR c.clicks >= p.click_count);

-- 價格不算 0 元規格（賣家常拿來放贈品選項），否則整件商品會變成「0 元起」；
-- 最高價也用特價後的價格。算法要和 02_functions.sql 一致
UPDATE products p SET
  min_price = s.min_price, max_price = s.max_price, on_sale = s.on_sale
FROM (
  SELECT product_id,
    COALESCE(MIN(NULLIF(CASE WHEN sale_price > 0 THEN sale_price ELSE price END, 0)), 0) AS min_price,
    COALESCE(MAX(CASE WHEN sale_price > 0 THEN sale_price ELSE price END), 0) AS max_price,
    COALESCE(bool_or(sale_price > 0 AND sale_price < price), false) AS on_sale
  FROM product_specs GROUP BY product_id
) s
WHERE s.product_id = p.id
  AND (p.min_price, p.max_price, p.on_sale) IS DISTINCT FROM (s.min_price, s.max_price, s.on_sale);

-- 改了上面的分類規則後，重跑這份就會全部重新分類
UPDATE products p SET category = product_category(p.name, s.name, p.max_price)
FROM shops s
WHERE s.id = p.shop_id
  AND p.category IS DISTINCT FROM product_category(p.name, s.name, p.max_price);

CREATE INDEX IF NOT EXISTS idx_products_hot      ON products (hot_score DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_created  ON products (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category, hot_score DESC);
