import assert from "node:assert/strict";
import { test } from "node:test";
import { ownMessagesFilter } from "../server/utils/contact.ts";

const google = (email: string, email_verified = true) =>
  ({
    id: "u1",
    identities: [
      { provider: "google", identity_data: { email, email_verified } },
    ],
  }) as unknown as Parameters<typeof ownMessagesFilter>[0];

test("Google 驗證過的 Email 才會對應未登入的訊息", () => {
  assert.equal(
    ownMessagesFilter(google("Me@Gmail.com")),
    'user_id.eq.u1,and(user_id.is.null,email.eq."me@gmail.com")',
  );
  assert.equal(
    ownMessagesFilter(google("me@gmail.com", false)),
    "user_id.eq.u1",
  );

  const other = google("me@gmail.com");
  other.identities![0]!.provider = "email";
  assert.equal(ownMessagesFilter(other), "user_id.eq.u1");
});

test("Email 裡的特殊字元不會變成別的條件", () => {
  assert.equal(
    ownMessagesFilter(google('a"),id.gt.0,(\\@x.com')),
    'user_id.eq.u1,and(user_id.is.null,email.eq."a\\"),id.gt.0,(\\\\@x.com")',
  );
});
