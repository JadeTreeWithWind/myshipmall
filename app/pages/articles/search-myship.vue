<template>
  <ArticlePage slug="search-myship">
    <div class="answer">
      <p>
        <strong>先講結論：</strong
        >賣貨便官網首頁沒有商品搜尋框，買家大多是點賣家分享的連結進賣場。想用關鍵字找，可以到<NuxtLink
          to="/search"
          >賣貨便商城搜尋頁</NuxtLink
        >輸入商品或賣場名稱；如果你已經有賣場編號，直接用網址打開最快。
      </p>
    </div>

    <h2>方法一：用賣貨便商城搜尋商品和賣場</h2>
    <p>
      賣貨便商城（就是本站）是獨立開發的非官方網站，把賣家和網友匯入的賣貨便賣場整理在一起，讓你用關鍵字搜尋。
    </p>
    <ol>
      <li>
        打開<NuxtLink to="/search">搜尋頁</NuxtLink>，輸入商品或賣場名稱。
      </li>
      <li>用分類、價格範圍或「只看特價」縮小範圍，也可以依熱門或價格排序。</li>
      <li>
        點進商品看規格、價格和評論，再按「前往賣貨便購買」，回到賣貨便官網下單。
      </li>
    </ol>
    <p>
      <strong>要注意：</strong
      >這裡只找得到有匯入的賣場，不是賣貨便的全部。找不到的話，可以把你知道的賣場網址<NuxtLink
        to="/import"
        >匯入進來</NuxtLink
      >，之後就搜得到。價格和庫存大約每週更新一次，下單前以賣貨便頁面為準。
    </p>

    <h2>方法二：用賣場編號直接打開</h2>
    <p>
      一般賣場的編號是 GM
      開頭加一串數字。賣家只給你編號的話，把它接在這個網址後面就能打開：
    </p>
    <p>
      <code class="break-all"
        >https://myship.7-11.com.tw/general/detail/賣場編號</code
      >
    </p>
    <p>
      例如編號是 GM1234567890123，網址就是
      <code class="break-all"
        >https://myship.7-11.com.tw/general/detail/GM1234567890123</code
      >。
    </p>

    <h2>方法三：逛官方的合作賣場專區</h2>
    <p>
      7-ELEVEN 官網有一個<a
        href="https://www.7-11.com.tw/service/myship_collaboration/"
        rel="noopener"
        >賣貨便合作賣場專區</a
      >，依食品、生活、服飾、寵物等分類列出合作賣家。右上角也有搜尋框，但只找得到在專區裡的合作賣家。
    </p>

    <h2>方法四：到社群找賣家的連結</h2>
    <p>
      很多賣家把賣場連結貼在 Facebook 社團、Threads、Instagram 或 LINE
      群組。在社群搜尋「商品名稱＋賣貨便」，常常能找到。
    </p>
    <p>
      點連結前先看網址，賣貨便賣場的網址開頭是
      <code>https://myship.7-11.com.tw/</code>。不確定的話，先看<NuxtLink
        to="/articles/avoid-scams"
        >賣貨便詐騙怎麼分辨</NuxtLink
      >。
    </p>

    <h2>常見問題</h2>
    <h3>賣貨便有 App 嗎？</h3>
    <p>
      有「賣貨便賣家版」App，但它是給賣家管理訂單用的。賣家也可以從 OPENPOINT
      App 的「寄件」進入賣貨便後台。買家用瀏覽器打開賣場連結就能下單。
    </p>
    <h3>可以把不同賣場的商品一起結帳嗎？</h3>
    <p>不行。官方說明購物車只能結同一個賣場的商品，不同賣場要分開下單。</p>
    <h3>賣貨便最低要買多少？</h3>
    <p>
      常溫店到店的訂單，商品加運費要滿 58 元。以 2026 年 12 月的優惠運費 38
      元計算，商品至少要 20 元。
    </p>

    <h2>資料來源</h2>
    <p>以下資料於 2026 年 12 月 29 日查詢，之後可能變動。</p>
    <ul>
      <li>
        <a href="https://myship.7-11.com.tw/Home/HelpCenter" rel="noopener"
          >賣貨便幫助中心</a
        >
      </li>
      <li>
        <a
          href="https://www.7-11.com.tw/service/myship_collaboration/"
          rel="noopener"
          >7-ELEVEN 賣貨便合作賣場專區</a
        >
      </li>
    </ul>
  </ArticlePage>
</template>
