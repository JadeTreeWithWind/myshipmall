-- ============================================================
-- Step 11：聯絡訊息加上站內回覆與所屬帳號
-- 可重複執行。要先跑這份再部署程式，否則聯絡表單會寫入失敗。
-- ============================================================

ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS user_id       uuid REFERENCES auth.users(id) ON DELETE SET NULL; -- NULL = 未登入時留的
ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS reply         text;
ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS replied_at    timestamptz;
ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS reply_read_at timestamptz; -- 使用者看過回覆的時間；is_read 是管理員看過沒

-- 未登入的訊息用 Email 對應帳號，統一小寫才對得到
UPDATE contact_submissions SET email = lower(email) WHERE email <> lower(email);

CREATE INDEX IF NOT EXISTS idx_contact_user_id ON contact_submissions (user_id);
CREATE INDEX IF NOT EXISTS idx_contact_email   ON contact_submissions (email);
