/**
 * 聯絡視窗的共用狀態（layout、設定頁、商品檢舉共用）
 * @returns 視窗開關與表單內容
 */
export function useContact() {
  const contactOpen = useState("contactOpen", () => false);
  const contactForm = useState("contactForm", () => ({
    name: "",
    email: "",
    subject: "",
    message: "",
  }));
  return { contactOpen, contactForm };
}
