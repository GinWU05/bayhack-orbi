// A single persistent character; camera projection and screen docking are independent of the rig.
(()=>{
 const $=id=>document.getElementById(id),pet=$('pet'),guest=$('guest'),panel=$('petPanel');
 // Authoring paths only. The renderer binds the visitor at her seat in 3D.
 guest.innerHTML=`<svg viewBox="0 0 380 660" aria-hidden="true">
 <defs>
 <linearGradient id="hair" x2="0.5" y2="1"><stop stop-color="#b96537"/><stop offset=".55" stop-color="#844629"/><stop offset="1" stop-color="#552f28"/></linearGradient>
 <radialGradient id="skin" cx=".42" cy=".65" r=".63"><stop stop-color="#ffddb2"/><stop offset=".77" stop-color="#ffc997"/><stop offset="1" stop-color="#eb9266"/></radialGradient>
 <linearGradient id="knit" x1=".1" x2="1" y2=".5"><stop stop-color="#b7dcda"/><stop offset=".28" stop-color="#78a7bb"/><stop offset=".9" stop-color="#58809a"/></linearGradient>
 </defs>
 <g stroke-linejoin="round" stroke-linecap="round">
 <path d="M54 550 L60 396 Q64 284 151 275 H229 Q316 284 320 396 L326 550Q190 568 54 550Z" fill="url(#knit)" stroke="#594740" stroke-width="4"/>
 <path d="M140 278L190 358 240 278Q185 267 140 278" fill="#fff6db" stroke="#637788" stroke-width="3"/>
 <path d="M162 248V287Q187 315 218 287V248" fill="#ec986e"/>
 <path d="M118 339L108 550M258 339L266 550M190 357V556" fill="none" stroke="#54748a" stroke-width="4"/>
 <circle cx="190" cy="378" r="8" fill="#ffe0a0" stroke="#7f6246" stroke-width="2"/>
 <circle cx="190" cy="447" r="8" fill="#ffe0a0" stroke="#7f6246" stroke-width="2"/>
 <g class="nod">
 <path d="M190 26Q73 24 51 140C43 201 4 219 43 255Q55 271 78 269Q113 300 190 274Q262 301 298 268Q339 274 348 231C348 205 336 187 329 145Q315 28 190 26" fill="url(#hair)" stroke="#593127" stroke-width="5"/>
 <ellipse cx="189" cy="169" rx="116" ry="109" fill="url(#skin)" stroke="#733e26" stroke-width="4"/>
 <path d="M64 179C42 73 147 -4 231 35Q321 50 327 192Q302 163 275 135L282 153Q249 132 226 93Q189 141 115 147L132 136Q106 148 77 148Z" fill="url(#hair)" stroke="#673522" stroke-width="4"/>
 <path d="M71 104Q114 14 222 36Q109 42 79 175Q76 227 103 248Q58 230 71 104" fill="#ffb85c" opacity=".39"/>
 <path d="M102 104 Q142 54 209 55 Q151 69 120 105L124 91Z" fill="#ffbb74" opacity=".55"/>
 <path d="M243 60Q286 72 304 120Q279 83 243 60" fill="#e89654"/>
 <ellipse cx="111" cy="212" rx="22" ry="11" fill="#ef805e" opacity=".76"/>
 <ellipse cx="270" cy="212" rx="22" ry="11" fill="#ef805e" opacity=".76"/>
 <path d="M122 161Q136 162 146 154M232 153Q242 160 258 161" fill="none" stroke="#8b4e35" stroke-width="5"/>
 <g class="eyes"><ellipse cx="137" cy="187" rx="11" ry="16" fill="#482b23"/><ellipse cx="244" cy="187" rx="11" ry="16" fill="#482b23"/>
 <circle cx="141" cy="181" r="4" fill="#fffceb"/><circle cx="248" cy="181" r="4" fill="#fffceb"/></g>
 <path d="M173 221Q190 237 207 221" stroke="#7b402e" stroke-width="5" fill="none"/>
 </g></g></svg>`;
 const rig=new CharacterAnimationController(),canvas=document.createElement('canvas');
 canvas.setAttribute('aria-hidden','true');pet.appendChild(canvas);
 const draw=createOrbiSkin(canvas,rig,ORBI_ART),prefers=matchMedia('(prefers-reduced-motion:reduce)');
 const reduced=window.entryGate?.reduced||(()=>prefers.matches||document.body.classList.contains('still'));
 const metrics={frames:0,longFrames:0,overBudget:0,worstMs:0,heapBytes:0,frameMs:new Float32Array(600),
  cpuMs:new Float32Array(600),switchMs:new Float32Array(128),switchCount:0,commandMaxMs:0};
 let arrival=null,helloUntil=0;
 let quiet=false,away=false,focus=false,idle,raf=0,last=0,ack=0,mode='harbor',moving=false;
 const pointer={x:0,y:0,seen:false},probe=new THREE.Vector3(),other=new THREE.Vector3();
 // Analytic critically damped screen-space follow. Moving the anchor cannot teleport a joint.
 class Follow{
  constructor(v){this.x=this.target=v;this.v=0}
  ease(dt,f){
   const a=this.x-this.target,b=this.v+f*a,k=Math.exp(-dt*f);
   this.x=this.target+(a+dt*b)*k;this.v=(this.v-dt*f*b)*k;
   if(Math.abs(this.v)<.017&&Math.abs(this.x-this.target)<.015){this.x=this.target;this.v=0}
  }
 }
 const px=new Follow(innerWidth*.22),py=new Follow(innerHeight*.79),size=new Follow(innerHeight*.285),opacity=new Follow(0);
 function start(){
  if(!raf&&!document.hidden){last=0;raf=requestAnimationFrame(frame)}
 }
 function cmd(k,val,ms){
  if(k==='walk'||k==='look'){rig.command(k,val,ms);return}
  const time=performance.now();rig.command(k,val,ms);
  if(!ack)ack=time;metrics.commandMaxMs=Math.max(metrics.commandMaxMs,performance.now()-time)
 }
 function frame(now){
  raf=0;
  const ms=last?now-last:16.6667,dt=Math.min(.065,Math.max(0,ms*.001)),t=performance.now();last=now;
  rig.reduced=reduced();const f=rig.reduced?35:moving&&!focus?31:15;
  px.ease(dt,f);py.ease(dt,f);size.ease(dt,f);opacity.ease(dt,19);
  if(!opacity.x&&!opacity.target){
   pet.hidden=true;pet.style.opacity=0;ack=0;
   // Finish an interrupted leap or last foot contact even behind a reader.
   // Suspend the renderer at rest; don't reappear half way through an old jump.
   if(rig.motion!=='grounded'||rig.jumpPending||rig.locomotion!=='idle'||rig.time<rig.waveEnd||rig.mood&&Number.isFinite(rig.poseEnd)){
    rig.command('glide',0,0);rig.update(dt);raf=requestAnimationFrame(frame)
   }else last=0;
   return
  }
  if(pet.hidden)pet.hidden=false;
  if(arrival!==null)cmd('look',.16*Math.sin(arrival*4.3),-.88*Math.min(1,Math.max(0,(arrival-.42)*2.26)));
  else if(pointer.seen&&!rig.reduced){
   const y=pointer.y-py.x+size.x*.41,x=pointer.x-px.x,damp=Math.min(1,size.x*2.2/Math.max(1,Math.hypot(x,y)));
   cmd('look',Math.tanh(x/130)*damp,Math.tanh(y/130)*damp)
  }else cmd('look',0,0);
  rig.command('glide',Math.tanh(px.v/1450),Math.tanh(py.v/1070));
  rig.update(dt);draw();
  const style=pet.style;
  if(arrival!==null||px.v||py.v||size.v||!style.transform||!style.opacity||opacity.v)
   style.transform='translate3d('+(px.x-120)+'px,'+(py.x-212)+'px,0) scale('+(size.x/240)+')';
  if(opacity.v||+style.opacity!==opacity.x)style.opacity=opacity.x;
  const n=metrics.frames++%600;
  metrics.frameMs[n]=ms;metrics.cpuMs[n]=performance.now()-t;
  if(ms>33.34)metrics.longFrames++;if(ms>18)metrics.overBudget++;
  if(ms>metrics.worstMs)metrics.worstMs=ms;
  if(n%60===0)metrics.heapBytes=performance.memory?.usedJSHeapSize||0;
  if(ack){metrics.switchMs[metrics.switchCount++%128]=performance.now()-ack;ack=0}
  raf=requestAnimationFrame(frame)
 }
 // Grow the existing rig from the one projected sesame. The shadow and
 // contact point are part of this rig, not a second character in the film.
 function entrance(age){
  if(age===null){
   if(arrival!==null&&arrival>1.03)helloUntil=performance.now()+2050;
   arrival=null;return
  }
  if(away)return;
  helloUntil=0;arrival=age;
  const f=Math.min(1,age/.251),grow=f*f*(3-2*f);
  const impact=Math.max(0,age-.178),jump=Math.max(0,Math.sin(impact*9.14))*.137*Math.exp(-impact*3.27);
  const bounce=Math.sin(impact*18)*Math.exp(-impact*4.29);
  const set=(channel,value)=>{channel.x=channel.target=value;channel.v=0};
  set(px,innerWidth*.642);set(py,innerHeight*(.837-.127*(1-grow)-jump));
  set(size,innerHeight*.198*grow*(1-.084*bounce));set(opacity,Math.min(1,f*2));start()
 }
 function project(next,camera,isMoving){
  mode=next;moving=isMoving;
  const W=innerWidth,H=innerHeight;
  const home=mode==='dawn'||mode==='jobs'||mode==='calling';
  const meeting=mode==='overview'||mode==='work'||mode==='review'||mode==='client'||mode==='evening';
  const roam=mode==='harbor'||mode==='lobby'||mode==='study';
  const launch=document.body.dataset.phase==='launch'||!document.body.dataset.phase;
  if(arrival!==null){pet.style.pointerEvents='none';pet.tabIndex=-1;return}
  let x=0,y=0,w=0,show=true;
  const origin=home?studio.home.position:studio.room.position;
  if(focus){
   // Use actual space beside the conversation, including its wider profile.
   // The panel stays on the right when the desktop window is resized.
   const free=$('conversation').offsetLeft||W*.45;
   w=Math.min(H*.46,W*.287,free*.81);
   x=Math.min(W*.309,free-w*.53-14);
   y=H*.524+w*.396
  }
  else if(roam){
   x=W-116;y=H*.97-49;w=Math.min(H*.18,166);
   if(!launch&&performance.now()<helloUntil&&!window.walker?.guiding&&window.walker?.pose.z===10.35){
    x=W*.642;y=H*.837;w=H*.198
   }else if(!launch&&!moving&&!quiet&&!reduced()&&window.walker?.ahead(probe)){
    other.copy(probe);other.y+=.818;probe.project(camera);other.project(camera);
    const ground=(1-probe.y)*.5;
    if(probe.z>0&&probe.z<1&&Math.abs(probe.x)<.751&&ground>.55&&ground<.827){
     x=(probe.x+1)*W*.5;y=ground*H;w=Math.abs(probe.y-other.y)*H*.5
    }
   }
  }
  else if(home||meeting&&mode!=='client'){
   const narrow=Math.max(0,1.54-W/H),mail=mode==='jobs';
   const dx=mail?.061:home?.018:mode==='overview'?.495-.206*narrow:.507;
   const dy=home?.786:.767,dz=home?-.011:-.314;
   const d=mail?Math.max(.137,.217-narrow*.185):home?.392:mode==='evening'?.467:.41;
   probe.set(dx,dy,dz).add(origin).project(camera);other.set(dx+d,dy,dz).add(origin).project(camera);
   x=(probe.x+1)*W*.5;y=(1-probe.y)*H*.5;w=Math.abs(probe.x-other.x)*W*.5;
   if(mail||mode==='overview'||mode==='review'||mode==='evening'){
    const right=W-(document.getElementById('drawer').offsetWidth||0)-.03*W;
    if(mail){
     const left=W*(.276-.148*Math.max(0,1.52-W/H))+.223*H;
     w=Math.min(w,Math.max(0,(right-left-15)*.93));x=Math.min(right-w*.534-10,Math.max(left+w*.53,x))
    }else x=Math.min(right-w*.55-12,x)
   }
   show=probe.z<1&&w>30&&w<.75*H&&x-w*.35>0&&x+w*.35<W&&y-w*.70>0&&y<H;
  }else show=false;
  show=show&&!away&&!launch;
  if(show){px.target=x;py.target=y;size.target=w}
  opacity.target=show?1:0;
  const active=show&&(!moving||focus)?'auto':'none',tab=show?0:-1,back=!away||launch||focus;
  if(pet.style.pointerEvents!==active)pet.style.pointerEvents=active;
  if(pet.tabIndex!==tab)pet.tabIndex=tab;
  if($('petBack').hidden!==back)$('petBack').hidden=back;
  if(show||opacity.x)start();else ack=0;
 }
 function refresh(){window.studio?.project()}
 function expression(name='',ms=0){cmd('expression',quiet?'':name,ms)}
 function sleep(on){
  quiet=on;document.body.classList.toggle('quiet',on);cmd('quiet',on);
  panel.hidden=true;refresh()
 }
 function clock(){
  clearTimeout(idle);idle=setTimeout(()=>{
   if(!pet.hidden&&panel.hidden&&!rig.mood&&!focus&&rig.locomotion==='idle')sleep(true)
  },80000)
 }
 function react(first=false,wave=false){
  if(quiet)sleep(false);
  if(!wave)cmd('jump',first?2:1);
  if(first||wave)cmd('wave',true,first?1760:1120);
  clock();return true
 }
 pet.onclick=e=>{
  if(quiet){sleep(false);react();return}
  react(false,e.offsetX>157);window.petMenu?.()
 };
 $('petBack').onclick=()=>{away=false;sleep(false);react()};
 document.addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.seen=true},{passive:true});
 document.addEventListener('pointerleave',()=>pointer.seen=false);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(raf);raf=last=ack=0}
  else if(opacity.x||opacity.target)start()
 });
 window.orbi={
  project,entrance,controller:rig,stats:metrics,wear:s=>cmd('wear',s||'idle'),move:(v,dir)=>cmd('walk',v,dir),
  react,sleep,expression,clock,focus(on){focus=on;refresh()},
  get quiet(){return quiet},get away(){return away},
  hide(){document.body.classList.add('quiet');away=true;panel.hidden=true;refresh()},
  nod(){studio.nod()}
 };
 draw();clock();
})();
