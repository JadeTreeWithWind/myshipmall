const FAILURE_MESSAGES = {
  closed: "這個賣場已關閉或不存在",
  empty: "這個賣場目前沒有商品",
  unreadable: "無法解析賣場商品資料，請確認網址正確，或聯絡管理員回報問題",
};

export default defineEventHandler(async (event) => {
  const { shopId, scrapeCache, cacheKey } = await guardImport(
    event,
    "scrape",
    10,
  );
  const result = await scrapeMyship(shopId);
  if (result.status !== "ok") {
    throw createError({
      statusCode: 422,
      message: FAILURE_MESSAGES[result.status],
    });
  }

  // 存 10 分鐘，等使用者確認匯入
  await scrapeCache.put(cacheKey, JSON.stringify(result.shop), {
    expirationTtl: 600,
  });

  return result.shop;
});
