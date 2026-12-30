import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

const SQL_FILES = [
  "01_schema",
  "02_functions",
  "03_rls",
  "04_hardening",
  "05_ip_cleanup",
  "06_shop_refresh",
  "07_contact_replies",
  "08_shelf",
  "09_advisor_fixes",
  "10_push",
  "11_rate_limit",
  "12_blocked_shops",
  "13_skip_unchanged",
  // 再跑一次，確認可以重複執行
  "02_functions",
  "04_hardening",
  "05_ip_cleanup",
  "06_shop_refresh",
  "07_contact_replies",
  "08_shelf",
  "09_advisor_fixes",
  "10_push",
  "11_rate_limit",
  "12_blocked_shops",
  "13_skip_unchanged",
];

let db: PGlite;

before(async () => {
  db = await PGlite.create({ extensions: { pg_trgm } });
  // Supabase 內建、但 PGlite 沒有的東西；cron 只記錄，不會真的執行
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS
      'SELECT nullif(current_setting(''test.uid'', true), '''')::uuid';
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE SCHEMA cron; CREATE TABLE cron.job (jobname text PRIMARY KEY, schedule text, command text);
    CREATE FUNCTION cron.schedule(a text, b text, c text) RETURNS bigint LANGUAGE sql AS
      'INSERT INTO cron.job VALUES (a, b, c) ON CONFLICT (jobname)
       DO UPDATE SET schedule = b, command = c RETURNING 1::bigint';`);
  for (const file of SQL_FILES) {
    const sql = readFileSync(
      new URL(`../supabase/${file}.sql`, import.meta.url),
      "utf8",
    );
    await db.exec(
      sql.replace(/CREATE EXTENSION IF NOT EXISTS pg_(cron|net);/g, ""),
    );
  }
  await db.exec(`
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;`);
});
after(() => db.close());

// 每個測試都從「A、B 兩家，各 1 個商品，很久沒匯入」開始
beforeEach(async () => {
  await db.exec("DELETE FROM shops");
  await importShop("A");
  await importShop("B");
  await db.exec("UPDATE shops SET imported_at = now() - interval '30 days'");
});

// ─── helpers ──────────────────────────────────────────────────────────────────

async function rows<T>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows;
}

/** 以 server（service_role）身分執行，順便確認權限足夠 */
async function asRole<T>(
  role: "service_role" | "anon" | "authenticated",
  sql: string,
) {
  await db.exec(`SET ROLE ${role}`);
  try {
    return await rows<T>(sql);
  } finally {
    await db.exec("RESET ROLE");
  }
}

async function importShop(shop: string) {
  const id = `${shop}-1`;
  const products = [
    {
      external_id: id,
      name: id,
      specs: [{ external_id: id, price: 10 }],
      images: [],
    },
  ];
  await rows("SELECT upsert_shop_with_products($1::jsonb)", [
    JSON.stringify({ external_id: shop, name: shop, products }),
  ]);
}

const mark = async (kind: "closed" | "empty", shop = "A") =>
  (
    await asRole<{ r: string }>(
      "service_role",
      `SELECT mark_shop_${kind}((SELECT id FROM shops WHERE external_id = '${shop}')) r`,
    )
  )[0]?.r;

const claim = async () =>
  (
    await asRole<{ external_id: string }>(
      "service_role",
      "SELECT * FROM claim_shop_to_refresh()",
    )
  )[0]?.external_id;

/** 時間往後跳：把所有商城的時間紀錄往前推 */
const passTime = (interval: string) =>
  db.exec(`UPDATE shops SET
    checked_at = checked_at - interval '${interval}',
    closed_at = closed_at - interval '${interval}',
    claimed_at = claimed_at - interval '${interval}',
    empty_at = empty_at - interval '${interval}',
    imported_at = imported_at - interval '${interval}'`);

/** 訪客看得到的商城與商品 */
const visible = async () => ({
  shops: (
    await asRole<{ e: string }>(
      "anon",
      "SELECT external_id e FROM shops ORDER BY 1",
    )
  ).map((row) => row.e),
  products: (
    await asRole<{ e: string }>(
      "anon",
      "SELECT external_id e FROM products ORDER BY 1",
    )
  ).map((row) => row.e),
});

const BOTH = { shops: ["A", "B"], products: ["A-1", "B-1"] };
const ONLY_B = { shops: ["B"], products: ["B-1"] };

// ─── 關閉 ─────────────────────────────────────────────────────────────────────

test("關閉：先下架，6 天內不刪，滿 6 天仍關閉才刪除", async () => {
  await importShop("B");
  assert.equal(await mark("closed"), "hidden");
  assert.deepEqual(await visible(), ONLY_B);

  await passTime("5 days");
  await importShop("B");
  assert.equal(await mark("closed"), "waiting");

  await passTime("25 hours");
  await importShop("B");
  assert.equal(await mark("closed"), "deleted");
  assert.equal((await rows("SELECT 1 FROM shops")).length, 1);
  assert.equal((await rows("SELECT 1 FROM products")).length, 1);
});

test("賣貨便故障：近 3 小時沒有別家成功，不下架也不刪除", async () => {
  assert.equal(await mark("closed"), "skipped");
  assert.deepEqual(await visible(), BOTH);

  await importShop("B");
  assert.equal(await mark("closed"), "hidden");
  await passTime("7 days");
  assert.equal(await mark("closed"), "skipped");
  assert.equal((await rows("SELECT 1 FROM shops")).length, 2);
});

test("重新開張：恢復顯示，刪除倒數歸零", async () => {
  await importShop("B");
  await mark("closed");
  await passTime("7 days");
  await importShop("A");
  assert.deepEqual(await visible(), BOTH);
  assert.equal(await mark("closed"), "hidden");
});

test("可信的時限是 3 小時", async () => {
  await importShop("B");
  await passTime("181 minutes");
  assert.equal(await mark("closed"), "skipped");
  await importShop("B");
  await passTime("179 minutes");
  assert.equal(await mark("closed"), "hidden");
});

// ─── 開著但沒商品 ─────────────────────────────────────────────────────────────

test("沒商品：確認兩次才下架商品，商城留著，補貨後恢復", async () => {
  await importShop("B");
  assert.equal(await mark("empty"), "waiting");
  assert.deepEqual(await visible(), BOTH);

  await passTime("25 hours");
  await importShop("B");
  assert.equal(await mark("empty"), "empty");
  assert.deepEqual(await visible(), { shops: ["A", "B"], products: ["B-1"] });

  await importShop("A");
  assert.deepEqual(await visible(), BOTH);
});

test("改版：第一次之後沒有別家成功，不會下架商品", async () => {
  await importShop("B");
  assert.equal(await mark("empty"), "waiting");
  await passTime("25 hours");
  assert.equal(await mark("empty"), "skipped");
  assert.deepEqual(await visible(), BOTH);
});

test("沒商品的紀錄超過 14 天就重新計算", async () => {
  await importShop("B");
  await mark("empty");
  await passTime("15 days");
  await importShop("B");
  assert.equal(await mark("empty"), "waiting");
});

test("關閉後又打得開但沒商品：刪除倒數歸零", async () => {
  await importShop("B");
  await mark("closed");
  await passTime("7 days");
  assert.equal(await mark("empty"), "skipped");
  await importShop("B");
  assert.equal(await mark("closed"), "hidden");
});

// ─── 排程領取 ─────────────────────────────────────────────────────────────────

test("領取：每 15 分鐘的排程都領得到，更頻繁則擋下", async () => {
  await db.exec("UPDATE shops SET checked_at = NULL");
  await importShop("B");
  assert.equal(await claim(), "A");

  await db.exec("UPDATE shops SET checked_at = NULL");
  assert.equal(await claim(), undefined);
  await passTime("14 minutes"); // 排程每 15 分鐘一次，留 1 分鐘誤差
  assert.ok(await claim());
});

test("領取：抓失敗 1 天後重試，成功或確認關閉則隔 6 天", async () => {
  await db.exec("UPDATE shops SET checked_at = NULL WHERE external_id = 'A'");
  assert.equal(await claim(), "A");
  await passTime("23 hours");
  assert.equal(await claim(), undefined);
  await passTime("2 hours");
  assert.equal(await claim(), "A");

  // 故障時的「關閉」不算數，一樣 1 天後重試
  assert.equal(await mark("closed"), "skipped");
  await passTime("25 hours");
  assert.equal(await claim(), "A");

  await importShop("B");
  assert.equal(await mark("closed"), "hidden");
  await passTime("5 days");
  assert.equal(await claim(), undefined);
  await passTime("25 hours");
  assert.ok(await claim());
});

// ─── 其他 ─────────────────────────────────────────────────────────────────────

test("會改資料的函式只有 server 能呼叫", async () => {
  const functions = await rows<{ name: string; anon: boolean; user: boolean }>(`
    SELECT proname AS name,
      has_function_privilege('anon', oid, 'EXECUTE') AS anon,
      has_function_privilege('authenticated', oid, 'EXECUTE') AS "user"
    FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace AND proname IN (
      'claim_shop_to_refresh', 'is_scrape_trusted', 'mark_shop_closed',
      'mark_shop_empty', 'upsert_shop_with_products', 'increment_click_count',
      'hit_rate_limit', 'record_click', 'product_category')`);
  assert.equal(functions.length, 9);
  for (const { name, anon, user } of functions) {
    assert.deepEqual([anon, user], [false, false], name);
  }
});

test("次數限制：到上限就擋，1 小時後重新計算，不同人分開算", async () => {
  const hit = async (key: string) =>
    (
      await asRole<{ ok: boolean }>(
        "service_role",
        `SELECT hit_rate_limit('${key}', 2) ok`,
      )
    )[0]?.ok;
  assert.deepEqual(
    [await hit("t:a"), await hit("t:a"), await hit("t:a"), await hit("t:b")],
    [true, true, false, true],
  );
  await db.exec("UPDATE rate_limits SET expires_at = now()");
  assert.equal(await hit("t:a"), true);
});

test("購買點擊：同一人同一商品只算 3 次，不留 IP，下架的不算", async () => {
  const click = async (id: string, ip = "1.1.1.1") =>
    (
      await asRole<{ r: string }>(
        "service_role",
        `SELECT record_click('${id}', '${ip}') r`,
      )
    )[0]?.r;
  const [product] = await rows<{ id: string }>(
    "SELECT id FROM products WHERE external_id = 'A-1'",
  );
  const id = product!.id;
  const results = [];
  for (let i = 0; i < 4; i++) results.push(await click(id));
  assert.deepEqual(results, ["ok", "ok", "ok", "limited"]);
  assert.equal(await click(id, "2.2.2.2"), "ok");
  assert.deepEqual(
    await rows(`SELECT click_count,
        (SELECT count(*)::int FROM purchase_clicks) AS records
      FROM products WHERE id = '${id}'`),
    [{ click_count: 4, records: 0 }],
  );

  await db.exec(`UPDATE products SET status = 0 WHERE id = '${id}'`);
  assert.equal(await click(id, "3.3.3.3"), "missing");
});

test("黑名單：加入就刪除賣場並擋下匯入，解除後可再匯入，不影響別家", async () => {
  const shop = "GM1234567890123";
  const exists = async (id: string) =>
    (await rows("SELECT 1 FROM shops WHERE external_id = $1", [id])).length > 0;
  // 直接貼網址也可以
  const block = (id: string) =>
    rows("INSERT INTO blocked_shops (external_id) VALUES ($1)", [id]);

  await importShop(shop);
  await block(`https://myship.7-11.com.tw/general/detail/${shop}`);
  assert.deepEqual([await exists(shop), await exists("A")], [false, true]);
  await assert.rejects(importShop(shop), /黑名單/);
  assert.equal(await exists(shop), false);
  await importShop("A");

  // 有刪到才會填名稱，空白代表編號可能打錯
  await block(" gm9999999999999 ");
  assert.deepEqual(
    await rows(
      "SELECT external_id, shop_name FROM blocked_shops ORDER BY external_id",
    ),
    [
      { external_id: shop, shop_name: shop },
      { external_id: "GM9999999999999", shop_name: null },
    ],
  );

  for (const id of ["亂填", "GM12345678901234567", `${shop} GM8888888888888`]) {
    await assert.rejects(block(id), /格式不對/, id);
  }
  for (const role of ["anon", "authenticated"] as const) {
    assert.deepEqual(await asRole(role, "SELECT * FROM blocked_shops"), []);
  }

  await db.exec("DELETE FROM blocked_shops");
  await importShop(shop);
  assert.equal(await exists(shop), true);
  await rows("DELETE FROM shops WHERE external_id = $1", [shop]);
});

test("評論：訪客不能直接讀資料表，登入者只讀得到自己的", async () => {
  const [me, other] = ["1", "2"].map(
    (n) => `${n.repeat(8)}-0000-0000-0000-000000000000`,
  );
  await db.exec(`
    INSERT INTO auth.users VALUES ('${me}'), ('${other}');
    INSERT INTO reviews (product_id, user_id, rating, content)
    SELECT p.id, u.id, 5, 'ok' FROM products p, auth.users u
    WHERE p.external_id = 'A-1';
    SET test.uid = '${me}';`);
  const sql = "SELECT user_id FROM reviews";
  assert.deepEqual(await asRole("anon", sql), []);
  assert.deepEqual(await asRole("authenticated", sql), [{ user_id: me }]);
});

test("規格和圖片：商品下架後，訪客也讀不到", async () => {
  await db.exec(`INSERT INTO product_images (product_id, url, ordering)
    SELECT id, 'x', 0 FROM products`);
  const count = async (table: string) =>
    (await asRole("anon", `SELECT 1 FROM ${table}`)).length;
  for (const table of ["product_specs", "product_images"]) {
    assert.equal(await count(table), 2, table);
  }
  await db.exec("UPDATE products SET status = 0 WHERE external_id = 'A-1'");
  for (const table of ["product_specs", "product_images"]) {
    assert.equal(await count(table), 1, table);
  }
});

test("重抓內容沒變時，不會打亂「最新」排序", async () => {
  const updatedAt = async () =>
    (
      await rows<{ t: Date }>(
        "SELECT updated_at t FROM products WHERE external_id = 'A-1'",
      )
    )[0]!.t.getUTCFullYear();
  await db.exec("UPDATE products SET updated_at = '2020-01-01'");
  await importShop("A");
  assert.equal(await updatedAt(), 2020);
  await shelf("A-1", [{ price: 999 }]);
  assert.notEqual(await updatedAt(), 2020);
});

test("重抓：只重寫有變的商品，並回報賣場有沒有變", async () => {
  const item = (id: string, price = 10, images = ["x"]) => ({
    external_id: id,
    name: id,
    specs: [{ external_id: `${id}-s`, price }],
    images: images.map((url, ordering) => ({ url, ordering })),
  });
  const run = async (products: object[], shop = {}) =>
    (
      await rows<{ r: { changed: boolean; product_count: number } }>(
        "SELECT upsert_shop_with_products($1::jsonb) r",
        [JSON.stringify({ external_id: "C", name: "C", products, ...shop })],
      )
    )[0]!.r;
  /** 每列資料的版本，有重寫就會變 */
  const versions = async (id: string) =>
    (
      await rows<{ v: string }>(
        `SELECT concat(p.xmin, p.ctid,
          (SELECT string_agg(s.id::text, ',') FROM product_specs s WHERE s.product_id = p.id),
          (SELECT string_agg(i.id::text, ',') FROM product_images i WHERE i.product_id = p.id)) v
        FROM products p WHERE external_id = $1`,
        [id],
      )
    )[0]!.v;

  const first = await run([item("C-1"), item("C-2")]);
  assert.deepEqual([first.changed, first.product_count], [true, 2]);
  const [v1, v2] = [await versions("C-1"), await versions("C-2")];

  const same = await run([item("C-1"), item("C-2")]);
  assert.deepEqual([same.changed, same.product_count], [false, 2]);
  assert.deepEqual([await versions("C-1"), await versions("C-2")], [v1, v2]);

  // 只改 C-2 的價格
  assert.equal((await run([item("C-1"), item("C-2", 20)])).changed, true);
  assert.equal(await versions("C-1"), v1);
  assert.notEqual(await versions("C-2"), v2);
  assert.deepEqual(
    await rows(`SELECT s.price FROM product_specs s
      JOIN products p ON p.id = s.product_id WHERE p.external_id = 'C-2'`),
    [{ price: 20 }],
  );

  // C-2 被賣家拿掉，再放回來
  const kept = await run([item("C-1")]);
  assert.deepEqual([kept.changed, kept.product_count], [true, 1]);
  assert.equal((await run([item("C-1")])).changed, false);
  assert.equal((await run([item("C-1"), item("C-2", 20)])).changed, true);
  assert.ok((await visible()).products.includes("C-2"));

  // 賣場自己的資料有變、或關閉後重新開張
  const both = [item("C-1"), item("C-2", 20)];
  assert.equal((await run(both, { description: "新說明" })).changed, true);
  await mark("closed", "C");
  assert.equal((await run(both, { description: "新說明" })).changed, true);
  assert.ok((await visible()).products.includes("C-1"));

  // 改賣場名稱會影響分類，所以要重算
  await run(both, { name: "織珠時光" });
  assert.deepEqual(
    await rows("SELECT category c FROM products WHERE external_id = 'C-1'"),
    [{ c: "jewelry" }],
  );
});

// ─── 貨架 ─────────────────────────────────────────────────────────────────────

/** 匯入一件商品，回傳貨架相關欄位 */
async function shelf(name: string, specs: object[], shop = "A") {
  const products = [{ external_id: `${shop}-1`, name, specs, images: [] }];
  await rows("SELECT upsert_shop_with_products($1::jsonb)", [
    JSON.stringify({ external_id: shop, name: shop, products }),
  ]);
  return (
    await rows<Record<string, unknown>>(
      `SELECT category, on_sale, min_price, max_price FROM products WHERE external_id = '${shop}-1'`,
    )
  )[0]!;
}

test("分類：看商品名稱，贈品和包材費分開，看不出來才看商城", async () => {
  const category = async (name: string, price = 100) =>
    (await shelf(name, [{ price }])).category;
  assert.equal(await category("藍莓乳酪蛋糕"), "sweets");
  assert.equal(await category("無骨牛小排"), "food");
  assert.equal(await category("925 銀戒指"), "jewelry");
  assert.equal(await category("包材費（必須下單）", 10), "addon");
  assert.equal(await category("客製化專區（勿隨意下單）"), "addon");
  assert.equal(await category("加購 送禮紙袋"), "addon");
  assert.equal(await category("客制下單區"), "addon");
  assert.equal(await category("王小明專屬賣場"), "addon");
  assert.equal(await category("插畫集（上架中，請勿下單）"), "addon");
  assert.equal(await category("插畫集 ※未成年請勿下單"), "anime");
  assert.equal(await category("永生花花束（可客製色系）"), "craft");
  assert.equal(await category("限量插畫集（含包材費）", 410), "anime");
  assert.equal(await category("蛋糕", 0), "addon");
  assert.equal(await category("暖陽"), "other");
  await db.exec("UPDATE shops SET name = '織珠時光' WHERE external_id = 'A'");
  await db.exec("UPDATE products SET name = name WHERE external_id = 'A-1'");
  assert.equal(
    (
      await rows<{ c: string }>(
        "SELECT category c FROM products WHERE external_id = 'A-1'",
      )
    )[0]!.c,
    "jewelry",
  );
});

test("價格：不算 0 元規格，用特價後的價格", async () => {
  assert.deepEqual(
    await shelf("蛋糕", [
      { price: 0 },
      { price: 300, sale_price: 200 },
      { price: 250 },
    ]),
    { category: "sweets", on_sale: true, min_price: 200, max_price: 250 },
  );
  assert.equal((await shelf("蛋糕", [{ price: 250 }])).on_sale, false);
});

test("最新上架：改價重抓不會變成新商品", async () => {
  await db.exec("UPDATE products SET created_at = '2020-01-01'");
  await shelf("A-1", [{ price: 999 }]);
  const [row] = await rows<{ y: number }>(
    "SELECT extract(year FROM created_at)::int y FROM products WHERE external_id = 'A-1'",
  );
  assert.equal(row!.y, 2020);
});

test("熱門：最近的 1 次點擊，贏過 60 天前的 3 次，輸給 5 次", async () => {
  // 30 天減半：60 天前的 3 次剩 0.75 次，5 次剩 1.25 次
  const click = (shop: string) =>
    asRole(
      "service_role",
      `SELECT increment_click_count((SELECT id FROM products WHERE external_id = '${shop}-1'))`,
    );
  const hottest = async (oldClicks: number) => {
    await db.exec("UPDATE products SET click_count = 0, hot_score = 0");
    for (let i = 0; i < oldClicks; i++) await click("A");
    await db.exec(
      "UPDATE products SET hot_score = hot_score - 60 * ln(2) / 30 WHERE hot_score > 0",
    );
    await click("B");
    return (
      await rows<{ e: string }>(
        "SELECT external_id e FROM products ORDER BY hot_score DESC LIMIT 1",
      )
    )[0]!.e;
  };
  assert.equal(await hottest(3), "B-1");
  assert.equal(await hottest(5), "A-1");
});

test("補舊資料：依點擊時間算熱門與上架時間，點擊紀錄清掉後重跑不變", async () => {
  const runShelf = () =>
    db.exec(
      readFileSync(
        new URL("../supabase/08_shelf.sql", import.meta.url),
        "utf8",
      ),
    );
  const shelfState = () =>
    rows<{ e: string; score: number; y: number }>(
      `SELECT external_id e, round(hot_score::numeric, 6)::float score, extract(year FROM created_at)::int y
       FROM products ORDER BY hot_score DESC`,
    );
  // A：很久以前 3 次；B：最近 1 次
  await db.exec(`
    INSERT INTO purchase_clicks (product_id, ip, clicked_at)
      SELECT id, 'x', '2020-06-01' FROM products, generate_series(1, 3) WHERE external_id = 'A-1';
    INSERT INTO purchase_clicks (product_id, ip)
      SELECT id, 'x' FROM products WHERE external_id = 'B-1';
    UPDATE products SET click_count = CASE external_id WHEN 'A-1' THEN 3 ELSE 1 END;
    UPDATE products SET hot_score = 0;`);
  await runShelf();
  const before = await shelfState();
  assert.deepEqual(
    before.map((row) => row.e),
    ["B-1", "A-1"],
  );
  assert.equal(before[1]!.y, 2020);

  await db.exec("DELETE FROM purchase_clicks");
  await runShelf();
  assert.deepEqual(await shelfState(), before);
});
