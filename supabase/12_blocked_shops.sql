-- ============================================================
-- Step 16：賣場黑名單（對應使用條款「永久加入黑名單，日後無法再次匯入」）
-- 可重複執行。要先跑這份再部署程式，否則匯入會失敗；舊版網站不受影響。
--
-- 封鎖：在 Table Editor 的 blocked_shops 新增一列，external_id 貼賣場編號或網址；或執行
--   INSERT INTO blocked_shops (external_id, note) VALUES ('GM1234567890123', '原因');
--   會立刻刪除該賣場的商品與評論，無法復原。一列只能放一個賣場。
--   網站的快取最多 6 小時後才消失（首頁的件數統計最多 1 天）；要馬上消失，就到 Cloudflare Pages 重新部署一次。
--   完成後看 shop_name：有名稱代表已刪除；空白代表本站沒有這個賣場，請檢查編號有沒有打錯。
-- 解除：刪掉那一列，之後就能重新匯入。
-- ============================================================

CREATE TABLE IF NOT EXISTS blocked_shops (
  external_id text        PRIMARY KEY, -- 賣貨便賣場編號（GM...）
  note        text,                    -- 封鎖原因，只有自己看得到
  shop_name   text,                    -- 自動填入被刪除的賣場名稱
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- 不建 policy：只有 server 的 secret key 和 Supabase 後台能用
ALTER TABLE blocked_shops ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON blocked_shops FROM anon, authenticated;
GRANT SELECT ON blocked_shops TO service_role;

-- 兩個 trigger 用同一把鎖：封鎖和匯入同時發生時，才不會漏刪剛寫入的賣場

-- ── 加入黑名單時：整理編號，並刪除賣場（商品、評論會一起刪）──
CREATE OR REPLACE FUNCTION public.apply_shop_block()
RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
DECLARE
  -- 整串都要符合：多打一碼或貼了兩個編號要報錯，不能只取一部分而刪錯或漏刪
  v_id text := upper(substring(NEW.external_id FROM
    '(?i)^\s*(?:https://myship\.7-11\.com\.tw/general/detail(?:/|\?id=))?(GM\d{10,16})\s*$'));
BEGIN
  IF v_id IS NULL THEN
    RAISE EXCEPTION '賣場編號格式不對，要像 GM1234567890123，或貼上賣場網址，一次一個';
  END IF;
  NEW.external_id := v_id;
  PERFORM pg_advisory_xact_lock(hashtext(v_id));
  DELETE FROM shops WHERE external_id = v_id RETURNING name INTO NEW.shop_name;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_apply_shop_block ON blocked_shops;
CREATE TRIGGER trg_apply_shop_block
BEFORE INSERT OR UPDATE OF external_id ON blocked_shops
FOR EACH ROW EXECUTE FUNCTION apply_shop_block();

-- ── 寫入賣場時：在黑名單就擋下，手動匯入和每週重抓都會經過 ──
CREATE OR REPLACE FUNCTION public.reject_blocked_shop()
RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.external_id));
  IF EXISTS (SELECT 1 FROM blocked_shops WHERE external_id = NEW.external_id) THEN
    RAISE EXCEPTION '賣場在黑名單：%', NEW.external_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reject_blocked_shop ON shops;
CREATE TRIGGER trg_reject_blocked_shop
BEFORE INSERT ON shops
FOR EACH ROW EXECUTE FUNCTION reject_blocked_shop();
