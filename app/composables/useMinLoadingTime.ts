export const useMinLoadingTime = () => {
  /**
   * 確保最小 loading 時間，避免閃爍
   * @param promise 要執行的非同步操作
   * @param minTime 最小顯示時間（毫秒）
   * @returns 原本操作的結果
   */
  const minLoadingTime = async <T>(
    promise: Promise<T> | PromiseLike<T>,
    minTime = 300,
  ): Promise<T> => {
    const [result] = await Promise.all([
      promise,
      new Promise((resolve) => setTimeout(resolve, minTime)),
    ]);
    return result as T;
  };
  return { minLoadingTime };
};
