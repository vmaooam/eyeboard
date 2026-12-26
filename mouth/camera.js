// 카메라를 켜고 화면마다 입술 점을 찾아 알려준다. 영상은 저장하거나 보내지 않는다
const OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],IN=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
const cam=document.createElement('video');cam.playsInline=cam.muted=true;
let eye=null,last=-1,opening=false,seen=0,lock=null;
// 쓰는 동안 화면이 꺼지지 않게 한다. 다른 앱에 다녀오면 풀리므로 다시 건다
const awake=()=>{seen=performance.now();if(!document.hidden&&cam.srcObject)navigator.wakeLock?.request('screen').then(l=>{lock?.release();lock=l},()=>{})};
document.addEventListener('visibilitychange',awake);
const WHY={NotAllowedError:'카메라가 막혀 있습니다. 주소창 왼쪽 아이콘을 눌러 카메라를 허용한 뒤 다시 누르세요.',NotFoundError:'카메라를 찾지 못했습니다.',NotReadableError:'다른 앱이 카메라를 쓰고 있습니다. 그 앱을 닫고 다시 누르세요.',NoCamera:'이 창에서는 카메라를 쓸 수 없습니다. 크롬이나 사파리에서 https 주소로 열어 주세요.'};
// 눈 사이 거리로 나누어 카메라와의 거리가 달라도 같은 값이 나오게 한다: 안쪽 벌림, 바깥 벌림, 너비, 안쪽 너비, 턱
const measure=(p,w,h)=>{const d=(a,b)=>Math.hypot((p[a].x-p[b].x)*w,(p[a].y-p[b].y)*h),e=d(33,263);return[d(13,14),d(0,17),d(61,291),d(78,308),d(1,152)].map(v=>v/e)};
// 얼굴이 돌아간 각도(도): 좌우는 두 눈, 위아래는 이마와 턱의 깊이 차이로 잰다
export const turn=(p,w,h)=>{const a=(i,j)=>Math.atan2((p[j].z-p[i].z)*w,Math.hypot((p[j].x-p[i].x)*w,(p[j].y-p[i].y)*h))*180/Math.PI;return{side:a(33,263),tilt:a(10,152)}};
// 녹화하기 좋은 자리인지 보고 고칠 점 하나를 알려준다. light: 얼굴의 밝기 0~255
export const advice=(p,w,h,light)=>{
  if(!p)return'얼굴이 안 보여요';
  const x=p.map(q=>q.x),y=p.map(q=>q.y),size=(Math.max(...y)-Math.min(...y)),{side,tilt}=turn(p,w,h);
  if(Math.min(...x)<0||Math.max(...x)>1||Math.min(...y)<0||Math.max(...y)>1)return'얼굴이 화면 밖으로 나갔어요';
  if(light<60)return'밝기가 부족해요. 얼굴 앞쪽을 밝게 해 주세요';
  if(light>225)return'너무 밝아요. 빛을 조금 가려 주세요';
  if(size<.35)return'너무 멀어요. 화면을 가까이 대 주세요';
  // 깊이는 카메라에 가까울수록 작다. 턱이 멀면 고개를 숙인 것이다. 환자가 움직이기 어려우니 화면을 옮기게 한다
  if(tilt>25)return'고개가 낮아요. 화면을 조금 내려 주세요';
  if(tilt<-25)return'고개가 높아요. 화면을 조금 올려 주세요';
  if(Math.abs(side)>20)return`고개가 ${side<0?'오른쪽':'왼쪽'}으로 돌아갔어요. 화면을 얼굴 앞으로 옮겨 주세요`;
  return'';
};
// 연결된 카메라 [{id,name,on}]. 이름은 카메라를 켠 뒤에 나온다
export const cameras=async()=>{const now=cam.srcObject?.getVideoTracks()[0]?.getSettings().deviceId;return(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput').map((d,i)=>({id:d.deviceId,name:d.label||'카메라 '+(i+1),on:d.deviceId===now}))};
const open=async v=>{opening=true;try{
  cam.srcObject?.getTracks().forEach(t=>t.stop());
  const s=await navigator.mediaDevices.getUserMedia({video:{...v,width:{ideal:640},height:{ideal:480}},audio:false});
  // 쓰는 도중 외부 카메라 선이 빠지면 앞 카메라로 돌아온다
  s.getVideoTracks()[0].onended=()=>connect().catch(console.error);
  cam.srcObject=s;await cam.play();
}finally{opening=false}};
// 앞 카메라를 켜고, 전에 고른 카메라가 연결돼 있으면 그것으로 바꾼다. 번호는 바뀔 수 있어 이름으로 기억한다
const connect=async()=>{
  await open({facingMode:'user'});let name='';try{name=localStorage['mouth-cam']}catch{}
  const c=name&&(await cameras()).find(x=>x.name===name&&!x.on);
  if(c)try{await open({deviceId:{exact:c.id}})}catch{await open({facingMode:'user'})}
};
export const useCamera=async({id,name})=>{try{await open({deviceId:{exact:id}});localStorage['mouth-cam']=name}catch(e){await connect();throw e}};
// 실패하면 화면에 보여줄 글을 돌려주고, 되면 빈 글을 돌려준다. each({t,f,hint})는 화면마다 불린다
export const openCamera=async(cv,each)=>{
  try{
    if(!navigator.mediaDevices)throw{name:'NoCamera'};
    await connect();
    if(!eye){
      const at=f=>new URL('./lib/'+f,import.meta.url).href,{FaceLandmarker}=await import('./lib/vision_bundle.mjs');
      eye=await FaceLandmarker.createFromOptions({wasmLoaderPath:at('vision_wasm_internal.js'),wasmBinaryPath:at('vision_wasm_internal.wasm')},{baseOptions:{modelAssetPath:at('face_landmarker.task'),delegate:'CPU'},runningMode:'VIDEO',numFaces:1});
    }
  }catch(e){
    console.error(e);if(cam.srcObject)cam.srcObject.getTracks().forEach(t=>t.stop());
    return WHY[e&&e.name]||'준비하지 못했습니다. 인터넷을 확인하고 다시 누르세요.';
  }
  const g=cv.getContext('2d'),tip=document.createElement('div'),dot=document.createElement('canvas'),k=dot.getContext('2d',{willReadFrequently:true});let next=0,retry=0,was='',hint='';
  dot.width=dot.height=8;tip.style.cssText='position:absolute;left:0;right:0;top:0;padding:10px;text-align:center;font-weight:800;font-size:22px;background:#fff;color:#c8102e';cv.after(tip);
  const loop=()=>{
    requestAnimationFrame(loop);
    const t=performance.now();
    const track=cam.srcObject?.getVideoTracks()[0];
    if(cam.readyState<2||cam.currentTime===last||track?.readyState!=='live'||track.muted){
      // 다른 앱이 카메라를 가져가는 등 화면이 멈추면 알리고, 5초마다 다시 켜 본다
      if(t-seen>2500&&!opening){tip.hidden=false;tip.textContent=hint='카메라가 멈췄어요. 다시 켜는 중이에요';each({t,f:null,hint});if(t>retry){retry=t+5000;connect().catch(()=>{})}}
      return;
    }
    last=cam.currentTime;seen=t;
    const w=cam.videoWidth,h=cam.videoHeight,p=eye.detectForVideo(cam,t).faceLandmarks[0];
    // 거울처럼 좌우를 뒤집어 그린다
    const D=self.devicePixelRatio||1,W=cv.clientWidth*D|0,H=cv.clientHeight*D|0;if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
    const s=Math.min(W/w,H/h)||1;
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.setTransform(-s,0,0,s,W-(W-w*s)/2,(H-h*s)/2);g.drawImage(cam,0,0,w,h);
    if(p){g.lineWidth=3*D/s;g.lineJoin='round';[[OUT,'#ff2e4d'],[IN,'#ffe27a']].forEach(([a,c])=>{g.strokeStyle=c;g.beginPath();a.forEach((i,k)=>g[k?'lineTo':'moveTo'](p[i].x*w,p[i].y*h));g.closePath();g.stroke()})}
    if(t>next){
      next=t+400;let light=0;
      if(p){const x=p.map(q=>q.x*w),y=p.map(q=>q.y*h),l=Math.min(...x),u=Math.min(...y);k.drawImage(cam,l,u,Math.max(...x)-l,Math.max(...y)-u,0,0,8,8);const d=k.getImageData(0,0,8,8).data;for(let i=0;i<256;i+=4)light+=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)/64}
      // 잠깐 스친 것은 알리지 않도록 두 번 이어질 때만 바꾼다
      const a=advice(p,w,h,light);if(a===was)hint=a;was=a;
      tip.textContent=hint;tip.hidden=!hint;
    }
    each({t,f:p?measure(p,w,h):null,hint});
  };
  awake();loop();return'';
};
