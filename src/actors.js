// A single persistent character; camera projection and screen docking are independent of the rig.
(()=>{
 const $=id=>document.getElementById(id),pet=$('pet'),panel=$('petPanel');
 const rig=new CharacterAnimationController(),photo=document.createElement('img');
 photo.className='petPhoto';photo.alt='';photo.draggable=false;photo.dataset.lookImage='';
 pet.appendChild(photo);OrbiLooks.apply();rig.command('wear',OrbiLooks.id);
 const prefers=matchMedia('(prefers-reduced-motion:reduce)');
 const obscured=()=>document.hidden||document.body.dataset.phase==='launch'||!!document.querySelector('dialog[open]');
 function draw(){
  if(rig.reduced){photo.style.transform='';return}
  const {body:B,expression:F}=rig.layers;
  const turn=B.head.x+B.lean.x+(rig.time<rig.waveEnd?.08*Math.sin(rig.time*14):0);
  const lift=rig.height+B.lift.x+Math.max(0,F.jaw.x*4);
  photo.style.transform='translate3d('+rig.airArc+'px,'+(-lift)+'px,0) rotate('+turn+'rad) scale('+(1+B.press.x*.63)+','+(1-B.press.x)+')'
 }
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
 // One rig, not a second portrait. Its feet rest just above the bottom-right
 // nameplate. In a conversation it moves onto the free side of the scene.
 const seat=$('petAnchor');
 let dock=null;
 if(seat){
  const position=()=>{
   const r=seat.getBoundingClientRect();
   dock=r.width?{x:r.left+r.width*.5,y:r.bottom,w:r.width}:null
  };
  const update=()=>{position();refresh()};
  new ResizeObserver(update).observe(seat);
  window.addEventListener('resize',update)
 }
 function start(){
  if(!raf&&!obscured()){last=0;raf=requestAnimationFrame(frame)}
 }
 function cmd(k,val,ms){
  if(k==='walk'||k==='look'){rig.command(k,val,ms);if(k==='walk'&&val)start();return}
  start();
  const time=performance.now();rig.command(k,val,ms);
  if(!ack)ack=time;metrics.commandMaxMs=Math.max(metrics.commandMaxMs,performance.now()-time)
 }
 function frame(now){
  raf=0;
  if(obscured()){last=0;return}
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
  // A still, docked companion breathes on the compositor. The rig wakes
  // for walking, talking, focus, gaze, jumping and settling, not every blink.
  const changing=!!(px.v||py.v||size.v||opacity.v||moving||arrival!==null||rig.rate||rig.jumpPending||
   rig.motion!=='grounded'||rig.locomotion!=='idle'||rig.time<rig.waveEnd||rig.mood||
   Math.abs(rig.layers.body.press.v)>.01||Math.abs(rig.layers.body.head.v)>.015);
  pet.classList.toggle('idling',!changing&&!rig.reduced);
  if(changing&&!rig.reduced)raf=requestAnimationFrame(frame);
  else last=0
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
  const meeting=false;
  const roam=mode==='harbor'||mode==='lobby'||mode==='study';
  const launch=document.body.dataset.phase==='launch'||!document.body.dataset.phase;
  if(arrival!==null){pet.style.pointerEvents='none';pet.tabIndex=-1;return}
  let x=0,y=0,w=0,show=true;
  if(launch&&mode==='postcard'){
   x=W*.307;y=H*.917;w=Math.min(H*.34,W*.22)
  }else if(focus){
   // Use actual space beside the conversation, including its wider profile.
   // The panel stays on the right when the desktop window is resized.
   const free=$('drawer').offsetLeft||W*.45;
   w=Math.min(H*.46,W*.287,free*.81);
   x=Math.min(W*.309,free-w*.53-14);
   y=H*.524+w*.396
  }
  else if(!launch&&seat){
   if(!dock){
    const r=seat.getBoundingClientRect();
    if(r.width)dock={x:r.left+r.width*.5,y:r.bottom,w:r.width}
   }
   if(dock){
    ({x,y,w}=dock);
    if(!opacity.x&&!opacity.target){
     px.x=x;py.x=y;size.x=w;px.v=py.v=size.v=0
    }
   }else show=false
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
   if(!window.studio)return;
   const origin=home?studio.home.position:studio.room.position;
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
  show=show&&!away&&(!launch||mode==='postcard')&&(mode!=='jobs'||seat||focus);
  if(show){px.target=x;py.target=y;size.target=w}
  opacity.target=show?1:0;
  if(reduced()){
   for(const channel of [px,py,size,opacity]){channel.x=channel.target;channel.v=0}
   if(show)pet.style.transform='translate3d('+(px.x-120)+'px,'+(py.x-212)+'px,0) scale('+(size.x/240)+')';
   pet.style.opacity=opacity.x;pet.hidden=!show
  }
  const active=show&&(!moving||focus||seat)?'auto':'none',tab=show?0:-1,back=!away||launch||focus;
  if(pet.style.pointerEvents!==active)pet.style.pointerEvents=active;
  if(pet.tabIndex!==tab)pet.tabIndex=tab;
  if($('petBack').hidden!==back)$('petBack').hidden=back;
  if((show||opacity.x)&&(pet.hidden||opacity.x!==opacity.target||px.x!==px.target||
     py.x!==py.target||size.x!==size.target||moving||rig.reduced!==reduced()))start();
  else if(!show)ack=0;
 }
 function refresh(){window.studio?.project()}
 function expression(name='',ms=0){cmd('expression',quiet?'':name,ms)}
 function sleep(on){
  quiet=on;document.body.classList.toggle('petQuiet',on);cmd('quiet',on);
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
  if(quiet)sleep(false);
  react(false,e.offsetX>157);window.petMenu?.()
 };
 $('petBack').onclick=()=>{away=false;sleep(false);react()};
 document.addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.seen=true;if(focus&&!reduced())start()},{passive:true});
 document.addEventListener('pointerleave',()=>pointer.seen=false);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(raf);raf=last=ack=0}
  else if(opacity.x||opacity.target)start()
 });
 const visibility=new MutationObserver(()=>{if(!obscured()){refresh();start()}});
 for(const el of document.querySelectorAll('dialog'))visibility.observe(el,{attributes:true,attributeFilter:['open']});
 window.orbi={
  project,entrance,controller:rig,stats:metrics,wear:s=>cmd('wear',s||'idle'),move:(v,dir)=>cmd('walk',v,dir),
  react,sleep,expression,clock,focus(on){focus=on;refresh()},
  get quiet(){return quiet},get away(){return away},
  hide(){document.body.classList.add('petQuiet');away=true;panel.hidden=true;refresh()},
  nod(){window.studio?.nod()}
 };
 draw();clock();
})();
