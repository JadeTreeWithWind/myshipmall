/**
 * 從清單隨機抽幾筆，不重複，也不會動到原本的清單
 * @param list 候選清單
 * @param count 要抽幾筆；超過清單長度就全部回傳
 * @returns 順序已打亂的結果
 */
export function pickRandom<T>(list: readonly T[], count: number): T[] {
  const pool = [...list];
  const picked = Math.min(count, pool.length);
  // Fisher–Yates：只洗需要的前幾筆
  for (let i = 0; i < picked; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, picked);
}
