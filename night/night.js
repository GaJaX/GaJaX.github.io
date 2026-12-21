(() => {
'use strict';
const en=document.documentElement.lang==='en', t=(z,e)=>en?e:z, $=s=>document.querySelector(s);
const BASE=((document.currentScript&&document.currentScript.src)||location.href).replace(/night\/night\.js.*$/,'');
const quiet=matchMedia('(prefers-reduced-motion: reduce)'), sound=$('[data-sound]'), motion=$('[data-motion]');
const canvas=$('.water-light'), plane=$('.chart-plane'), circles=$('.ripples'), status=$('.sound-status');
if(!canvas || !sound) return;
const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const bound=(v,a,b)=>Math.min(b,Math.max(a,v));
let still=quiet.matches||read('port-motion-clean3')==='off', rect;
function measure(){rect=plane.getBoundingClientRect()}
measure();
addEventListener('resize',measure,{passive:true});
const scene=$('.night-tools'); scene.hidden=false;
let mask, W,H,N,a,b,data,ctx2, nStep=0, stamp=0,nextFrame=0,gauge=0,heavy=0;
let tier=((navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||4)<=2)?0:1;
const cadence=()=>tier===1?1000/30:1000/20;
const wet=new Image();
wet.onload=()=>{mask=wet;setup();wake();};
wet.src=BASE+'night/wet.png?v=clean3';
function setMotion(){
 document.body.classList.toggle('freeze',still);motion.setAttribute('aria-pressed',String(still));
 motion.textContent=still?t('让水动起来','Moving map'):t('静止地图','Still map');
 if(still&&nextFrame){cancelAnimationFrame(nextFrame);nextFrame=0;} else wake();
}
motion.onclick=()=>{
 if(quiet.matches){status.textContent=t('设备设为减少动态效果。','Your device requests reduced motion.');return;}
 still=!still;save('port-motion-clean3',still?'off':'on');setMotion();
};
quiet.addEventListener('change',()=>{still=quiet.matches||read('port-motion-clean3')==='off';setMotion();});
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
  p[k]=bound(12+light*.61,0,255);p[k+1]=bound(59+light*.83,0,255);p[k+2]=bound(114+light*.65,0,255);p[k+3]=bound(55+light*.92+28*a2,0,230);
 }
 [a,b]=[b,a];ctx2.putImageData(frame,0,0);
}
function tick(now){
 nextFrame=0;
 if(still||document.hidden||!data)return;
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
let ac,master,windGain,windPan,windSource,buffers={}, enabled=false,wanted=read('port-sound-clean3')!=='off',launch=0,gullTimer,surf=0,scrollT=0,
 lastY=window.scrollY, lastScroll=performance.now(), windStop=0, gustPending=0,pendingTap=null,summer=0;
const leaders=['gull1','gull4','gull5','gull10'];
const replies=['gull6','gull7','gull8','gull9','gull11'];
const boot=performance.now(), mix=.39, clips=[...leaders,...replies,'gull0','gull2','sea0','sea1','sea2','wind'];
const fetches={};
function drawSound(){
 sound.setAttribute('aria-pressed',String(enabled));sound.textContent=enabled?t('环境声关','Mute harbor'):t('开启环境声','Sound on');
}
function ready(name){
 if(!fetches[name])fetches[name]=fetch(BASE+'night/'+name+'.mp3?v=g2').then(r=>{if(!r.ok)throw Error(name);return r.arrayBuffer()}).then(raw=>ac.decodeAudioData(raw)).then(buf=>(buffers[name]=buf)).catch(()=>(buffers[name]={url:BASE+'night/'+name+'.mp3?v=g2'}));
 return fetches[name];
}
async function openAudio(manual=false){
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context){status.textContent=t('这个浏览器不支持互动环境声。','This browser does not support interactive audio.');return;}
 wanted=true;
 if(!ac){
  ac=new Context();
  master=ac.createGain();master.gain.value=0;
  const compressor=ac.createDynamicsCompressor();compressor.threshold.value=-19;compressor.knee.value=15;
  master.connect(compressor);compressor.connect(ac.destination);
  windGain=ac.createGain();windGain.gain.value=0;windPan=ac.createStereoPanner();windGain.connect(windPan).connect(master);
 }
 const token=++launch;
 try{
   await ac.resume();
   if(token!==launch||ac.state!=='running'||!wanted||document.hidden)return;
   if(!enabled){
    enabled=true;drawSound();status.textContent='';
    master.gain.setTargetAtTime($('.feature audio')?.paused===false?0:mix,ac.currentTime,.18);
    const first=ready('gull1');
    [...replies,...leaders.slice(1)].forEach(ready);
    setTimeout(()=>clips.filter(s=>!s.startsWith('gull')||['gull0','gull2'].includes(s)).forEach(ready),650);
    if(!(await first)&&token===launch){await ready('gull4');if(!buffers.gull4)status.textContent=t('海鸥采样暂时无法载入。','The gull recording did not load.');}
    if(token!==launch||!enabled)return;
    chorus(true);
    if(pendingTap&&performance.now()-pendingTap.ts<900&&performance.now()-boot>2200)waveSound(pendingTap.x,true);
    pendingTap=null;
   }
 }catch{if(manual)status.textContent=t('没能开启声音，请再点一下。','Audio didn’t start. Please tap again.');}
}
function stopAudio(retry=false){
 enabled=false;launch++;drawSound();clearTimeout(gullTimer);clearTimeout(windStop);
 if(ac){master.gain.setTargetAtTime(0,ac.currentTime,.04);windGain.gain.setTargetAtTime(0,ac.currentTime,.08);}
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
let openedAt=-Infinity, lastReply=-1;
function chorus(first=false){
 if(!enabled)return;
 const dir=first?-.28:(Math.random()-.5)*1.38, k=summer++%leaders.length;
 const name=leaders[k], lead=buffers[name]?name:(buffers.gull1?'gull1':'gull4');
 if(first)openedAt=performance.now();
 play(lead,dir,first?.19:.14,.052,.975+Math.random()*.06);
 // Borrow the timing of a group: a recognizable leader, two related
 // directions answering, occasional longer call farther from the listener.
 for(let i=0;i<(first?2:(Math.random()<.7?3:2));i++){
   const ix=(lastReply+1+Math.floor(Math.random()*(replies.length-1)))%replies.length;
   lastReply=ix;
   play(replies[ix],dir+(i%2===0?.19:-.21),.083-i*.013,.55+.43*i+Math.random()*.16,.95+Math.random()*.09);
 }
 if(!first&&k%2===0)play(k===0?'gull0':'gull2',-dir*.78,.036,2.3,.95);
 gullTimer=setTimeout(chorus, (first?4750:5300)+Math.random()*3900);
}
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
 scrollT=requestAnimationFrame(()=>{scrollT=0;document.body.style.setProperty('--reading',bound((window.scrollY/innerHeight-.50)*1.85,0,.99).toFixed(3));gust(gustPending,Math.sign(dy));gustPending=0;});
},{passive:true});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(nextFrame)cancelAnimationFrame(nextFrame);nextFrame=0;stopAudio(true);if(ac&&ac.state==='running')ac.suspend().catch(()=>{});}
 else {stamp=0;wake();if(wanted&&activated)openAudio();}
});
const recorded=$('.feature audio');
for(const evt of ['play','pause','ended'])recorded?.addEventListener(evt,()=>{if(ac&&enabled)master.gain.setTargetAtTime(recorded.paused?mix:0,ac.currentTime,.22)});
drawSound();
// Browsers which already allow autoplay can start without an interaction. Otherwise a trusted click unlocks audio.
if(wanted&&!document.hidden){
 if(!navigator.getAutoplayPolicy||navigator.getAutoplayPolicy('audiocontext')==='allowed')openAudio();
}
})();
