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
  // 再跑一次，確認可以重複執行
  "02_functions",
  "04_hardening",
  "05_ip_cleanup",
  "06_shop_refresh",
  "07_contact_replies",
];

let db: PGlite;

before(async () => {
  db = await PGlite.create({ extensions: { pg_trgm } });
  // Supabase 內建、但 PGlite 沒有的東西；cron 只記錄，不會真的執行
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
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
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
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
async function asRole<T>(role: "service_role" | "anon", sql: string) {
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
      'mark_shop_empty', 'upsert_shop_with_products', 'increment_click_count')`);
  assert.equal(functions.length, 6);
  for (const { name, anon, user } of functions) {
    assert.deepEqual([anon, user], [false, false], name);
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
  await db.exec("UPDATE products SET min_price = 5");
  await importShop("A");
  assert.notEqual(await updatedAt(), 2020);
});
