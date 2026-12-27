-- ============================================================
-- Step 8：補齊缺少的物件 + 權限收緊
-- 可重複執行。先重跑 02_functions.sql，再跑這份。
-- ============================================================

-- ── 程式有用到、但前面 SQL 檔沒有的物件（已存在就跳過）──────
CREATE TABLE IF NOT EXISTS contact_submissions (
  id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text        NOT NULL,
  email      text        NOT NULL,
  subject    text        NOT NULL,
  message    text        NOT NULL,
  is_read    boolean     NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS user_name   text;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS user_avatar text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace
      AND proname = 'increment_click_count'
  ) THEN
    CREATE FUNCTION public.increment_click_count(p_id uuid)
    RETURNS void LANGUAGE sql SET search_path = public, pg_temp
    AS 'UPDATE products SET click_count = click_count + 1 WHERE id = p_id';
  END IF;
END $$;

-- ── 聯絡訊息含個資：開 RLS 且移除所有 policy，只有 server 能存取 ──
ALTER TABLE contact_submissions ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'contact_submissions'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.contact_submissions', p.policyname);
  END LOOP;
END $$;

-- ── 評論只能透過 /api/reviews 寫入，避免冒名與超長內容 ───────
-- 不管 policy 叫什麼名字，全部移除後只留「登入者讀自己的」（編輯表單用）。
-- 公開列表走 /api/reviews，不會帶出 user_id
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'reviews'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.reviews', p.policyname);
  END LOOP;
END $$;
CREATE POLICY "reviews_select_own" ON reviews FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- ── 寫入用的 function 只給 server（service_role）呼叫 ────────
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT oid::regprocedure AS sig FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace
      AND proname IN ('increment_click_count', 'upsert_shop_with_products')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
  END LOOP;
END $$;
