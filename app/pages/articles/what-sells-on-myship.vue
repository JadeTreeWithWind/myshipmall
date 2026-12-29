<script setup lang="ts">
// 2026-12-29 的統計結果；不含贈品、包材費這類附加項目（category = addon）
const ROWS = [
  { value: "jewelry", count: 908, share: "18.9%", shops: 45, median: 369 },
  { value: "food", count: 843, share: "17.6%", shops: 92, median: 219 },
  { value: "anime", count: 752, share: "15.7%", shops: 93, median: 100 },
  { value: "fashion", count: 452, share: "9.4%", shops: 42, median: 399 },
  { value: "craft", count: 445, share: "9.3%", shops: 61, median: 220 },
  { value: "sweets", count: 405, share: "8.4%", shops: 72, median: 215 },
  { value: "home", count: 217, share: "4.5%", shops: 64, median: 160 },
  { value: "beauty", count: 108, share: "2.2%", shops: 17, median: 280 },
  { value: "drinks", count: 86, share: "1.8%", shops: 18, median: 300 },
  { value: "pet", count: 81, share: "1.7%", shops: 7, median: 199 },
].map((row) => ({
  ...row,
  label: CATEGORIES.find((c) => c.value === row.value)!.label,
}));
</script>

<template>
  <ArticlePage slug="what-sells-on-myship">
    <div class="answer">
      <p>
        <strong>先講結論：</strong>在賣貨便商城收錄的 4,802
        件商品裡，<strong>飾品水晶最多（18.9%）</strong>，接著是生鮮美食（17.6%）和動漫周邊（15.7%）。價格普遍不高，<strong
          >一半的商品不超過 250 元</strong
        >。
      </p>
    </div>

    <h2>哪一類商品最多？</h2>
    <div
      class="overflow-x-auto"
      tabindex="0"
      role="region"
      aria-label="各分類商品統計表"
    >
      <table class="table">
        <thead>
          <tr>
            <th scope="col">分類</th>
            <th scope="col">商品數</th>
            <th scope="col">占比</th>
            <th scope="col">賣場數</th>
            <th scope="col">價格中位數</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in ROWS" :key="row.value">
            <th scope="row">
              <NuxtLink :to="`/search?category=${row.value}`">{{
                row.label
              }}</NuxtLink>
            </th>
            <td>{{ row.count }}</td>
            <td>{{ row.share }}</td>
            <td>{{ row.shops }}</td>
            <td>{{ row.median }} 元</td>
          </tr>
          <tr>
            <th scope="row">其他（分不出類別）</th>
            <td>505</td>
            <td>10.5%</td>
            <td>72</td>
            <td>200 元</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      「中位數」是把價格由低排到高，正中間那一個。一個賣場可能同時賣好幾類，所以賣場數加起來會超過
      284。
    </p>

    <h2>賣什麼價錢最多？</h2>
    <ul>
      <li>未滿 100 元：946 件（19.7%）</li>
      <li>100–299 元：1,881 件（39.2%）</li>
      <li>300–999 元：1,646 件（34.3%）</li>
      <li>1,000 元以上：329 件（6.9%）</li>
    </ul>
    <p>
      也就是說，將近六成的商品不到 300 元。動漫周邊最便宜，中位數是 100
      元，因為有很多貼紙、明信片和小吊飾。服飾包包最高，中位數是 399 元。
    </p>

    <h2>買家最想買什麼？</h2>
    <p>
      看「前往賣貨便購買」的點擊，結果不太一樣。累計 655 次點擊裡，<strong
        >甜點烘焙占了 186 次（28.4%），是第一名</strong
      >，但它只占商品數的 8.4%。接著是生鮮美食 138 次、動漫周邊 110 次。
    </p>
    <p>
      飾品水晶剛好相反：商品最多，點擊只有 17
      次。這個樣本不大，而且點擊不等於真的下單，當成參考就好。
    </p>

    <h2>各分類都有哪些東西？</h2>
    <ul>
      <li>
        <NuxtLink to="/search?category=jewelry">飾品水晶</NuxtLink
        >：項鍊、耳環、手鍊、白水晶、原石擺件
      </li>
      <li>
        <NuxtLink to="/search?category=food">生鮮美食</NuxtLink
        >：水餃、牛排、海鮮、肉乾、冷凍熟食
      </li>
      <li>
        <NuxtLink to="/search?category=anime">動漫周邊</NuxtLink
        >：壓克力立牌、海報、明信片、貼紙、吊飾
      </li>
      <li>
        <NuxtLink to="/search?category=craft">手作花藝</NuxtLink
        >：編織吊飾、永生花、手機掛繩
      </li>
      <li>
        <NuxtLink to="/search?category=sweets">甜點烘焙</NuxtLink
        >：可麗露、布朗尼、巴斯克蛋糕、手工餅乾
      </li>
    </ul>

    <h2>想開賣場，可以怎麼用這份數據？</h2>
    <ul>
      <li>
        <strong>定價有參考。</strong
        >先看同類商品的中位數。比它高很多時，說明裡要講清楚貴在哪裡。
      </li>
      <li>
        <strong>特價不算普遍。</strong>只有 780
        件（16.2%）標示特價，做活動比較容易被注意到。
      </li>
      <li>
        <strong>飾品件數最多。</strong>有賣飾品的賣場，平均上架 20
        件，商品名稱寫清楚材質和款式才容易被找到。
      </li>
    </ul>
    <p>
      想讓更多人看到，可以接著看<NuxtLink to="/articles/get-more-views"
        >7 個增加賣場曝光的方法</NuxtLink
      >。
    </p>

    <h2>這份統計怎麼來的？</h2>
    <ul>
      <li>統計日期：2026 年 12 月 29 日。</li>
      <li>
        範圍：賣貨便商城收錄、仍在營業的 284 個賣場，共 4,802 件上架商品。另外
        145 件贈品、包材費等附加項目不列入。
      </li>
      <li>價格：有多種規格的商品，用最低價計算。</li>
      <li>
        限制：這是有匯入本站的賣場，<strong>不代表整個賣貨便</strong>。分類由系統依商品名稱自動判斷，看不出來才看商城名稱，難免有少數分錯。
      </li>
    </ul>
    <p>歡迎引用這份數據，附上本頁連結就可以。</p>
  </ArticlePage>
</template>
