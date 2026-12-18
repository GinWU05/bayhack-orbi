// 2D renderer for the original logo; all paths are parsed once, never swapped on an action.
window.createOrbiSkin=function(canvas,rig,art){
 const p=canvas.getContext('2d',{alpha:true});
 const {PI,cos,sin,min,max}=Math,clamp=n=>max(0,min(1,n));
 const width=288,height=336;
 canvas.width=width*2;canvas.height=height*2;
 p.scale(2,2);p.translate(24,96);p.lineJoin=p.lineCap='round';
 const nodes=xml=>new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+xml+'</svg>','image/svg+xml').documentElement.children;
 const val=(e,k)=>Number(e.getAttribute(k));
 const gradient=p.createRadialGradient(-15.6,-30.8,0,-15.6,-30.8,117);
 for(const stop of nodes(art.defs)[0].firstElementChild.children)gradient.addColorStop(val(stop,'offset'),stop.getAttribute('stop-color'));
 const crumbs=[];
 for(const seed of nodes(art.seeds)){
  const x=val(seed,'cx'),y=val(seed,'cy'),r=Number(seed.getAttribute('transform').split(' ')[0].slice(7))*PI/180;
  crumbs.push({spot:rig.mesh.attach(x,y),tip:rig.mesh.attach(x+cos(r)*4,y+sin(r)*4),rx:val(seed,'rx'),ry:val(seed,'ry'),c:seed.getAttribute('fill')})
 }
 const costumes=rig.layers.secondary.keys.map(k=>[...nodes(art[k])].map(e=>{
  const path=new Path2D(e.getAttribute('d')||'');
  if(e.tagName==='rect')path.roundRect(val(e,'x'),val(e,'y'),val(e,'width'),val(e,'height'),val(e,'rx'));
  return {path,fill:e.getAttribute('fill'),stroke:e.getAttribute('stroke'),w:val(e,'stroke-width')}
 }));
 const body=nodes(art.body),foot=nodes(art.feet)[0],hand=nodes(art.right)[0],eye=nodes(art.eyes)[0];
 const baseColor=body[0].getAttribute('fill'),edgeColor=body[1].getAttribute('stroke'),sole=foot.getAttribute('fill');
 const handInk=hand.getAttribute('stroke'),eyeInk=eye.getAttribute('fill');
 const eyelid='#63452F';
 function ellipse(x,y,rx,ry,ink,alpha=1,r=0){
  p.beginPath();p.ellipse(x,y,rx,ry,r,0,PI*2);p.fillStyle=ink;p.globalAlpha=clamp(alpha);p.fill();p.globalAlpha=1
 }
 function curve(x,y,cx,cy,x2,y2,w,ink,a=1){
  p.beginPath();p.moveTo(x,y);p.quadraticCurveTo(cx,cy,x2,y2);p.strokeStyle=ink;p.lineWidth=w;
  p.globalAlpha=clamp(a);p.stroke();p.globalAlpha=1
 }
 function rim(m,off){
  const v=m.xy,start=(m.n*2+1)*2,end=v.length;
  p.beginPath();p.moveTo((v[start]+v[end-2])*.5,(v[start+1]+v[end-1])*.5+off);
  for(let i=start;i<end;i+=2){
   const j=i===end-2?start:i+2;
   p.quadraticCurveTo(v[i],v[i+1]+off,(v[i]+v[j])*.5,(v[i+1]+v[j+1])*.5+off)
  }
  p.closePath()
 }
 function part(geometry,index){
  const g=geometry[index];
  if(g.fill&&g.fill!=='none'){p.fillStyle=g.fill;p.fill(g.path)}
  if(g.stroke){p.lineWidth=g.w;p.strokeStyle=g.stroke;p.stroke(g.path)}
 }
 function bone(b){p.transform(b.a,b.b,b.c,b.d,b.e,b.f)}
 function around(x,y,r){p.translate(x,y);p.rotate(r);p.translate(-x,-y)}
 // One shared coat silhouette. The fill is combined in the bind pose, not stacked as transparent clones.
 const inks=costumes.map(c=>[1,3,5].map(j=>parseInt(c[0].fill.slice(j,j+2),16)));
 let previous=-1,coatInk='';
 function suit(r,cx,cy,roll){
  const S=r.layers.secondary,w=S.styles;
  let total=0,R=0,G=0,B=0;
  for(let i=0;i<4;i++){
   const v=clamp(w[i].x);total+=v;R+=inks[i][0]*v;G+=inks[i][1]*v;B+=inks[i][2]*v
  }
  if(total<.001)return;
  const rgb=(Math.round(R/total)<<16)+(Math.round(G/total)<<8)+Math.round(B/total);
  if(rgb!==previous){coatInk='#'+rgb.toString(16).padStart(6,'0');previous=rgb}
  const coat=costumes[0],a=clamp(total);
  p.save();p.globalAlpha=a;bone(r.hip);p.translate(0,(1-a)*18);
  p.fillStyle=p.strokeStyle=coatInk;p.lineWidth=1;p.fill(coat[0].path);p.stroke(coat[0].path);
  part(coat,1);around(120,178,S.tie.x);part(coat,2);p.restore();
  for(let i=0;i<3;i++){
   const alpha=clamp(i===2?w[2].x+w[3].x:w[i].x);
   if(alpha<.001)continue;
   const geom=costumes[i],q=1-alpha;
   p.save();p.globalAlpha=alpha;
   if(i===1){
    bone(r.head);p.translate(0,-q*27-3*S.hat.x);around(120,42,S.hat.x+.18*q)
   }else if(i===0){
    const hand=r.right;
    p.translate((hand.wx-220)*.62+q*21,(hand.wy-128)*.76-r.height*.24+q*5);
    around(200,146,S.paper.x+.21*q)
   }else{
    p.translate(cx,cy+q*16);p.rotate(roll+S.hat.x*.1);p.translate(-120,-113)
   }
   for(let j=3;j<geom.length;j++)part(geom,j);p.restore()
  }
 }
 function face(r,cx,cy,roll,nap){
  const F=r.layers.expression,G=r.layers.gaze,t=r.time;
  const smile=clamp(F.smile.x),think=clamp(F.wonder.x),talk=clamp(F.talk.x),listen=clamp(F.listen.x);
  const blink=clamp(max(F.blink.x,smile,think,nap));
  const open=1-blink;
  p.save();p.translate(cx,cy);p.rotate(roll);
  for(let i=-1;i<=1;i+=2){
   const x=i*26+G.x.x*4.2,y=-3+G.y.x*3.4;
   ellipse(i*44,17-smile*2,11+.4*smile,5,'#DF987D',.8+smile*.2);
   ellipse(x,y,7,11*open+.3,eyeInk,min(1,open*2.3));
   ellipse(x+2,y-4*open,2.5,2.5*open,'#fff',open);
   curve(x-8,y+1,x,y+1+7*nap-10*max(smile,think),x+8,y+1,3.9,eyelid,blink)
  }
  const mouth=clamp(F.jaw.x),w=10-5*think-mouth,mid=18+think*2;
  const upper=11-11*think-27*mouth;
  p.beginPath();p.moveTo(-w,mid);p.quadraticCurveTo(0,mid+upper,w,mid);
  p.quadraticCurveTo(0,mid+11-4*think+12*mouth,-w,mid);p.fillStyle='#68412B';p.fill();
  curve(-w,mid,0,mid+upper,w,mid,3,eyelid);
  if(talk+listen>.01){
   const q=t*6.5,dx=cos(q)*1.8;
   curve(80+dx,-52,96+dx,-43,80+dx,-34,3,'#C99048',talk*(.66+.34*sin(q)));
   curve(88+dx,-61,111+dx,-43,88+dx,-25,3,'#C99048',talk*(.6+.4*sin(q-1.1)));
   curve(87,-40,105,-25,87,-10,3,'#C99048',listen);
   curve(94,-49,120,-25,94,-1,3,'#C99048',listen*.8)
  }
  if(think>.01){
   const y=-79+(1-think)*16+2*sin(t*4);
   ellipse(85,y,18,18,'#AC8BA9',think*.46);
   p.font='bold 23px sans-serif';p.fillStyle='#765983';p.globalAlpha=think;p.fillText('?',78,y+8)
  }
  if(nap>.02){
   p.globalAlpha=nap;p.fillStyle='#a28c73';p.font='bold 22px sans-serif';p.fillText('Z',66,-87+4*sin(t*3));
   p.font='bold 15px sans-serif';p.fillText('z',91,-111+5*sin(t*3-.8))
  }
  p.restore()
 }
 return function draw(){
  const r=rig,L=r.layers,m=r.mesh,B=L.body,nap=clamp(B.nap.x),lift=clamp(r.height/68);
  p.clearRect(-24,-96,width,height);
  ellipse(120,212,76-lift*28,8-lift*2,'#562f17',.226-lift*.119);
  for(let i=0;i<2;i++){
   const a=L.arms[i],f=r.feet[i];
   curve(a.x,a.y,a.cx,a.cy,a.wx,a.wy,11,handInk);
   ellipse(f.x,f.y,17,11,sole,1,f.angle)
  }
  rim(m,7);p.fillStyle=baseColor;p.fill();
  rim(m,0);p.save();p.translate(m.xy[0],m.xy[1]);p.scale(r.hip.a,r.hip.d);
  p.fillStyle=gradient;p.fill();p.restore();p.strokeStyle=edgeColor;p.lineWidth=2;p.stroke();
  for(let i=0;i<crumbs.length;i++){
   const c=crumbs[i],x=m.at(c.spot),y=m.at(c.spot,1);
   ellipse(x,y,c.rx,c.ry,c.c,1,Math.atan2(m.at(c.tip,1)-y,m.at(c.tip)-x))
  }
  const cx=m.at(r.face),cy=m.at(r.face,1),roll=Math.atan2(r.head.b,r.head.a);
  face(r,cx,cy,roll,nap);
  suit(r,cx,cy,roll);
  // At the top of a greeting the wrist arcs in front of the silhouette, not through it.
  for(let i=0;i<2;i++){
   const a=L.arms[i],v=clamp((a.raise.x-.26)/.59);
   if(v)curve(a.x,a.y,a.cx,a.cy,a.wx,a.wy,11,handInk,v*v*(3-2*v))
  }
 }
};
