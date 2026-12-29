/**
 * 給搜尋引擎的麵包屑：搜尋結果會顯示名稱，而不是一串編號
 * @param crumbs 由上層到目前頁面的 [名稱, 完整網址]
 * @returns schema.org 的 BreadcrumbList
 */
export const breadcrumbLd = (crumbs: [name: string, url: string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map(([name, item], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item,
  })),
});
