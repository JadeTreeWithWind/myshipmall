// 自己合成的 15 秒配樂：每 3 秒（一個畫面）換一次和弦組，跟影片轉場對齊
const fs=require('fs');const SR=48000,N=SR*15;
function make(out,tr,pat){
 const L=new Float64Array(N),R=new Float64Array(N);let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/1073741823.5-1};
 const f=n=>440*Math.pow(2,(n+tr-69)/12);
 const add=(t0,dur,g,pan,fn)=>{const s=Math.round(t0*SR);for(let i=0;i<dur*SR&&s+i<N;i++){const v=fn(i/SR)*g;L[s+i]+=v*Math.sqrt((1-pan)/2);R[s+i]+=v*Math.sqrt((1+pan)/2)}};
 const S=(x)=>Math.sin(2*Math.PI*x);
 const mar=(t,n,g,p)=>{const h=f(n);add(t,.9,g,p,x=>(1-Math.exp(-x*900))*(S(h*x)*Math.exp(-x*6)+.28*S(h*3.93*x)*Math.exp(-x*18)+.08*S(h*9.2*x)*Math.exp(-x*45)))};
 const bass=(t,n,d)=>{const h=f(n);add(t,d,.30,0,x=>Math.min(1,x*120)*Math.min(1,(d-x)*30)*Math.exp(-x*1.6)*(S(h*x)+.35*S(2*h*x)+.12*S(3*h*x)))};
 const pad=(t,ns,d)=>ns.forEach((n,k)=>[-.06,.06].forEach((c,j)=>{const h=f(n+c);add(t,d+.3,.030,j?.7:-.7,x=>Math.min(1,x*5)*Math.min(1,Math.max(0,(d+.3-x)*3.3))*(S(h*x)+.3*S(2*h*x)))}));
 const kick=t=>add(t,.28,.5,0,x=>S(48*x+ (1-Math.exp(-x*38))*2.6)*Math.exp(-x*15));
 const clap=t=>{let a=0,b=0;add(t,.2,.20,.1,x=>{const w=rnd();a+=.55*(w-a);b+=.12*(a-b);return (a-b)*(Math.exp(-x*32)+.6*(x>.012?Math.exp(-(x-.012)*30):0))})};
 const shk=(t,g)=>{let a=0;add(t,.06,g,-.3,x=>{const w=rnd();const o=w-a;a=w;return o*Math.exp(-x*75)})};
 // C G | Am F | C G | F G | C
 const C=[[48,[60,64,67]],[43,[59,62,67]],[45,[60,64,69]],[41,[60,65,69]],[48,[60,64,67]],[43,[59,62,67]],[41,[60,65,69]],[43,[59,62,67]],[48,[60,64,67]]];
 const e=.1875;
 C.forEach(([b,ch],i)=>{const t=i*1.5,last=i==8;pad(t,ch,last?2.4:1.5);
  if(last){bass(t,b,2.6);[0,1,2].forEach(k=>mar(t+k*.07,ch[k]+12,.22,(k-1)*.4));mar(t+.21,84,.22,.3);[[.75,79],[.9375,81],[1.125,84]].forEach(([d,n])=>mar(t+d,n,.18,.2));kick(t);return}
  bass(t,b,.52);bass(t+.75,b,.33);bass(t+1.125,b+(i%2?0:7),.3);
  const up=[ch[0]+12,ch[1]+12,ch[2]+12,ch[0]+24];
  pat.forEach((p,k)=>{if(p>=0)mar(t+k*e,up[p],k%4==0?.23:.17,k%2?.45:-.35)});
  kick(t);kick(t+.75);if(i>1){clap(t+.375);clap(t+1.125)}
  for(let k=0;k<8;k++) shk(t+k*e,i<2?.03:(k%2?.075:.045));
 });
 // 小空間感
 for(const [d,g] of [[.031,.16],[.047,.13],[.083,.10],[.121,.07]]){const n=Math.round(d*SR);for(let i=N-1;i>=n;i--){const l=L[i-n];L[i]+=R[i-n]*g;R[i]+=l*g}}
 let pk=0;for(let i=0;i<N;i++){const fd=Math.min(1,(N-i)/(SR*.9));L[i]=Math.tanh(L[i]*1.1)*fd;R[i]=Math.tanh(R[i]*1.1)*fd;pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]))}
 const b=Buffer.alloc(44+N*4);b.write('RIFF',0);b.writeUInt32LE(36+N*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(N*4,40);
 for(let i=0;i<N;i++){b.writeInt16LE(Math.round(L[i]/pk*.8*32767),44+i*4);b.writeInt16LE(Math.round(R[i]/pk*.8*32767),46+i*4)}
 fs.writeFileSync(out,b)}
make('music-buyer.wav',0,[0,1,2,3,2,1,2,-1]);
make('music-seller.wav',-3,[0,2,1,2,3,-1,2,1]);
