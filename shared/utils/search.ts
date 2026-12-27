/** 搜尋欄的建議（/api/search/suggestions 的回傳格式） */
export interface SearchSuggestions {
  keywords: string[];
  products: { id: string; name: string; main_image: string | null }[];
  shops: { id: string; name: string; image_url: string | null }[];
}
