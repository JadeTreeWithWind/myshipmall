export default defineEventHandler(async (event) => {
  const { shopId, scrapeCache, cacheKey } = await guardImport(
    event,
    "scrape",
    10,
  );
  const shopData = await scrapeMyship(shopId);

  // 存 10 分鐘，等使用者確認匯入
  await scrapeCache.put(cacheKey, JSON.stringify(shopData), {
    expirationTtl: 600,
  });

  return shopData;
});
