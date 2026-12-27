import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { isIos } from "../app/utils/platform.ts";
import { isSubscribedWith } from "../app/utils/push.ts";
import { parsePushEndpoint, vapidAuthorization } from "../server/utils/push.ts";

test("只接受瀏覽器廠商的通知網址", () => {
  for (const url of [
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-sg2p.notify.windows.com/w/?token=abc",
  ]) {
    assert.equal(parsePushEndpoint(url), url);
  }
  for (const url of [
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://fcm.googleapis.com@evil.com/x",
    "https://fcm.googleapis.com.evil.com/x",
    "https://evilpush.apple.com/x",
    "https://127.0.0.1/x",
    `https://fcm.googleapis.com/${"a".repeat(1000)}`,
    "abc",
    null,
  ]) {
    assert.equal(parsePushEndpoint(url), null);
  }
});

test("VAPID 簽章可以用公鑰驗證，對象是通知服務", async () => {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const raw = await crypto.subtle.exportKey("raw", pair.publicKey);
  const publicKey = Buffer.from(raw).toString("base64url");
  const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);

  const header = await vapidAuthorization(
    "https://web.push.apple.com/abc",
    { publicKey, privateKey: d! },
    "https://example.com",
  );
  const [, token, k] = header.match(/^vapid t=(\S+), k=(\S+)$/)!;
  assert.equal(k, publicKey);

  const [head, claims, signature] = token!.split(".");
  assert.ok(
    await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pair.publicKey,
      Buffer.from(signature!, "base64url"),
      new TextEncoder().encode(`${head}.${claims}`),
    ),
  );
  const { aud, exp, sub } = JSON.parse(
    Buffer.from(claims!, "base64url").toString(),
  );
  assert.equal(aud, "https://web.push.apple.com");
  assert.equal(sub, "https://example.com");
  const hours = (exp - Date.now() / 1000) / 3600;
  assert.ok(hours > 0 && hours <= 24);
});

test("收到訊號會跳通知，點了打開我的訊息", () => {
  const handlers: Record<string, (event: object) => void> = {};
  const calls: string[] = [];
  runInNewContext(
    readFileSync(new URL("../public/push-sw.js", import.meta.url), "utf8"),
    {
      self: {
        addEventListener: (type: string, fn: (event: object) => void) =>
          (handlers[type] = fn),
        registration: {
          showNotification: (title: string) => calls.push(title),
        },
        clients: { openWindow: (url: string) => calls.push(url) },
      },
    },
  );
  const waitUntil = () => {};
  handlers.push!({ waitUntil });
  handlers.notificationclick!({
    waitUntil,
    notification: { close: () => calls.push("close") },
  });
  assert.deepEqual(calls, ["管理員回覆了你的訊息", "close", "/messages"]);
});

test("網站換過金鑰，舊的訂閱要認得出來", () => {
  const key = Buffer.from([4, 251, 255, 254, 62]);
  const subscription = {
    options: {
      applicationServerKey: new Uint8Array(key).buffer,
      userVisibleOnly: true,
    },
  };
  assert.ok(isSubscribedWith(subscription, key.toString("base64url")));
  assert.ok(!isSubscribedWith(subscription, "BAAA"));
});

test("iPad 自稱 Mac 也認得出來，真的 Mac 不會誤認", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
  assert.ok(isIos({ userAgent: mac, maxTouchPoints: 5 } as Navigator));
  assert.ok(!isIos({ userAgent: mac, maxTouchPoints: 0 } as Navigator));
  assert.ok(isIos({ userAgent: "iPhone", maxTouchPoints: 5 } as Navigator));
  assert.ok(!isIos({ userAgent: "Android", maxTouchPoints: 5 } as Navigator));
});
