<template>
  <ArticlePage slug="how-to-buy">
    <div class="answer">
      <p>
        <strong>先講結論：</strong
        >在賣貨便商城搜尋商品，打開商品頁，按「前往賣貨便購買」，再到賣貨便選規格、填寄送資訊、按「結帳」。付款和取貨都在賣貨便完成。
      </p>
    </div>

    <p>
      賣貨便商城就是本站，負責幫你找商品，不收錢也不處理訂單。下面的截圖是手機畫面，商品都是示範資料。
    </p>

    <h2>步驟 1：輸入你想找的東西</h2>
    <p>
      點最上面的搜尋欄，輸入商品或賣場名稱。打字時會先跳出建議，看到想要的可以直接點。
    </p>
    <figure>
      <img
        src="~/assets/articles/search-suggest.webp"
        alt="在搜尋欄輸入蛋糕，下方列出 4 件符合的商品"
        width="780"
        height="1390"
        loading="lazy"
      />
      <figcaption>打兩三個字就會出現建議</figcaption>
    </figure>

    <h2>步驟 2：用篩選縮小範圍</h2>
    <p>
      結果太多時，先選分類，再選價格範圍。只想看特價就勾「特價」。也可以改成依最新或價格排序。
    </p>
    <figure>
      <img
        src="~/assets/articles/search-filter.webp"
        alt="蛋糕的搜尋結果，紅框標出價格、特價和排序的篩選列"
        width="780"
        height="1390"
        loading="lazy"
      />
      <figcaption>紅框由左到右：價格、特價、排序</figcaption>
    </figure>

    <h2>步驟 3：看清楚商品頁</h2>
    <p>按購買之前，先看這幾項：</p>
    <ul>
      <li>規格和價格，紅字是特價，旁邊劃掉的是原價</li>
      <li>「資料更新於幾天前」，日期越久，價格越可能變過</li>
      <li>商品說明裡的出貨時間、保存方式和退換貨規則</li>
      <li>其他買家的評論</li>
    </ul>

    <h2>步驟 4：按「前往賣貨便購買」</h2>
    <p>
      會打開賣家的賣貨便賣場。先確認網址開頭是
      <code>https://myship.7-11.com.tw/</code>，再找到同一件商品。
    </p>
    <figure>
      <img
        src="~/assets/articles/product-buy.webp"
        alt="商品頁的規格和價格，紅框標出前往賣貨便購買按鈕"
        width="780"
        height="1160"
        loading="lazy"
      />
      <figcaption>價格以賣貨便頁面顯示的為準</figcaption>
    </figure>

    <h2>步驟 5：在賣貨便結帳</h2>
    <ol>
      <li>選規格和數量，放入購物車或直接下單。</li>
      <li>填寫寄送資訊。</li>
      <li>確認金額後，按「結帳」。</li>
    </ol>
    <p>
      訂單有最低金額，商品加運費一起算：常溫店取 58 元、冷凍店取 120
      元、常溫宅配 200 元、冷凍宅配 210 元。
    </p>

    <h2>常見問題</h2>
    <h3>可以一次買不同賣場的商品嗎？</h3>
    <p>不行。購物車只能結同一個賣場的商品，不同賣場要分開下單。</p>
    <h3>下單後可以自己取消嗎？</h3>
    <p>
      官方說明買家不能自行取消。要取消的話，盡快到訂單的「問答中心」跟賣家說，由賣家處理。包裹寄出後就不能取消了。
    </p>
    <h3>怎麼聯絡賣家？</h3>
    <p>
      用該筆訂單的「問答中心」。沒有加入會員的話，點訂單信件裡的訂單編號，就能進去提問。
    </p>
    <h3>賣家要我改用別的方式付錢，可以嗎？</h3>
    <p>
      建議不要。離開賣貨便付款，出問題時官方很難幫你把錢追回來。更多判斷方法看<NuxtLink
        to="/articles/avoid-scams"
        >賣貨便詐騙怎麼分辨</NuxtLink
      >。
    </p>

    <p>
      準備好了就<NuxtLink to="/search">開始找商品</NuxtLink
      >。想知道其他找法，看<NuxtLink to="/articles/search-myship"
        >賣貨便的 4 個搜尋方法</NuxtLink
      >。
    </p>

    <h2>資料來源</h2>
    <p>以下資料於 2026 年 12 月 29 日查詢，之後可能變動。</p>
    <ul>
      <li>
        <a href="https://myship.7-11.com.tw/Home/HelpCenter" rel="noopener"
          >賣貨便幫助中心</a
        >（下單步驟、最低金額、取消訂單）
      </li>
    </ul>
  </ArticlePage>
</template>
