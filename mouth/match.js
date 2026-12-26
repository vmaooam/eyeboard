// 입술 움직임 기록을 다듬고 서로 비교한다. 화면이나 카메라와는 상관없는 계산만 둔다
const mid=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:0};
export const FRAMES=24;
const size=v=>Math.hypot(...v);

// rest: 말하기 전 화면들, talk: 말하는 동안의 화면들. 각각 [{t, f:[...]}] (f가 null이면 입술을 놓친 화면)
// → {seq: FRAMES개의 [변화량], dur: 초} 또는 {why: 다시 해야 하는 까닭}
export const clean=(rest,talk)=>{
  const r=rest.filter(x=>x.f),k=talk.filter(x=>x.f);
  if(r.length<4||k.length<12||k.length/talk.length<.8)return{why:'입술을 자주 놓쳤어요. 얼굴을 정면으로 비춰 주세요.'};
  const base=r[0].f.map((_,i)=>mid(r.map(x=>x.f[i])));
  const off=x=>x.f.map((v,i)=>v-base[i]);
  const noise=mid(r.map(x=>size(off(x)))),m=k.map(x=>({t:x.t,v:off(x)}));
  const peak=Math.max(...m.map(x=>size(x.v))),cut=Math.max(.035,noise*3,peak*.15);
  if(peak<Math.max(.07,noise*4))return{why:'입 움직임이 거의 안 보였어요. 조금 더 크게 해 주세요.'};
  let a=m.findIndex(x=>size(x.v)>cut),b=m.length-1;while(b>a&&size(m[b].v)<=cut)b--;
  a=Math.max(0,a-1);b=Math.min(m.length-1,b+1);
  const t0=m[a].t,dur=(m[b].t-t0)/1000;
  if(dur<.15)return{why:'너무 짧았어요. 천천히 다시 해 주세요.'};
  const seq=[];let j=a;
  for(let i=0;i<FRAMES;i++){
    const t=t0+(m[b].t-t0)*i/(FRAMES-1);while(j<b-1&&m[j+1].t<t)j++;
    const p=m[j],q=m[j+1],w=Math.min(1,Math.max(0,(t-p.t)/(q.t-p.t||1)));
    seq.push(p.v.map((v,n)=>+(v+(q.v[n]-v)*w).toFixed(3)));
  }
  return{seq,dur:+dur.toFixed(2)};
};

// 말이 끝났는지: 입을 움직인 뒤 quiet 밀리초 동안 처음 모양으로 돌아와 있으면 끝난 것이다. 말 사이에 잠깐 쉬는 것은 끝으로 보지 않게 넉넉히 둔다
export const ended=(rest,talk,quiet=2000)=>{
  const r=rest.filter(x=>x.f),k=talk.filter(x=>x.f);if(r.length<4||k.length<12)return false;
  const base=r[0].f.map((_,i)=>mid(r.map(x=>x.f[i]))),far=x=>size(x.f.map((v,i)=>v-base[i]));
  const noise=mid(r.map(far)),d=k.map(far),peak=Math.max(...d);if(peak<Math.max(.07,noise*4))return false;
  const cut=Math.max(.035,noise*3,peak*.15);let i=d.length-1;while(i>=0&&d[i]<=cut)i--;
  return talk[talk.length-1].t-k[Math.max(0,i)].t>=quiet&&k[k.length-1].t-k[Math.max(0,i)].t>=quiet*.8;
};

// 빠르고 느린 차이를 맞춰 가며 두 기록의 거리를 잰다 (DTW).
// 입을 작게 움직인 날도 알아보도록 크기를 맞춘 뒤 모양을 견주고, 크기와 길이의 차이는 조금만 더한다
const power=x=>Math.sqrt(x.seq.flat().reduce((a,v)=>a+v*v,0)/FRAMES)||1;
export const gap=(x,y)=>{
  const n=FRAMES,band=6,p=power(x),q=power(y);let prev=Array(n+1).fill(Infinity);prev[0]=0;
  for(let i=1;i<=n;i++){
    const cur=Array(n+1).fill(Infinity);
    for(let j=Math.max(1,i-band);j<=Math.min(n,i+band);j++){
      const a=x.seq[i-1],b=y.seq[j-1];let d=0;for(let c=0;c<a.length;c++)d+=(a[c]/p-b[c]/q)**2;
      cur[j]=Math.sqrt(d)+Math.min(prev[j-1],prev[j],cur[j-1]);
    }
    prev=cur;
  }
  return prev[n]/n+.15*Math.abs(Math.log(x.dur/y.dur))+.05*Math.abs(Math.log(p/q));
};

// 가장 가까운 두 기록까지의 평균 거리
const near=(one,list)=>{const d=list.map(x=>gap(one,x)).sort((a,b)=>a-b);return(d[0]+d[1])/2};

// data: {단어: [기록]} → 가까운 순서 [{word, d}]
export const rank=(one,data)=>Object.keys(data).filter(w=>data[w].length>1).map(word=>({word,d:near(one,data[word])})).sort((a,b)=>a.d-b.d);

// 배운 말로 볼 수 있는 가장 먼 거리: 그 말의 기록끼리 벌어진 정도보다 넉넉하게. 매번 똑같이 말하기는 어렵고, 어차피 확인을 눌러야 소리가 난다. 기록이 셋은 있어야 한다
export const limit=list=>1.5*Math.max(...list.map(x=>near(x,list.filter(y=>y!==x))));

// 말마다 최근 기록 10개를 하나씩 빼고 맞혀 본다 (모두 하면 태블릿이 몇 초씩 멈춘다). 여러 날 녹화했으면 같은 날 기록은 모두 빼서 더 엄하게 본다
export const check=data=>{
  const days=new Set(Object.values(data).flat().map(x=>x.day)),byDay=days.size>1,mix={},per={};let n=0,ok=0,top3=0;
  for(const w of Object.keys(data))for(const x of data[w].slice(-10)){
    const rest={};for(const k of Object.keys(data))rest[k]=data[k].filter(y=>y!==x&&(!byDay||y.day!==x.day));
    const r=rank(x,rest);if(r.length<2||!r.some(q=>q.word===w))continue;
    n++;const p=per[w]=per[w]||{n:0,ok:0};p.n++;if(r[0].word===w){ok++;p.ok++}else{const k=w+' → '+r[0].word;mix[k]=(mix[k]||0)+1}
    if(r.slice(0,3).some(q=>q.word===w))top3++;
  }
  return{n,ok,top3,byDay,per,mix:Object.entries(mix).sort((a,b)=>b[1]-a[1])};
};
