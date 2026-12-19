// Seat-local vector layers use real depth testing: the desk, lamp and paperwork occlude the visitor.
window.bindVisitor=function({T,room,group,tex,mesh,plane,link,ball,cyl}){
 const source=document.querySelector('#guest svg > g');
 const head=source.querySelector('.nod'),eyes=source.querySelector('.eyes'),smile=head.lastElementChild;
 const layers=group('Client_01',room,-.05,1.215,-.933),nod=group('Neck',layers,0,-.146,0),u=.625/380;
 const number=(o,k)=>+o.getAttribute(k);
 const shades={hair:[[0,'#b96537'],[.52,'#844629'],[1,'#552f28']],
               skin:[[0,'#ffddb2'],[.77,'#ffc997'],[1,'#eb9266']],
               knit:[[0,'#b7dcda'],[.28,'#78a7bb'],[.9,'#58809a']]};
 function print(node,p){
  let a;
  if(node.tagName==='path')a=new Path2D(node.getAttribute('d'));
  else if(node.tagName==='ellipse'||node.tagName==='circle'){
   a=new Path2D();
   const r=number(node,'r');
   a.ellipse(number(node,'cx'),number(node,'cy'),r||number(node,'rx'),r||number(node,'ry'),0,0,Math.PI*2)
  }else return;
  const f=node.getAttribute('fill'),line=node.getAttribute('stroke');
  p.globalAlpha=number(node,'opacity')||1;
  if(f&&f!=='none'){
   let color=f;
   if(f.startsWith('url(')){
    const k=f.slice(5,-1);
    color=k==='hair'?p.createLinearGradient(55,30,230,257):
      k==='skin'?p.createRadialGradient(175,190,1,175,190,139):p.createLinearGradient(60,280,330,480);
    for(const [d,c] of shades[k])color.addColorStop(d,c)
   }
   p.fillStyle=color;p.fill(a)
  }
  if(line){p.strokeStyle=line;p.lineWidth=number(node,'stroke-width');p.stroke(a)}
 }
 function layer(parent,src,x,y,w,h,z,order){
  const map=tex(w*2,h*2,p=>{
   p.scale(2,2);p.translate(-x,-y);p.lineJoin=p.lineCap='round';
   if(src===smile)print(src,p);
   else for(const part of src.children)if(part!==eyes&&part!==smile&&part!==head)print(part,p)
  });
  const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide});
  const o=mesh(parent,plane,m,(x+w*.5-190)*u,(187-y-h*.5)*u-parent.position.y*(parent===nod),z,w*u,h*u,1);
  o.castShadow=o.receiveShadow=false;o.renderOrder=order;
  return o
 }
 // Keep a seated silhouette at oblique angles. Legs stay with the chair, not the gaze.
 const lap=group('Client_seated',room,-.05,0,-.988,.05);
 ball(lap,0,.601,.052,.22,.077,.18,'#374f5a');
 for(let i=-1;i<=1;i+=2){
  const x=i*.082;
  link(lap,[x,.601,.071],[x,.567,.286],.083,'#344857');
  ball(lap,x,.554,.284,.084,.095,.081,'#344857');
  link(lap,[x,.55,.284],[x,.109,.305],.061,'#344857');
  ball(lap,x,.084,.34,.073,.057,.136,'#472e26')
 }
 batchStatic(T,lap);lap.traverse(o=>{o.castShadow=false});
 const coat=layer(layers,source,34,243,314,336,0,5);
 const hair=layer(nod,head,18,6,350,297,.004,6);
 const gaze=layer(nod,eyes,113,160,155,54,.006,7);
 const lips=layer(nod,smile,167,210,46,28,.007,8);
 const h0=gaze.scale.y,m0=lips.scale.y;
 const all=[coat,hair,gaze,lips];
 let last=0,t=0,reply=0,bow=0,bend=0,alpha=1;
 function update(now,camera,mode,still){
  const dt=last?Math.min(.054,(now-last)*.001):1/60;last=now;
  if(!still)t+=dt;
  // The briefing is a morning note from the mentor, not a line spoken by the client.
  // Only the afternoon conversation seats the original visitor.
  const appointment=document.body.dataset.appointment;
  const briefing=mode==='overview'||appointment==='later';
  const target=briefing||appointment==='closed'||mode==='evening'||mode==='review'?0:1;
  // A restored diary starts outside the office. Commit its visibility
  // before culling, so the first frame back never shows yesterday's visitor.
  alpha=still||!room.visible?target:alpha+(target-alpha)*(1-Math.exp(-dt*8));
  layers.visible=alpha>.008;lap.visible=layers.visible;
  for(let i=0;i<4;i++)all[i].material.opacity=alpha;
  if(!room.visible)return false;
  if(!layers.visible)return !still&&target===1;
  const angle=Math.atan2(camera.position.x-room.position.x+.05,camera.position.z-room.position.z+.933);
  layers.rotation.y=Math.max(-.955,Math.min(.955,angle*.662));
  nod.rotation.y=Math.max(-.469,Math.min(.469,angle*.276));
  const speak=still?0:Math.min(1,Math.max(0,(reply-t)*4));
  const goal=speak*(.48+.46*Math.sin(t*6))+(still?0:.077*Math.sin(2.35*t));
  const b=bow-goal,rate=bend+13*b,k=Math.exp(-13*dt);
  bow=goal+(b+dt*rate)*k;bend=(bend-13*dt*rate)*k;
  nod.rotation.z=bow*.072;nod.position.y=-.146-bow*.023;
  const phase=t%4.213;
  gaze.scale.y=h0*(still?1:1-.958*Math.max(0,1-Math.abs(phase-2.5)*9.81));
  lips.scale.y=m0*(1+speak*(.42+.38*Math.sin(t*17.7)));
  return !still&&(mode==='work'||mode==='client'||mode==='overview'||mode==='review'||speak>.02||alpha<.99)
 }
 return {update,nod(){reply=t+1.55}}
};
