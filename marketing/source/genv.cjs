const fs=require('fs');
const m=fs.readFileSync('v3.html','utf8');
const head=m.slice(0,m.indexOf('<div id="mall-search-wide"'));
const css=`<style>html,body{margin:0;overflow:hidden;background:#000}.scene{position:absolute;inset:0;width:1920px;height:1080px;overflow:hidden;color:#fff}.a{position:absolute}.big{font-weight:900;font-size:138px;line-height:1.2;white-space:nowrap}.mid{font-weight:700;font-size:60px;white-space:nowrap}.cx{left:0;width:1920px;text-align:center}.box{background:#fff;color:#12353b;border-radius:52px;box-shadow:0 30px 80px #0006}.star{color:#f5b50a}.off{color:#d6dedf}.sb{border:4px solid #cfd8da;border-radius:99px;display:flex;align-items:center;gap:26px;font-weight:700}.ln{background:#e3e9ea;border-radius:12px;height:26px}.phone{position:absolute}.pillb{background:#fff;border-radius:99px;font-weight:900;white-space:nowrap}</style>`;
// a(內容, 位置, 進場秒數, 動畫)
const a=(html,st,t,an='up',cls='')=>`<div class="a ${cls}" style="${st}" data-t="${t}" data-an="${an}">${html}</div>`;
const blob=(c,x,y,w)=>`<div class="a" style="background:${c};border-radius:50%;left:${x}px;top:${y}px;width:${w}px;height:${w}px"></div>`;
const bag=(x,y,w,t)=>a(`<svg style="width:${w}px;height:${w*1.02}px;display:block"><use href="#bag"/></svg>`,`left:${x}px;top:${y}px`,t,'pop');
const icon=(i,x,y,w,r,t)=>a(`<div class="card" style="position:static;width:${w}px;height:${w}px;transform:rotate(${r}deg)"><svg><use href="#${i}"/></svg></div>`,`left:${x}px;top:${y}px`,t,'pop');
const phone=(img,t,pan)=>a(`<div class="phone" style="position:relative;width:640px;height:1200px;transform:rotate(4deg);border-width:20px;border-radius:84px"><img src="${img}" ${pan?`data-pan="${pan}"`:''}></div>`,'left:1120px;top:90px',t,'right');
const txt=(l,s,t)=>l.map((x,i)=>a(x,`left:130px;top:${270+i*170}px`,t+i*.18,'up','big')).join('')+a(s,`left:134px;top:${300+l.length*170}px`,t+.5,'up','mid');
const S={
 buyer:[
  [0,'#1d7580',blob('#2a858f',480,60,960)+bag(700,300,520,.1)+icon('cake',250,330,250,-9,.35)+icon('bear',1420,330,250,9,.5)+icon('keyring',270,680,250,8,.65)+icon('flower',1400,680,250,-8,.8)+a('甜點、手作、周邊','top:60px',.5,'up','big cx')+a('一次逛完','top:900px;font-size:110px',1.1,'up','big cx')],
  [3,'#a63a5f',blob('#c25579',1000,-120,1300)+txt(['想找什麼？','打字就能找'],'商品和賣場，一起找',.25)+phone('search-suggest.webp',.2)],
  [6,'#3d4f8f',blob('#5265a8',1000,-120,1300)+txt(['先看圖片','先看價格'],'喜歡，再到賣家的賣場下單',.25)+phone('product-top.webp',.2,-90)],
  [9,'#6b3a7d',blob('#86509a',1000,-120,1300)+txt(['可以評分','也能留言'],'買過的心得，留給下一位',.25)+a(`<div style="font-size:52px;font-weight:900">寫下您的評論</div><div style="font-size:38px;font-weight:700;color:#5f7478;margin-top:30px">給幾顆星？</div><div style="font-size:118px;line-height:1.1;margin-top:6px;white-space:nowrap">${[0,1,2,3,4].map(i=>`<span class="off" data-star="${.9+i*.17}">★</span>`).join('')}</div><div style="border:4px solid #cfd8da;border-radius:28px;margin-top:28px;padding:26px 30px;height:170px;font-size:42px;font-weight:700" data-type="1.8" data-text="我的購買心得…"></div>`,'left:1010px;top:240px;width:760px;padding:56px',.2,'right','box')],
  [12,'#1d7580',blob('#2a858f',480,-60,960)+bag(790,90,340,.1)+a('賣貨便商城','top:480px;font-size:170px',.3,'up','big cx')+a('<span class="pillb" style="color:#1d7580;padding:20px 64px;font-size:76px">myshipmall.org</span>','top:740px',.6,'pop','cx')+a('免註冊就能逛','top:920px;font-size:48px',.9,'up','mid cx')]],
 seller:[
  [0,'#12353b',blob('#1d5a63',480,60,960)+bag(700,330,520,.1)+a('有賣貨便賣場嗎？','top:70px',.3,'up','big cx')+icon('box',290,420,270,-9,.6)+icon('search',1360,420,270,9,.8)+a('讓更多人看到你的商品','top:930px;font-size:72px',1,'up','mid cx')],
  [3,'#1d7580',a('匯入賣場，3 步完成','top:90px',.2,'up','big cx')+[['link','貼上網址'],['list','看預覽'],['check','按確認']].map(([i,l],k)=>icon(i,250+k*550,370,320,0,.5+k*.45)+a(`${k+1}. ${l}`,`left:${160+k*550}px;top:740px;width:500px;text-align:center;font-size:76px`,.6+k*.45,'up','big')).join('')+a('不用登入，通常 1 分鐘內完成','top:920px',1.8,'up','mid cx')],
  [6,'#1f4e8c',blob('#2f66ad',1000,-120,1300)+txt(['Google','也搜得到'],'商品有自己的頁面，多個曝光',.25)+a(`<div class="sb" style="padding:26px 38px;font-size:46px;height:112px"><svg style="width:50px;height:50px;flex:none"><use href="#search"/></svg><span data-type=".7" data-text="草莓鮮奶油蛋糕"></span></div><div data-t="1.45" data-an="up"><div style="display:flex;align-items:center;gap:22px;margin-top:48px"><img src="logo.png" style="width:80px;height:80px;border-radius:50%"><div style="font-size:34px;line-height:1.35"><b>賣貨便商城</b><br><span style="color:#5f7478">myshipmall.org › product</span></div></div><div style="font-size:50px;font-weight:700;color:#1a4fb4;margin-top:26px;white-space:nowrap">草莓鮮奶油蛋糕 6 吋 手工現做</div><div class="ln" style="margin-top:34px"></div><div class="ln" style="margin-top:22px;width:70%"></div></div>`,'left:980px;top:270px;width:820px;padding:52px;height:560px',.2,'right','box')],
  [9,'#b03060',blob('#c8527c',1000,-120,1300)+a('0 元','left:130px;top:150px;font-size:360px;line-height:1.1',.2,'pop','big')+a('匯入免費，不抽成','left:134px;top:590px;font-size:108px',.5,'up','big')+a('訂單一樣在你的賣場','left:138px;top:770px',.8,'up','mid')+bag(1190,260,560,.3)+icon('coin',1080,170,210,-9,.7)+icon('box',1610,700,210,8,.9)],
  [12,'#12353b',blob('#1d5a63',480,-60,960)+bag(790,90,340,.1)+a('免費匯入你的賣場','top:480px;font-size:150px',.3,'up','big cx')+a('<span class="pillb" style="color:#12353b;padding:20px 64px;font-size:76px">myshipmall.org</span>','top:730px',.6,'pop','cx')+a('賣貨便商城','top:910px;font-size:48px',.9,'up','mid cx')]]};
const js=`<script>
const clamp=(x)=>Math.min(1,Math.max(0,x)),cub=(x)=>1-Math.pow(1-x,3),back=(x)=>1+2.4*Math.pow(x-1,3)+1.4*Math.pow(x-1,2);
const sc=[...document.querySelectorAll('.scene')];
window.seek=(T)=>{sc.forEach((s,i)=>{const st=+s.dataset.start,t=T-st,end=i<sc.length-1?+sc[i+1].dataset.start+.5:99;s.style.visibility=(t>=0&&T<end)?'visible':'hidden';if(t<0)return;
 s.style.clipPath=i?'circle('+(cub(clamp(t/.5))*125)+'% at 85% 55%)':'none';
 s.querySelectorAll('[data-an]').forEach(e=>{const p=clamp((t-e.dataset.t)/.5),q=e.dataset.an;e.style.opacity=clamp(p*2.5);e.style.transform=q=='pop'?'scale('+(p?Math.max(0,back(p)):0)+')':q=='right'?'translateX('+(1-cub(p))*500+'px)':'translateY('+(1-cub(p))*70+'px)'});
 s.querySelectorAll('[data-star]').forEach(e=>{e.className=t>=+e.dataset.star?'star':'off'});
 s.querySelectorAll('[data-type]').forEach(e=>{const x=e.dataset.text;e.textContent=x.slice(0,Math.floor(clamp((t-e.dataset.type)/.7)*x.length))});
 s.querySelectorAll('[data-pan]').forEach(e=>{e.style.marginTop=cub(clamp((t-1.1)/1.2))*e.dataset.pan+'px'});
})};seek(0)</script>`;
for(const k in S) fs.writeFileSync('video-'+k+'.html',head+css+S[k].map(([s,bg,h],i)=>`<div class="scene" data-start="${s}" style="background:${bg};z-index:${i}">${h}</div>`).join('')+js);
