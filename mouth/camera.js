// 카메라를 켜고 화면마다 입술 점을 찾아 알려준다. 영상은 저장하거나 보내지 않는다
const OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],IN=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
const cam=document.createElement('video');cam.playsInline=cam.muted=true;
let eye=null,last=-1;
const WHY={NotAllowedError:'카메라가 막혀 있습니다. 주소창 왼쪽 아이콘을 눌러 카메라를 허용한 뒤 다시 누르세요.',NotFoundError:'카메라를 찾지 못했습니다.',NotReadableError:'다른 앱이 카메라를 쓰고 있습니다. 그 앱을 닫고 다시 누르세요.',NoCamera:'이 창에서는 카메라를 쓸 수 없습니다. 크롬이나 사파리에서 https 주소로 열어 주세요.'};
// 눈 사이 거리로 나누어 카메라와의 거리가 달라도 같은 값이 나오게 한다: 안쪽 벌림, 바깥 벌림, 너비, 안쪽 너비, 턱
const measure=(p,w,h)=>{const d=(a,b)=>Math.hypot((p[a].x-p[b].x)*w,(p[a].y-p[b].y)*h),e=d(33,263);return[d(13,14),d(0,17),d(61,291),d(78,308),d(1,152)].map(v=>v/e)};
// 실패하면 화면에 보여줄 글을 돌려주고, 되면 빈 글을 돌려준다. each({t,f})는 화면마다 불린다
export const openCamera=async(cv,each)=>{
  try{
    if(!navigator.mediaDevices)throw{name:'NoCamera'};
    cam.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});await cam.play();
    if(!eye){
      const at=f=>new URL('./lib/'+f,import.meta.url).href,{FaceLandmarker}=await import('./lib/vision_bundle.mjs');
      eye=await FaceLandmarker.createFromOptions({wasmLoaderPath:at('vision_wasm_internal.js'),wasmBinaryPath:at('vision_wasm_internal.wasm')},{baseOptions:{modelAssetPath:at('face_landmarker.task'),delegate:'CPU'},runningMode:'VIDEO',numFaces:1});
    }
  }catch(e){
    console.error(e);if(cam.srcObject)cam.srcObject.getTracks().forEach(t=>t.stop());
    return WHY[e&&e.name]||'준비하지 못했습니다. 인터넷을 확인하고 다시 누르세요.';
  }
  const g=cv.getContext('2d');
  const loop=()=>{
    requestAnimationFrame(loop);
    if(cam.readyState<2||cam.currentTime===last)return;last=cam.currentTime;
    const t=performance.now(),w=cam.videoWidth,h=cam.videoHeight,p=eye.detectForVideo(cam,t).faceLandmarks[0];
    // 거울처럼 좌우를 뒤집어 그린다
    const D=self.devicePixelRatio||1,W=cv.clientWidth*D|0,H=cv.clientHeight*D|0;if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
    const s=Math.min(W/w,H/h)||1;
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.setTransform(-s,0,0,s,W-(W-w*s)/2,(H-h*s)/2);g.drawImage(cam,0,0,w,h);
    if(p){g.lineWidth=3*D/s;g.lineJoin='round';[[OUT,'#ff2e4d'],[IN,'#ffe27a']].forEach(([a,c])=>{g.strokeStyle=c;g.beginPath();a.forEach((i,k)=>g[k?'lineTo':'moveTo'](p[i].x*w,p[i].y*h));g.closePath();g.stroke()})}
    each({t,f:p?measure(p,w,h):null});
  };
  loop();return'';
};
