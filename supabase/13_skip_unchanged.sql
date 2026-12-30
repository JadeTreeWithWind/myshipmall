-- ============================================================
-- Step 17：重抓時只寫入有變動的商品，減少硬碟讀寫
-- 可重複執行。先跑這份，再重跑 02_functions.sql（會用到新欄位）。
-- 新舊版網站都能用，和網站上線的先後順序無關。
-- ============================================================

-- 上次寫入內容的指紋；NULL = 還沒記錄過，下次重抓會寫入一次。
-- 改了 02_functions.sql 寫入商品的算法時，要清空才會全部重寫：
--   UPDATE products SET source_hash = NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS source_hash text;
