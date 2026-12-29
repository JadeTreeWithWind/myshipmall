<template>
  <ArticlePage slug="import-shop">
    <div class="answer">
      <p>
        <strong>先講結論：</strong>複製你的賣貨便賣場網址，貼到<NuxtLink
          to="/import"
          >匯入賣場</NuxtLink
        >，看過預覽再按確認就完成。不用登入，也不用付錢，通常 1 分鐘內做得完。
      </p>
    </div>

    <p>下面照順序做就好。截圖是手機畫面，賣場和商品都是示範資料。</p>

    <h2>步驟 1：複製賣場網址</h2>
    <p>
      用瀏覽器打開你的賣貨便賣場，複製網址列的網址。正確的網址長這樣，最後是 GM
      加一串數字：
    </p>
    <p>
      <code>https://myship.7-11.com.tw/general/detail/GM1234567890123</code>
    </p>
    <p>
      如果你複製到的是短網址，先用瀏覽器打開它，等賣場出現後，再複製網址列的網址。
    </p>

    <h2>步驟 2：貼到匯入頁</h2>
    <p>
      打開<NuxtLink to="/import">匯入賣場</NuxtLink
      >，把網址貼到「賣場網址」。手機可以從畫面下方的「匯入賣場」進去。
    </p>
    <figure>
      <img
        src="~/assets/articles/import-url.webp"
        alt="匯入賣場頁面，紅框標出要貼上網址的賣場網址欄位"
        width="780"
        height="1018"
        loading="lazy"
      />
      <figcaption>把網址貼在紅框的欄位</figcaption>
    </figure>

    <h2>步驟 3：勾選確認，按「讀取賣場資料」</h2>
    <p>
      兩個框都要勾，按鈕才能按：確認你是賣家或已取得賣家同意，以及同意服務條款。有時會出現人機驗證，照畫面點一下就好。讀取通常只要幾秒，商品很多的賣場會久一點。
    </p>
    <figure>
      <img
        src="~/assets/articles/import-read.webp"
        alt="紅框標出兩個勾選框（賣家同意、服務條款）和讀取賣場資料按鈕"
        width="780"
        height="1018"
        loading="lazy"
      />
      <figcaption>兩個都打勾，再按按鈕</figcaption>
    </figure>

    <h2>步驟 4：檢查預覽，按「確認匯入」</h2>
    <p>
      看一下賣場名稱、商品數量和價格對不對。沒問題就按「確認匯入」。預覽只保留
      10 分鐘，超過就要重新讀取。
    </p>
    <figure>
      <img
        src="~/assets/articles/import-preview.webp"
        alt="預覽畫面列出賣場名稱、商品和價格，紅框標出確認匯入按鈕"
        width="780"
        height="1310"
        loading="lazy"
      />
      <figcaption>這一步還沒公開，按下確認才會上架</figcaption>
    </figure>

    <h2>步驟 5：看看你的商城</h2>
    <p>
      出現「匯入成功」就完成了。按「前往商城」會打開你的專屬頁面，把這個網址存起來，之後可以貼到社群。
    </p>
    <figure>
      <img
        src="~/assets/articles/import-done.webp"
        alt="匯入成功畫面，顯示共匯入 7 件商品，紅框標出前往商城按鈕"
        width="780"
        height="1086"
        loading="lazy"
      />
      <figcaption>匯入成功的畫面</figcaption>
    </figure>

    <h2>匯入失敗怎麼辦？</h2>
    <h3>出現「格式不正確」</h3>
    <p>
      最常見的原因是網址後面多了東西。從 Facebook 點開的連結，後面常會多一段
      <code>?fbclid=…</code>。把 GM 那串數字後面的字全部刪掉，再試一次。
    </p>
    <figure>
      <img
        src="~/assets/articles/import-error.webp"
        alt="網址後面多了 ?fbclid=abc，欄位下方出現紅字：格式不正確"
        width="780"
        height="1134"
        loading="lazy"
      />
      <figcaption>網址後面有多餘的字，就會看到這個紅字</figcaption>
    </figure>
    <h3>讀取失敗</h3>
    <p>
      先用瀏覽器確認賣場打得開。賣場已經關閉、沒有商品，或賣貨便正在維護時，都讀不到。賣場正常的話，過一陣子再試。
    </p>
    <h3>次數用完了</h3>
    <p>每小時最多讀取 10 次、確認匯入 5 次。等 1 小時後就能再用。</p>

    <h2>匯入之後</h2>
    <h3>改了價格或商品，要怎麼更新？</h3>
    <p>
      系統大約每週自動更新一次。想馬上更新，就用同一個網址再匯入一次，不會產生重複的商品。
    </p>
    <h3>可以在這裡直接改商品內容嗎？</h3>
    <p>
      不行。商品內容都來自賣貨便，這樣買家才不會看到被改過的資料。請先到賣貨便修改，再重新匯入。
    </p>
    <h3>不想放了，怎麼移除？</h3>
    <p>
      打開網頁最下方的「聯絡我」，主旨選「資料移除」，附上賣場網址，我會協助下架。
    </p>

    <p>
      還在考慮要不要匯入？先看<NuxtLink to="/articles/why-import"
        >匯入賣貨商城有什麼好處</NuxtLink
      >。準備好了就<NuxtLink to="/import">開始匯入</NuxtLink>。
    </p>
  </ArticlePage>
</template>
