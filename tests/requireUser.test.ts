import assert from "node:assert/strict";
import { test } from "node:test";
import type { H3Event } from "h3";
import { requireUser } from "../server/utils/supabase.ts";

test("登入驗證：服務太忙或故障時，不能說成登入失效", async (t) => {
  // 這幾個在 Nitro 裡是自動匯入的
  Object.assign(globalThis, {
    createError: (e: object) => Object.assign(new Error(), e),
    getRequestHeader: () => "Bearer token",
    useRuntimeConfig: () => ({
      public: { supabaseUrl: "http://auth.test" },
      supabaseSecretKey: "test",
    }),
  });
  t.mock.method(console, "error", () => {});
  let authStatus = 0;
  t.mock.method(globalThis, "fetch", async () => {
    if (!authStatus) throw new TypeError("fetch failed");
    return Response.json({ msg: "x" }, { status: authStatus });
  });

  const cases: [number, number][] = [
    [401, 401],
    [403, 401],
    [429, 500],
    [500, 500],
    [503, 500],
    [0, 500], // 連不上
  ];
  for (const [status, expected] of cases) {
    authStatus = status;
    await assert.rejects(
      requireUser({} as H3Event),
      { statusCode: expected },
      `登入服務回 ${authStatus}`,
    );
  }
});
