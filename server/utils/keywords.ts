/** 可以推薦的關鍵字。順序不重要，實際排名由商品點擊決定，沒人點的不會出現 */
const KEYWORDS =
  "蛋糕 餅乾 布丁 可麗露 肉桂捲 巧克力 布朗尼 雞蛋糕 泡芙 麻糬 蛋捲 鳳梨酥 起司 抹茶 草莓 果醬 堅果 零食 肉乾 水餃 滷味 雞胸 牛肉 辣椒醬 咖啡 茶葉 禮盒 手鍊 水晶 耳環 項鍊 戒指 髮夾 吊飾 鑰匙圈 娃娃 貼紙 立牌 小卡 漫畫 公仔 吉伊卡哇 三麗鷗 星巴克 帆布袋 包包 短夾 收納 蠟燭 香氛 花束 鉤織 手機殼 貓 狗 寵物".split(
    " ",
  );

/**
 * 依近期商品點擊排出熱門關鍵字
 * @param products 有點擊的商品；hot_score 是「衰減後點擊數」取 ln，要還原才能相加
 * @param keywords 候選關鍵字
 * @returns 熱門到冷門，不含沒有商品的關鍵字
 */
export function rankKeywords(
  products: { name: string; hot_score: number }[],
  keywords: string[] = KEYWORDS,
): string[] {
  const top = products.reduce((max, p) => Math.max(max, p.hot_score), 0);
  return keywords
    .map((keyword) => ({
      keyword,
      score: products
        .filter((p) => p.name.includes(keyword))
        // 先減掉最高分再還原，數字才不會大到溢位
        .reduce((sum, p) => sum + Math.exp(p.hot_score - top), 0),
    }))
    .filter((k) => k.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((k) => k.keyword);
}
