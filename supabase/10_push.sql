-- ============================================================
-- Step 14：手機通知的裝置清單
-- 可重複執行。要先跑這份再部署程式，否則「開啟通知」會失敗。
-- ============================================================

-- endpoint 是瀏覽器給的通知網址，等於裝置的識別碼，只有伺服器能讀
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint   text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email      text, -- Google 驗證過的 Email，用來對應未登入時留的訊息
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_user_id ON push_subscriptions (user_id);
CREATE INDEX IF NOT EXISTS idx_push_email   ON push_subscriptions (email);

-- 不建 policy：只有 server 的 secret key 能用
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON push_subscriptions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON push_subscriptions TO service_role;
