const DRAFT_KEY = "contact:draft";

/**
 * 聯絡視窗的共用狀態（layout、設定頁、我的訊息、商品檢舉共用）
 * @returns 視窗開關、表單內容與草稿存取
 */
export function useContact() {
  const contactOpen = useState("contactOpen", () => false);
  const contactForm = useState("contactForm", () => ({
    name: "",
    email: "",
    subject: "",
    message: "",
  }));

  /** 登入會離開本站，先存草稿；不管從哪個登入按鈕離開都要存 */
  function saveContactDraft() {
    const { name, email, message } = contactForm.value;
    if (!name && !email && !message) return clearContactDraft();
    sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ form: contactForm.value, open: contactOpen.value }),
    );
  }

  /** 登入回來後填回草稿，離開前視窗是開的才重新打開 */
  function restoreContactDraft() {
    const draft = sessionStorage.getItem(DRAFT_KEY);
    if (!draft) return;
    clearContactDraft();
    const { form, open } = JSON.parse(draft);
    Object.assign(contactForm.value, form);
    contactOpen.value = !!open;
  }

  function clearContactDraft() {
    sessionStorage.removeItem(DRAFT_KEY);
  }

  return {
    contactOpen,
    contactForm,
    saveContactDraft,
    restoreContactDraft,
    clearContactDraft,
  };
}
