export const useMinLoadingTime = () => {
  /**
   * loading 至少顯示 300 毫秒，避免閃爍
   * @param promise 要執行的非同步操作
   * @returns 原本操作的結果
   */
  const minLoadingTime = async <T>(
    promise: Promise<T> | PromiseLike<T>,
  ): Promise<T> => {
    const [result] = await Promise.all([
      promise,
      new Promise((resolve) => setTimeout(resolve, 300)),
    ]);
    return result as T;
  };
  return { minLoadingTime };
};
