// 粉專貼文圖 1200×1200。執行：node posts.cjs，輸出到 ../images/facebook/
// 圖示取自 more.html，用本機的 Chrome 截圖
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.join(__dirname, '../images/facebook');

const more = fs.readFileSync(path.join(__dirname, 'more.html'), 'utf8');
const symbols = more.slice(more.indexOf('<svg width="0"'), more.indexOf('<style>.pill'));

const icon = (id, size) => `<svg style="width:${size}px;height:${size}px;flex:none"><use href="#${id}"/></svg>`;
const mark = (ok, size) => `<svg viewBox="0 0 100 100" style="width:${size}px;height:${size}px;flex:none"><circle cx="50" cy="50" r="46" fill="${ok ? '#1d7580' : '#b3261e'}"/><path d="${ok ? 'M28 52l15 15l30-32' : 'M34 34l32 32M66 34l-32 32'}" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const page = (bg, blob, body) => `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:1200px;overflow:hidden;position:relative;background:${bg};color:#fff;font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif}
.blob{position:absolute;border-radius:50%;background:${blob};width:1300px;height:1300px;left:-50px;top:480px}
.in{position:absolute;inset:0;padding:84px 90px 70px;display:flex;flex-direction:column;align-items:center}
h1{font-weight:900;font-size:104px;line-height:1.22;text-align:center;white-space:nowrap}
.sub{font-weight:700;font-size:46px;margin-top:22px;text-align:center}
.box{background:#fff;color:#12353b;border-radius:36px;box-shadow:0 24px 60px #0005;width:100%}
.mid{flex:1;width:100%;display:flex;flex-direction:column;justify-content:center;gap:32px}
.pill{background:#fff;color:${bg};border-radius:99px;font-weight:700;font-size:42px;padding:14px 46px;white-space:nowrap}
</style>${symbols}<div class="blob"></div><div class="in">${body}<div class="pill">賣貨商城</div></div>`;

// 1. 詐騙
const bubble = (t) => `<div class="box" style="width:auto;border-radius:14px 40px 40px 40px;padding:30px 42px;font-size:48px;font-weight:700;line-height:1.4">${t}</div>`;
const scam = page('#8a2f4f', '#a4456a', `
<h1><span style="position:relative;left:30px">買家說「下單失敗」</span><br>先不要加 LINE</h1>
<div class="mid"><div style="display:flex;gap:26px;align-items:flex-start">
<div style="width:104px;height:104px;border-radius:50%;background:#e9d3db;display:grid;place-items:center;flex:none;font-size:52px;font-weight:900;color:#8a2f4f">?</div>
<div style="display:flex;flex-direction:column;gap:24px;align-items:flex-start">
${bubble('我下單失敗了，<br>你的賣場沒有通過認證')}${bubble('加這個客服的 LINE 處理')}</div></div>
<div class="box" style="display:flex;align-items:center;justify-content:center;gap:28px;padding:28px;font-size:56px;font-weight:900;color:#b3261e">${mark(false, 76)}這是詐騙，打 165 問</div></div>`);

// 2. 統計（數字來源：app/pages/articles/what-sells-on-myship.vue，點擊占比 = 186/655、17/655）
const MAX = 28.4;
const bar = (v, c) => `<div style="display:flex;align-items:center;gap:20px;height:46px"><div style="width:${(v / MAX) * 620}px;height:46px;background:${c};border-radius:0 8px 8px 0"></div><span style="font-size:42px;font-weight:700">${v}%</span></div>`;
const row = (id, name, items, clicks) => `<div><div style="display:flex;align-items:center;gap:20px;font-size:48px;font-weight:900;margin-bottom:12px">${icon(id, 68)}${name}</div><div style="display:flex;flex-direction:column;gap:8px">${bar(items, '#2a78d6')}${bar(clicks, '#e2557f')}</div></div>`;
const key = (c, t) => `<span style="display:flex;align-items:center;gap:14px"><i style="width:30px;height:30px;border-radius:6px;background:${c}"></i>${t}</span>`;
const stats = page('#12353b', '#1e5a63', `
<h1 style="font-size:92px">飾品上架最多<br>甜點最常被點</h1>
<div class="mid"><div class="box" style="padding:36px 56px;display:flex;flex-direction:column;gap:26px">
<div style="display:flex;gap:48px;font-size:36px;font-weight:700">${key('#2a78d6', '占商品數')}${key('#e2557f', '占購買點擊')}</div>
${row('crystal', '飾品水晶', 18.9, 2.6)}${row('cake', '甜點烘焙', 8.4, 28.4)}</div>
<div style="font-size:30px;text-align:center;line-height:1.5">2026/12/29 統計，只算有匯入賣貨商城的賣場<br>共 4,802 件商品、655 次點擊，點擊不等於下單</div></div>`)
  .replace('<symbol id="cake"', '<symbol id="crystal" viewBox="0 0 100 100"><path d="M28 16h44l20 26-42 46L8 42z" fill="#7fd0c8"/><path d="M28 16h44l20 26H8z" fill="#cfe6e4"/><path d="M34 42l16 46 16-46-16-26z" fill="#4aa9a4"/></symbol><symbol id="cake"');

// 3. 匯入
const item = (id, bg, name) => `<div class="box" style="padding:26px;text-align:center"><div style="background:${bg};border-radius:24px;height:200px;display:grid;place-items:center">${icon(id, 130)}</div><div style="font-size:38px;font-weight:700;margin-top:20px">${name}</div><div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-top:14px;background:#e6f1f0;border-radius:99px;padding:10px;font-size:30px;font-weight:700;color:#1d7580">${icon('link', 32)}專屬網址</div></div>`;
const imp = page('#1d7580', '#2a858f', `
<h1>每件商品<br>都有自己的網址</h1>
<div class="sub">把賣貨便賣場匯進來就有</div>
<div class="mid"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:28px">${item('cake', '#fde3ea', '手工蛋糕')}${item('keyring', '#fff0cf', '手作吊飾')}${item('bear', '#e6f1f0', '小熊玩偶')}</div>
<div style="font-size:50px;font-weight:900;text-align:center">不用登入，不收錢，不抽成</div></div>`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fbposts-'));
for (const [name, html] of Object.entries({ 'post-scam': scam, 'post-stats': stats, 'post-import': imp })) {
  const src = path.join(tmp, name + '.html');
  fs.writeFileSync(src, html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,1200', `--user-data-dir=${path.join(tmp, 'profile')}`, '--virtual-time-budget=3000', `--screenshot=${path.join(OUT, name + '.png')}`, 'file:///' + src.replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log(name);
}
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
