/** 是不是 iPhone 或 iPad；iPad 的 Safari 會自稱是 Mac，靠觸控點數分辨 */
export function isIos({ userAgent, maxTouchPoints } = navigator) {
  return (
    /iphone|ipad|ipod/i.test(userAgent) ||
    (/macintosh/i.test(userAgent) && maxTouchPoints > 1)
  );
}
