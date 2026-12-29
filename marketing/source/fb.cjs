const fs=require('fs');const m=fs.readFileSync('v3.html','utf8');
const head=m.slice(0,m.indexOf('<div id="mall-search-wide"'));
const icon=(i,x,y,w,r)=>`<div class="card" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w}px;transform:rotate(${r}deg)"><svg><use href="#${i}"/></svg></div>`;
const bag=(x,y,w)=>`<svg style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w*1.02}px"><use href="#bag"/></svg>`;
fs.writeFileSync('fb.html',head+`<style>html,body{margin:0;background:#000}.w{position:relative;overflow:hidden;background:#1d7580}</style>
<div id="profile" class="w" style="width:1080px;height:1080px"><div style="position:absolute;left:90px;top:90px;width:900px;height:900px;border-radius:50%;background:#2a858f"></div>${bag(260,240,560)}</div>
<div id="cover" class="w" style="width:1640px;height:624px"><div style="position:absolute;left:420px;top:-160px;width:800px;height:800px;border-radius:50%;background:#2a858f"></div>
${icon('cake',290,60,190,-9)}${icon('keyring',100,330,170,8)}${icon('cup',60,60,150,7)}${icon('donut',360,350,170,-6)}${icon('bear',1160,60,190,9)}${icon('flower',1370,330,170,-8)}${icon('yarn',1430,60,150,-7)}${icon('cookie',1110,350,170,6)}</div>`)
