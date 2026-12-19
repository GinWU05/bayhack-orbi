// First-person outdoor and indoor locomotion in metres. Number keys trace paths; no teleport.
window.createWalk=function({enter,canMove,onPose}){
 const $=id=>document.getElementById(id),keys=new Set(),held=k=>keys.has(k)?1:0;
 const panel=$('roam'),near=$('near'),place=$('place'),pin=$('needle'),route=$('route'),goal=$('destination');
 const map=$('map').querySelector('svg'),routeTrace=$('routeTrace');
 const {sin,cos,atan2,hypot,min,max,abs,exp,PI}=Math;
 const point={x:0,z:10.35,yaw:0,pitch:.105},observed={...point};
 const spots=[
  [-6.84,-2.375,'我的家',-.31],[0,8.77,'湾畔街区',.01],[6.84,-1.117,'湾畔律所',-.328],[0,-11.48,'望海栈桥',-.012]
 ];
 let marked=0,travelled=0;
 let freeLook=false,along=false,friendX=0,friendZ=0;
 let active=false,area='harbor',drag=null,vx=0,vz=0,last=0,stride=0,nearby='',running=0;
 let travel=null,current=0,arrival=null,pace=0,stood=0,stuck=0,field=makeFootpaths(studio.barriers,studio.doors);
 const V=THREE.Vector3,box=(x,y,z,a,b,c)=>new THREE.Box3(new V(x-a,y-b,z-c),new V(x+a,y+b,z+c));
 const hitboxes={home:box(-6.84,.63,-3.87,1.26,.64,.66),sit:box(6.84,.57,-2.5,1.17,.62,.644),pier:box(0,.12,-13.91,2,.83,.38)};
 const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
 function hit(x,y){
  if(!nearby||!hitboxes[nearby])return false;
  mouse.set(x/innerWidth*2-1,1-y/innerHeight*2);ray.setFromCamera(mouse,studio.camera);
  return ray.ray.intersectsBox(hitboxes[nearby])
 }
 function cancel(){
  studio.route.set(null);routeTrace.removeAttribute('points');travel=null;arrival=null;pace=stuck=0;route.hidden=goal.hidden=true;goal.style.display='none'
 }
 function stop(){
  keys.clear();drag=null;vx=vz=0;orbi.move(0,0);
  if(running)cancelAnimationFrame(running);running=0
 }
 function locale(){return area==='harbor'?(point.z< -7.5?'pier':'street'):area}
 function activity(){
  const button=$('gesture'),caption=$('gestureName'),label=studio.gestures.label(locale());
  if(caption.textContent!==label)caption.textContent=label;
  if(button.hidden!==!!travel)button.hidden=!!travel
 }
 function gesture(){
  if(!active||!canMove())return;
  studio.gestures.trigger(locale());activity()
 }
 $('gesture').onclick=gesture;
 function update(){
  const {x,z,yaw,pitch}=point;
  const speed=hypot(vx,vz);
  const rise=studio.reduced()?0:sin(stride*2)*.014*min(1,speed*.46);
  const site=z<.42&&z> -5.4&&abs(abs(x)-6.84)<3.06?x<0?'study':'lobby':'harbor';
  if(area!==site){
   area=site;
   chime(site==='harbor'?493:697)
  }
  studio.walk(area,x,1.58+rise,z,yaw,pitch);
  if(!active)return;
  // The footstep signal is distance-throttled. It can precede the final
  // turn or glide, and is silent while looking around. Mark real changes
  // here; journey coalesces writes and flushes the latest pose on pagehide.
  if(x!==observed.x||z!==observed.z||yaw!==observed.yaw||pitch!==observed.pitch){
   Object.assign(observed,point);onPose?.()
  }
  activity();
  pin.setAttribute('transform','translate('+x+' '+z+') rotate('+yaw*57.29578+')');
  const label=area==='lobby'?'湾畔律所　/　会谈室':area==='study'?'我的家':z< -7.5?'望海栈桥':z< -3?'沿江步道':'湾畔街区';
  if(place.textContent!==label)place.textContent=label;
  let id='',text='';
  if(area==='study'&&abs(x+6.84)<1.24&&z< -1.676&&z> -3.26){id='home';text='回到窗边书桌'}
  else if(area==='lobby'&&abs(x-6.84)<1.266&&z< -.45&&z> -2.12){id='sit';text='入座 · 湾畔律所'}
  else if(area==='harbor'&&z< -10.33){id='pier';text='和小饼看海'}
  if(document.body.classList.contains('exploring')&&id==='home'&&document.body.dataset.stage==='play')id='';
  if(id!==nearby){nearby=id;near.textContent=id?'E　'+text:''}
  near.hidden=!nearby||!!travel;
  if(travel){
   const g=travel.dest,q=travel.path[current],d=hypot(x-q[0],z-q[1])+travel.remaining[current],m=Math.ceil(d);
   if(travel.mark!==current){
    travel.mark=current;
    routeTrace.setAttribute('points',x+','+z+' '+travel.path.slice(current).join(' '));
   }
   if(m!==travel.distance){
    travel.distance=m;
    route.textContent='跟着小饼去'+g[2]+'　·　'+m+' 米　　取消 ×'
   }
  }
 }
 // Feet stay on the same collision-checked stretch of pavement as the player.
 function ahead(v){
  if(area!=='harbor'||!active)return false;
  if(!travel){
   if(along)v.set(friendX,.038,friendZ);
   return along
  }
  let x=point.x,z=point.z,left=3.79;
  for(let i=current;i<travel.path.length;i++){
   const g=travel.path[i],d=hypot(g[0]-x,g[1]-z);
   if(d>=left){
    const a=x+(g[0]-x)*left/d,b=z+(g[1]-z)*left/d;
    if(b<1.57&&Math.abs(a)>3.21||!field.clear(point.x,point.z,a,b))return false;
    v.set(a,.04,b);return true
   }
   left-=d;x=g[0];z=g[1]
  }
  return false
 }
 // Orbi runs beside the player on open pavement. Leave its last footfall in
 // world coordinates while stationary; don't pan the feet with the pointer.
 function beside(){
  if(area!=='harbor'||travel){along=false;return}
  const a=point;
  if(hypot(vx,vz)<.14)return;
  const co=cos(a.yaw),si=sin(a.yaw);
  const b=a.x+si*3.82+co*1.37,z=a.z-co*3.82+si*1.37;
  if(!field.clear(a.x,a.z,b,z)){along=false;return}
  if(z<1.68&&abs(b)>3||a.z<1.53&&abs(a.x)>3){
   along=false;return
  }
  friendX=b;friendZ=z;along=true
 }
 function assist(dt){
  const a=point,t=travel;
  const q=t.path[current],dx=q[0]-a.x,dz=q[1]-a.z,d=hypot(dx,dz);
  const final=current===t.path.length-1;
  let angle=atan2(dx,-dz);
  if(d<.021&&final)angle=t.fixedHeading?0:a.yaw;
  // Look across a bend before stepping into it. The capsule still follows the checked path.
  if(!final&&d<.95){
   const after=t.path[current+1],next=atan2(after[0]-q[0],q[1]-after[1]);
   angle+=atan2(sin(next-angle),cos(next-angle))*(1-d/.95)*.79
  }
  const turn=atan2(sin(angle-a.yaw),cos(angle-a.yaw));
  a.yaw+=Math.sign(turn)*min(3.66*dt,abs(turn)*(1-exp(-10.4*dt)));
  const pitch=final&&d<2?t.dest[3]:-.086;
  a.pitch+=(pitch-a.pitch)*(1-exp(-5.7*dt));
  if(d<.021&&final){
   vx=vz=0;stood+=dt;
   if((abs(turn)<.025&&abs(a.pitch-pitch)<.018)||stood>1.27){
    const done=arrival;cancel();update();orbi.move(0,0);if(!orbi.quiet&&!orbi.away)orbi.react(false,true);
    done?.();return true
   }
   return false
  }
  const indoor=area!=='harbor'||abs(abs(a.x)-6.84)<1.71&&a.z<2.497;
  const m=studio.reduced()?3.26:indoor?3.34:5.45;
  const speed=m*max(.031,cos(turn*.71))*(final?min(1,.26+d*.89):min(1,.54+d*.75));
  pace+=(speed-pace)*(1-exp(-13*dt));
  const step=min(d,pace*dt),sx=dx/d*step,sz=dz/d*step;
  if(field.can(a.x+sx,a.z+sz)){
   a.x+=sx;a.z+=sz;stuck=0;
   if(d<=step+.0001&&!final)current++
  }else if((stuck+=dt)>1.29){
   cancel();window.feedback?.('前面有障碍，换个方向试试。')
  }
  return false
 }
 function step(now){
  running=0;
  if(!active||!canMove()){stop();return}
  const dt=min(.053,max(.001,(now-last)*.001||.016));last=now;
  const a=point,x=a.x,z=a.z;
  const right=held('KeyD')-held('KeyA'),forward=held('KeyW')-held('KeyS');
  const turn=held('ArrowRight')-held('ArrowLeft'),tilt=held('ArrowUp')-held('ArrowDown');
  if(travel){
   if(assist(dt))return;
   vx=(a.x-x)/dt;vz=(a.z-z)/dt
  }else{
   if(tilt)freeLook=true;
   if(!freeLook&&forward&&a.pitch>-.05)a.pitch+=(-.054-a.pitch)*(1-exp(-5*dt));
   a.yaw+=turn*1.85*dt;a.pitch=THREE.MathUtils.clamp(a.pitch+tilt*1.11*dt,-1.24,1.05);
   const fast=held('ShiftLeft')||held('ShiftRight'),speed=area==='harbor'?(fast?5.6:3.06):(fast?3.41:2.12);
   const v=speed/max(1,hypot(right,forward)),sn=sin(a.yaw),cs=cos(a.yaw),weight=1-exp(-dt*18);
   vx+=((right*cs+forward*sn)*v-vx)*weight;vz+=((right*sn-forward*cs)*v-vz)*weight;
   // Resolve each axis independently and in short increments: corners slide, thin rails cannot be skipped.
   const count=Math.ceil(max(abs(vx),abs(vz))*dt/.082);
   for(let n=0;n<count;n++){
    if(field.can(a.x+vx*dt/count,a.z))a.x+=vx*dt/count;else vx=0;
    if(field.can(a.x,a.z+vz*dt/count))a.z+=vz*dt/count;else vz=0
   }
  }
  const distance=hypot(x-a.x,z-a.z),oldStep=Math.floor(stride/PI);stride+=distance*3.82;
  travelled+=distance;
  if(travelled>.062)$('walkHelp').hidden=true;
  if(distance>0&&(!marked||now-marked>550)){
   marked=now;window.dispatchEvent(new Event('orbit:step'))
  }
  if(Math.floor(stride/PI)!==oldStep)footfall(oldStep%2,area!=='harbor'||a.z< -7?'wood':'tile');
  if(hypot(vx,vz)<.016&&!forward&&!right)vx=vz=0;
  beside();orbi.move(min(1,hypot(vx,vz)/3.4),right||turn*.45);
  update();
  if(vx||vz||keys.size||travel)running=requestAnimationFrame(step)
 }
 function loop(){if(!running){last=performance.now()-2;running=requestAnimationFrame(step)}}
 function use(){
  if(!active||!canMove())return;
  if(nearby){cancel();enter(nearby)}
  else window.feedback?.(area==='harbor'?'门会自动打开。进屋靠近桌子，再按 E。':'走到窗边或会谈桌前，再按 E。')
 }
 function show(){
  marked=0;stop();cancel();active=true;panel.hidden=false;nearby='';near.hidden=true;update()
 }
 function leave(){along=false;active=false;panel.hidden=true;cancel();stop()}
 function guide(n,done=null){
  if(!active||!canMove()||!spots[n-1])return;
  trace(spots[n-1],done,true)
 }
 function trace(dest,done=null,fixedHeading=false){
  const path=field.plan(point.x,point.z,dest[0],dest[1]);
  if(!path.length){window.feedback?.('还没找到通行路线。请向过道挪一步。');return}
  cancel();stop();
  const remaining=new Float32Array(path.length);
  for(let j=path.length-2;j>=0;j--)remaining[j]=remaining[j+1]+hypot(path[j][0]-path[j+1][0],path[j][1]-path[j+1][1]);
  studio.route.set(path,point);travel={path,dest,remaining,fixedHeading,mark:-1,distance:-1};current=stood=0;arrival=done;
  route.hidden=goal.hidden=false;goal.style.display='';goal.setAttribute('transform','translate('+dest[0]+' '+dest[1]+')');
  update();loop()
 }
 // Only a secondary click sends a floor destination. Left drag and the object click
 // are independent; projected destinations behind walls or over water are rejected.
 const floor=new THREE.Plane(new V(0,1,0),-.014),toFloor=new V();
 $('stage').addEventListener('contextmenu',e=>{
  if(!active||!canMove()||e.ctrlKey)return;
  e.preventDefault();if(drag||e.button!==2)return;
  mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(mouse,studio.camera);
  if(!ray.ray.intersectPlane(floor,toFloor)||!field.can(toFloor.x,toFloor.z,false)||!field.clear(point.x,point.z,toFloor.x,toFloor.z)){
   window.feedback?.('右键点前方空地，绕过建筑可以点小地图。');return
  }
  trace([toFloor.x,toFloor.z,'前方',min(-.08,max(-.48,point.pitch))])
 });
 let mapDown=null;
 map.addEventListener('pointerdown',e=>{
  if(e.button===0&&active&&canMove())mapDown={id:e.pointerId,x:e.clientX,y:e.clientY}
 });
 map.addEventListener('pointerleave',()=>mapDown=null);
 map.addEventListener('pointercancel',()=>mapDown=null);
 map.addEventListener('pointerup',e=>{
  const start=mapDown;mapDown=null;
  if(!start||!active||!canMove()||e.pointerId!==start.id||hypot(e.clientX-start.x,e.clientY-start.y)>4)return;
  const p=map.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
  const g=p.matrixTransform(map.getScreenCTM().inverse()),x=g.x,z=g.y;
  if(abs(abs(x)-6.84)<3.22&&z<.97&&z> -5.6)return guide(x<0?1:3);
  if(abs(x)<2&&z< -7.5)return guide(4);
  if(!field.can(x,z,false)){window.feedback?.('这里走不到。点道路、家、律所或栈桥。');return}
  trace([x,z,'标记处',-.104])
 });
 route.onclick=()=>{cancel();stop();update()};
 document.addEventListener('keydown',e=>{
  if(!active||!canMove()||e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.target.matches('input,textarea,select,[contenteditable]'))return;
  if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
   e.preventDefault();if(travel){cancel();stop()}keys.add(e.code);loop()
  }
  if(e.repeat)return;
  if(e.code==='KeyE'){e.preventDefault();use()}
  if(e.code==='KeyF'&&!travel)gesture();
  if(e.code==='Space'){e.preventDefault();orbi.react(false,false)}
  if(/^Digit[1-4]$/.test(e.code))(document.body.classList.contains('exploring')?teleport:guide)(+e.code.slice(-1));
  if(e.code==='Escape'&&travel){cancel();stop();update()}
 });
 document.addEventListener('keyup',e=>keys.delete(e.code));
 function resume(){if(active&&travel&&canMove()&&!document.hidden)loop()}
 window.addEventListener('blur',stop);window.addEventListener('focus',resume);
 document.addEventListener('visibilitychange',()=>document.hidden?stop():resume());
 $('stage').addEventListener('pointerdown',e=>{
  if(!active||!canMove()||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,moved:false,key:hit(e.clientX,e.clientY)?nearby:''};
  e.target.setPointerCapture(e.pointerId)
 });
 $('stage').addEventListener('pointermove',e=>{
  if(!active||!drag||drag.id!==e.pointerId||!canMove())return;
  if(hypot(e.clientX-drag.x,e.clientY-drag.y)>4)drag.moved=true;
  if(!drag.moved)return;
  if(travel){cancel();vx=vz=0}
  freeLook=true;point.yaw+=(e.clientX-drag.px)*.0046;point.pitch=THREE.MathUtils.clamp(point.pitch-(e.clientY-drag.py)*.004,-1.24,1.05);
  drag.px=e.clientX;drag.py=e.clientY;update()
 });
 $('stage').addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const click=!drag.moved&&drag.key&&drag.key===nearby&&hit(e.clientX,e.clientY);drag=null;
  if(click)use()
 });
 $('stage').addEventListener('pointercancel',stop);
 near.onclick=use;
 for(const b of document.querySelectorAll('[data-zone]'))b.onclick=()=>{
  const n=+b.dataset.zone;
  if(document.body.classList.contains('exploring'))teleport(n);else guide(n)
 };
 function valid(q){
  return q&&[q.x,q.z,q.yaw,q.pitch].every(Number.isFinite)&&abs(q.pitch)<=1.242&&abs(q.yaw)<1e6&&field.can(q.x,q.z,false)
 }
 function teleport(n){
  if(!active||!spots[n-1])return;
  const [x,z,,pitch]=spots[n-1];
  cancel();stop();relocate({x,z,yaw:0,pitch});update()
 }
 function relocate(q){
  const {x,z,yaw,pitch}=valid(q)?q:{x:0,z:10.35,yaw:0,pitch:.105};
  Object.assign(point,{x,z,yaw,pitch});along=false;freeLook=!!q;
  marked=travelled=0;$('walkHelp').hidden=!!q
 }
 return {show,leave,stop,resume,place:teleport,guide,update,ahead,valid,relocate,rebind:()=>{field=makeFootpaths(studio.barriers,studio.doors)},
  get pose(){return point},get nearby(){return nearby},get area(){return area},get active(){return active},get guiding(){return !!travel}}
};
