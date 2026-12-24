(() => {
'use strict';
const LG=document.documentElement.lang.slice(0,2), t=(z,e,s)=>LG==='zh'?z:LG==='es'?s:e, $=s=>document.querySelector(s);
const BASE=((document.currentScript&&document.currentScript.src)||location.href).replace(/night\/night\.js.*$/,'');
const quiet=matchMedia('(prefers-reduced-motion: reduce)'), sound=$('[data-sound]'), motion=$('button[data-motion]'), root=document.documentElement;
const canvas=$('.water-light'), plane=$('.chart-plane'), circles=$('.ripples'), status=$('.sound-status');
if(!canvas || !sound) return;
const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const bound=(v,a,b)=>Math.min(b,Math.max(a,v));
// 开关状态放在 <html data-anim>（on / calm / off），head 里的内联脚本先定好；这里只负责切换
let still=root.dataset.anim!=='on', rect;
function measure(){rect=plane.getBoundingClientRect()}
measure();
addEventListener('resize',measure,{passive:true});
const surface=$('.port-surface');let dimmed='';
const scene=$('.night-tools'); scene.hidden=false;
let mask, W,H,N,a,b,data,ctx2, nStep=0, stamp=0,nextFrame=0,gauge=0,heavy=0;
let tier=((navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||4)<=2)?0:1;
const cadence=()=>tier===1?1000/30:1000/20;
const wet=new Image();
wet.onload=()=>{mask=wet;setup();wake();};
wet.src=BASE+'night/wet.png?v=tone1';
function setMotion(){
 still=root.dataset.anim!=='on';
 document.body.classList.toggle('freeze',still);motion.setAttribute('aria-pressed',String(!still));
 motion.textContent=still?t('开启动效','Turn motion on','Activar movimiento'):t('暂停动效','Pause motion','Pausar movimiento');
 if(still&&nextFrame){cancelAnimationFrame(nextFrame);nextFrame=0;} else {stamp=0;wake();}
}
motion.onclick=()=>{
 const v=root.dataset.anim==='on'?'off':'on';
 root.dataset.anim=v;save('port-motion-clean3',v);status.textContent='';document.dispatchEvent(new CustomEvent('motion'));
};
document.addEventListener('motion',setMotion);
quiet.addEventListener('change',()=>{if(read('port-motion-clean3'))return;root.dataset.anim=quiet.matches?'calm':'on';document.dispatchEvent(new CustomEvent('motion'));});
const TABLE=2048, sine=Float32Array.from({length:TABLE},(_,i)=>Math.sin(i/TABLE*Math.PI*2)), sm=TABLE-1;
let fronts=[];
function setup(){
 if(!mask)return;
 W=tier?178:119;H=Math.round(W*1300/1650); N=W*H;
 canvas.width=W;canvas.height=H;
 ctx2=canvas.getContext('2d');if(!ctx2){still=true;setMotion();return;}
 // Convert geospatial mask at simulation resolution. Neumann edge reflects; damping lets it die out.
 const tmp=document.createElement('canvas');tmp.width=W;tmp.height=H;
 const tc=tmp.getContext('2d',{willReadFrequently:true});tc.drawImage(mask,0,0,W,H);const rgba=tc.getImageData(0,0,W,H).data;
 data={wet:new Uint8Array(N),loss:new Float32Array(N),active:[],frame:ctx2.createImageData(W,H),phase1:new Int32Array(N),phase2:new Int32Array(N),phase3:new Int32Array(N),shore:new Float32Array(N)};
 a=new Float32Array(N);b=new Float32Array(N);
 for(let i=0;i<N;i++)data.wet[i]=rgba[i*4]>130?1:0;
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  const i=y*W+x;if(!data.wet[i])continue;
  data.active.push(i);
  const ext=Math.min(x,y,W-1-x,H-1-y);
  data.loss[i]=.974-.155*Math.max(0,1-ext/9);
  const nx=x/W, ny=y/H;
  data.phase1[i]=(TABLE*(2.4*nx+10.8*ny+.37*Math.sin(nx*8+ny*4)))|0;
  data.phase2[i]=(TABLE*(-5.8*nx+7.4*ny+.29*Math.sin(nx*13-ny*7)))|0;
  data.phase3[i]=(TABLE*(12.7*nx+18.6*ny+.46*Math.sin(nx*9+ny*9)))|0;
  const rim=4-data.wet[i-1]-data.wet[i+1]-data.wet[i-W]-data.wet[i+W];
  data.shore[i]=rim?14:0;
 }
 // 岸线由上层 land.webp 盖住，水光往岸里多画两格，放大后边缘才不会露锯齿
 data.bleed=[];
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
  const i=y*W+x;if(data.wet[i])continue;let best=9,from=-1;
  for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){const q=i+j*W+k,d=j*j+k*k;if(data.wet[q]&&d<best){best=d;from=q;}}
  if(from>=0)data.bleed.push(i*4,from*4);
 }
 for(const [x,y] of [[.14,.68],[.39,.79],[.74,.59],[.11,.14]])pulse(x,y,1.25);
}
function pulse(nx,ny,power,click=false){
 if(!data)return;
 let x=bound(Math.floor(nx*W),2,W-3),y=bound(Math.floor(ny*H),2,H-3);
 if(!data.wet[y*W+x]){
  let best=1e9,j=-1;
  for(const i of data.active){const dx=i%W-x, dy=Math.floor(i/W)-y, d=dx*dx+dy*dy;if(d<best){best=d;j=i;}}
  if(j<0)return;x=j%W;y=Math.floor(j/W);power*=.71;
 }
 if(click){
   fronts.push({x:x/W,y:y/H,when:performance.now()});if(fronts.length>4)fronts.shift();
 }
 for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
   const i=(y+j)*W+x+k;if(data.wet[i])a[i]=bound(a[i]+power*Math.exp(-.50*(j*j+k*k)),-3,3);
 }
}
function step(now){
 const {wet,loss,active,frame,phase1,phase2,phase3,shore}=data,p=frame.data;
 const lambda=tier?.29:.31;
 fronts=fronts.filter(f=>now-f.when<3600);
 const live=fronts.map(f=>({...f,rad:(now-f.when)*.000205,fade:Math.pow(Math.max(0,1-(now-f.when)/3600),1.4)}));
 const tm=now*.001,s1=(tm*TABLE*.57)|0,s2=(tm*TABLE*.42)|0,s3=(tm*TABLE*.86)|0;
 for(const i of active){
  const h=a[i], l=wet[i-1]?a[i-1]:h, r=wet[i+1]?a[i+1]:h, u=wet[i-W]?a[i-W]:h, d=wet[i+W]?a[i+W]:h;
  b[i]=h+(h-b[i])*loss[i]+lambda*(l+r+u+d-4*h);
  const a1=sine[(phase1[i]-s1)&sm], a2=sine[(phase2[i]-s2)&sm], a3=sine[(phase3[i]-s3)&sm];
  const lift=.57*a1+.34*a2+.13*a3;
  // Field slope and directional swell bend the glints; dark troughs keep the chart visibly navy.
  const slope=bound((l-r)*.83+(d-u)*.58,-1.2,1.2);
  const ridge=Math.max(0,lift+slope*.77-.14);
  const ribbon=Math.max(0,a1+.18*a2-.64);
  const sheen=ridge*ridge*82+ribbon*ribbon*(530+195*a2)+Math.max(0,a1-.70)*Math.max(0,a3+.30)*34;
  let crest=0;
  if(live.length){
    const x=(i%W)/W,y=Math.floor(i/W)/H;
    for(const f of live){
      const dx=x-f.x,dy=(y-f.y)*.80;
      if(Math.abs(dx)>f.rad+.05||Math.abs(dy)>f.rad+.05)continue;
      const distance=Math.sqrt(dx*dx+dy*dy), q=f.rad-distance;
      if(q<-.019||q>.071)continue;
      const first=Math.max(0,1-Math.abs(q)/.013), second=Math.max(0,1-Math.abs(q-.037)/.014);
      crest+=f.fade*(211*first+85*second);
    }
  }
  const light=bound(22+sheen+crest+shore[i]*(.5+lift*.45),0,248), k=i*4;
  // 只用灰：亮部是很淡的冷灰，暗部完全透明，露出下面的深浅层次
  p[k]=bound(120+light*.42,0,255);p[k+1]=bound(120+light*.43,0,255);p[k+2]=bound(128+light*.44,0,255);p[k+3]=bound((light-26)*.62,0,190);
 }
 for(let e=data.bleed,q=0;q<e.length;q+=2){const i=e[q],j=e[q+1];p[i]=p[j];p[i+1]=p[j+1];p[i+2]=p[j+2];p[i+3]=p[j+3];}
 [a,b]=[b,a];ctx2.putImageData(frame,0,0);
}
function tick(now){
 nextFrame=0;
 if(still||document.hidden||!data)return;
 if(window.scrollY>innerHeight*1.15){stamp=0;wake();return;} // 滚过首屏，水面已被盖住，不用算
 if(!stamp||now-stamp>=cadence()-2){
  const dt=stamp?now-stamp:cadence();stamp=now;
  const start=performance.now();
  nStep++;if(nStep%24===0){const from=[[.17,.78],[.42,.74],[.82,.65],[.13,.24]][(nStep/24|0)%4];pulse(from[0],from[1],1.05);}
  step(now);
  gauge=.88*gauge+.12*Math.max(0,dt-cadence());
  heavy=.9*heavy+.1*(performance.now()-start);
  if(tier && nStep>36 && (gauge>15||heavy>8)){tier=0;setup();gauge=0;}
 }
 wake();
}
function wake(){if(!nextFrame&&!still&&data&&!document.hidden)nextFrame=requestAnimationFrame(tick);}
setMotion();
let ac,master,windGain,windPan,windSource,buffers={}, enabled=false,wanted=read('port-sound-clean3')!=='off',launch=0,surf=0,scrollT=0,
 lastY=window.scrollY, lastScroll=performance.now(), windStop=0, gustPending=0,pendingTap=null;
// 海鸥声在 flock.js（独立的一条总线）；这里只管海浪、风和开关
const boot=performance.now(), mix=.39, clips=['sea0','sea1','sea2','wind'], flock=window.Flock||{level(){},attach(){},load:async()=>false,start(){},stop(){}}; // 海鸥声的脚本没载到时，海浪和风照常
const fade=(v,tc)=>{if(!ac)return;master.gain.setTargetAtTime(v*mix,ac.currentTime,tc);flock.level(v,tc)};
const fetches={};
// 系统关了动画的人看到的是安静版，告诉他去哪开，只说一次
if(root.dataset.anim==='calm'&&!read('port-motion-hint')){setTimeout(()=>{if(root.dataset.anim!=='calm')return;status.textContent=t('你的系统关了动画效果，点「开启动效」看完整版','Animations are off on your system. Turn motion on here.','Tu sistema tiene las animaciones desactivadas. Actívalas aquí.');setTimeout(()=>{if(root.dataset.anim==='calm')status.textContent='';save('port-motion-hint','1');},9000);},1800);}
function drawSound(){
 sound.setAttribute('aria-pressed',String(enabled));sound.textContent=enabled?t('关掉环境声','Turn sound off','Quitar sonido'):t('开启环境声','Turn sound on','Activar sonido');
}
function ready(name){
 if(!fetches[name])fetches[name]=fetch(BASE+'night/'+name+'.mp3?v=g2').then(r=>{if(!r.ok)throw Error(name);return r.arrayBuffer()}).then(raw=>ac.decodeAudioData(raw)).then(buf=>(buffers[name]=buf)).catch(()=>(buffers[name]={url:BASE+'night/'+name+'.mp3?v=g2'}));
 return fetches[name];
}
async function openAudio(manual=false){
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context){status.textContent=t('这个浏览器不支持互动环境声。','This browser does not support interactive audio.','Este navegador no admite sonido interactivo.');return;}
 wanted=true;
 if(!ac){
  ac=new Context();
  master=ac.createGain();master.gain.value=0;
  const compressor=ac.createDynamicsCompressor();compressor.threshold.value=-19;compressor.knee.value=15;
  master.connect(compressor);compressor.connect(ac.destination);
  windGain=ac.createGain();windGain.gain.value=0;windPan=ac.createStereoPanner();windGain.connect(windPan).connect(master);
  flock.attach(ac);
 }
 const token=++launch;
 try{
   await ac.resume();
   if(token!==launch||ac.state!=='running'||!wanted||document.hidden)return;
   if(!enabled){
    enabled=true;drawSound();status.textContent='';
    fade($('.feature audio')?.paused===false?0:1,.18);
    openedAt=performance.now();
    setTimeout(()=>clips.forEach(ready),1200);
    if(!(await flock.load())&&token===launch)status.textContent=t('海鸥的录音没载下来，刷新再试。','The gull recordings did not load. Try refreshing.','Las gaviotas no se cargaron. Recarga la página.');
    if(token!==launch||!enabled)return;
    // 首屏那只在的话由它先开口，远处再接；不在就远处自己起头
    flock.start(1.1);
    document.dispatchEvent(new CustomEvent('flock-ready'));
    if(pendingTap&&performance.now()-pendingTap.ts<900&&performance.now()-boot>2200)waveSound(pendingTap.x,true);
    pendingTap=null;
   }
 }catch{if(manual)status.textContent=t('没能开启声音，请再点一下。','Audio didn’t start. Please tap again.','El sonido no arrancó. Toca otra vez.');}
}
function stopAudio(retry=false){
 enabled=false;launch++;drawSound();clearTimeout(windStop);flock.stop();
 if(ac){fade(0,.06);windGain.gain.setTargetAtTime(0,ac.currentTime,.08);}
 if(!retry)pendingTap=null;
}
function play(name,pan,level,wait=0,pitch=1){
 if(!enabled||!buffers[name]||document.hidden)return;
 // 直接双击打开文件（file://）时 fetch 会被拦，退回普通 audio 元素：没有声像，但海鸥照样叫。
 if(buffers[name].url){setTimeout(()=>{if(!enabled||document.hidden)return;const a=new Audio(buffers[name].url);a.volume=Math.min(1,level*mix*2.2);a.preservesPitch=false;a.playbackRate=pitch;a.play().catch(()=>{});},Math.max(0,wait)*1000);return;}
 let src=ac.createBufferSource(),vol=ac.createGain(),st=ac.createStereoPanner(),filter=ac.createBiquadFilter();
 src.buffer=buffers[name];src.playbackRate.value=pitch;vol.gain.value=level;st.pan.value=bound(pan,-.92,.92);
 filter.type='lowpass';filter.frequency.value=name.startsWith('sea')?2850:(level>=.11?3800:2900);
 src.connect(filter).connect(vol).connect(st).connect(master);
 src.onended=()=>{src.disconnect();filter.disconnect();vol.disconnect();st.disconnect();};
 src.start(ac.currentTime+wait);
}
let openedAt=-Infinity;
let lastTap=-1000;
function waveSound(x,explicit=false){
 if(!enabled||(!explicit&&performance.now()-openedAt<1550)||performance.now()-lastTap<190)return;
 lastTap=performance.now();
 const name='sea'+(surf++%3), pos=bound(2*x-1,-.9,.9);
 if(buffers[name])play(name,pos,.073,.025,.95+Math.random()*.1);
 else ready(name).then(buf=>{if(buf&&enabled)play(name,pos,.073,.02,1);});
}
function gust(power,dir){
 if(!enabled||!buffers.wind||buffers.wind.url)return;
 const now=ac.currentTime;
 if(!windSource){
   windSource=ac.createBufferSource();windSource.buffer=buffers.wind;windSource.loop=true;windSource.connect(windGain);windSource.start();
 }
 windPan.pan.setTargetAtTime(dir*.36,now,.24);
 windGain.gain.setTargetAtTime(power*.062,now,.11);
 clearTimeout(windStop);windStop=setTimeout(()=>{if(ac)windGain.gain.setTargetAtTime(0,ac.currentTime,.31)},110);
}
let activated=false;
sound.addEventListener('click',()=>{
 activated=true;
 if(enabled){wanted=false;save('port-sound-clean3','off');stopAudio();status.textContent='';}
 else{wanted=true;save('port-sound-clean3','on');openAudio(true);}
});
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||e.target.closest('.night-tools')||!wanted||enabled||e.pointerType==='touch')return;
 activated=true;openAudio();
},{passive:true,capture:true});
document.addEventListener('click',e=>{
 if(e.defaultPrevented||e.button!==0||e.detail===0||e.target.closest('.night-tools,.feature .transport,a,button')||!e.target.closest('.hero'))return;
 const x=e.clientX, y=e.clientY;
 if(!still){
  const nx=(x-rect.left)/rect.width,ny=(y-rect.top)/rect.height;
  const ix=Math.floor(nx*W),iy=Math.floor(ny*H);
  if(!data?.wet[iy*W+ix]){
   while(circles.childElementCount>=5)circles.firstChild.remove();
   let el=document.createElement('i');el.className='ring';el.style.setProperty('--x',x+'px');el.style.setProperty('--y',y+'px');
   el.addEventListener('animationend',()=>el.remove(),{once:true});circles.append(el);
  }
  pulse(nx,ny,2.4,true);
 }
 if(enabled)waveSound(x/innerWidth);
 else if(wanted){pendingTap={x:x/innerWidth,ts:performance.now()};if(ac?.state!=='running'){activated=true;openAudio();}}
},{passive:true});
addEventListener('scroll',()=>{
 const y=window.scrollY, now=performance.now(), dy=y-lastY, diff=bound(now-lastScroll,12,120);lastY=y;lastScroll=now;
 gustPending=Math.max(gustPending,bound(Math.abs(dy)/diff*.64,0,.92));
 if(scrollT)return;
 scrollT=requestAnimationFrame(()=>{scrollT=0;const dim=bound((window.scrollY/innerHeight-.50)*1.85,0,.99).toFixed(2);if(dim!==dimmed)surface.style.setProperty('--reading',dimmed=dim);gust(gustPending,Math.sign(dy));gustPending=0;});
},{passive:true});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(nextFrame)cancelAnimationFrame(nextFrame);nextFrame=0;stopAudio(true);if(ac&&ac.state==='running')ac.suspend().catch(()=>{});}
 else {stamp=0;wake();if(wanted&&activated)openAudio();}
});
const recorded=$('.feature audio');
for(const evt of ['play','pause','ended'])recorded?.addEventListener(evt,()=>{if(ac&&enabled)fade(recorded.paused?1:0,.22)});
drawSound();
// Browsers which already allow autoplay can start without an interaction. Otherwise a trusted click unlocks audio.
if(wanted&&!document.hidden){
 if(!navigator.getAutoplayPolicy||navigator.getAutoplayPolicy('audiocontext')==='allowed')openAudio();
}
})();
