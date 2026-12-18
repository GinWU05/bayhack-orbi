// Orbi · 240-unit bind pose. The simulation has no DOM, timers or rendering dependencies.
(()=>{
 'use strict';
 const {sin,cos,PI,min,max,abs,sqrt,atan2}=Math;
 const clamp=(n,a=0,b=1)=>max(a,min(n,b)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
 class Spring{
  constructor(x=0){this.x=this.goal=x;this.v=0}
  run(dt,f=15,d=.83,target=this.goal){
   this.goal=target;
   this.v+=dt*(f*f*(target-this.x)-2*d*f*this.v);
   return this.x+=dt*this.v
  }
 }
 // A child local pose is relative to its parent, but the inverse bind maps the original logo directly.
 class Bone{
  constructor(parent,x,y){this.parent=parent;this.x=x;this.y=y;this.a=this.d=1;this.b=this.c=this.e=this.f=0}
  pose(dx=0,dy=0,r=0,sx=1,sy=1){
   const x=this.x,y=this.y,a=cos(r)*sx,b=sin(r)*sx,c=-sin(r)*sy,d=cos(r)*sy;
   const e=x+dx-a*x-c*y,f=y+dy-b*x-d*y,p=this.parent;
   if(p){
    this.a=p.a*a+p.c*b;this.b=p.b*a+p.d*b;this.c=p.a*c+p.c*d;this.d=p.b*c+p.d*d;
    this.e=p.a*e+p.c*f+p.e;this.f=p.b*e+p.d*f+p.f
   }else{this.a=a;this.b=b;this.c=c;this.d=d;this.e=e;this.f=f}
  }
  X(x,y){return this.a*x+this.c*y+this.e}
  Y(x,y){return this.b*x+this.d*y+this.f}
 }
 // A triangulated bread slice. Contour, crumb anchors and face are driven by the same deforming mesh.
 class Skin{
  constructor(bones){
   this.bones=bones;this.n=64;
   const count=this.n*3+1;
   this.rest=new Float32Array(count*2);this.xy=new Float32Array(count*2);
   this.weights=new Float32Array(count*3);this.indices=new Uint16Array(this.n*15);
   let p=0;
   for(let i=0;i<count;i++){
    const ring=i===0?0:Math.ceil(i/this.n),angle=2*PI*(i-1)/this.n;
    const x=120+78*cos(angle)*ring/3,y=113+77*sin(angle)*ring/3;
    this.rest[i*2]=x;this.rest[i*2+1]=y;
    const lo=smooth((y-119)/68),hi=smooth((133-y)/73);
    this.weights[i*3]=lo;this.weights[i*3+1]=1-lo-hi;this.weights[i*3+2]=hi;
    if(!i)continue;
    const j=i%this.n===0?i-this.n+1:i+1;
    if(ring===1){this.indices[p++]=0;this.indices[p++]=i;this.indices[p++]=j}
    else{
     this.indices[p++]=i-this.n;this.indices[p++]=i;this.indices[p++]=j;
     this.indices[p++]=i-this.n;this.indices[p++]=j;this.indices[p++]=j-this.n
    }
   }
  }
  update(){
   const v=this.rest,w=this.weights,a=this.bones[0],b=this.bones[1],c=this.bones[2],o=this.xy;
   for(let i=0,j=0;i<v.length;i+=2,j+=3){
    const x=v[i],y=v[i+1];
    o[i]=a.X(x,y)*w[j]+b.X(x,y)*w[j+1]+c.X(x,y)*w[j+2];
    o[i+1]=a.Y(x,y)*w[j]+b.Y(x,y)*w[j+1]+c.Y(x,y)*w[j+2]
   }
  }
  // Pre-compute barycentric coordinates once; drawing a sesame seed doesn't search for triangles.
  attach(x,y){
   const P=this.rest,I=this.indices;
   for(let t=0;t<I.length;t+=3){
    const a=I[t]*2,b=I[t+1]*2,c=I[t+2]*2;
    const ax=P[a]-P[c],ay=P[a+1]-P[c+1],bx=P[b]-P[c],by=P[b+1]-P[c+1],s=ax*by-ay*bx;
    const u=((x-P[c])*by-(y-P[c+1])*bx)/s,v=((y-P[c+1])*ax-(x-P[c])*ay)/s;
    if(u>=-.00001&&v>=-.00001&&u+v<1.00001)return {a,b,c,u,v,w:1-u-v}
   }
   throw new Error('outside Orbi bind mesh: '+x+','+y)
  }
  at(a,j=0){const p=this.xy;return a.u*p[a.a+j]+a.v*p[a.b+j]+a.w*p[a.c+j]}
 }
 class Arm{
  constructor(chest,s){
   this.side=s;
   this.upper=new Bone(chest,120+72*s,124);this.forearm=new Bone(this.upper,120+72*s+24,124);
   this.raise=new Spring();this.swing=new Spring();this.bend=new Spring();
   this.x=this.y=this.cx=this.cy=this.wx=this.wy=0
  }
  solve(){
   const s=this.side,u=this.upper,f=this.forearm;
   // Two rigid links bend outwards. The elbow controls a quadratic outline instead of a hinge seam.
   const a=s<0?31:28,b=s<0?-4:4;
   const r=this.raise.x+this.swing.x,reach=smooth(this.raise.x/1.4);
   const dx=s*(cos(r)*a+sin(r)*b+reach*4.7),dy=-sin(r)*a+cos(r)*b-reach*6.2;
   const L=24,R=s<0?23:20,d2=dx*dx+dy*dy;
   const co=clamp((d2-L*L-R*R)/(2*L*R),-.9999,.9999);
   const elbow=atan2(-s*sqrt(1-co*co),co);
   const shoulder=atan2(dy,dx)-atan2(R*sin(elbow),L+R*co);
   u.pose(s*reach*3.2,-reach*5,shoulder);f.pose(0,0,elbow);
   this.x=u.X(u.x,u.y);this.y=u.Y(u.x,u.y);
   this.cx=f.X(f.x,f.y)+(s<0?-4.51:6.28)*(1-reach)+this.bend.x*s;
   this.cy=f.Y(f.x,f.y)+(s<0?4.7:1.04);
   this.wx=f.X(f.x+R,f.y);this.wy=f.Y(f.x+R,f.y)
  }
 }
 class Foot{
  constructor(s){this.side=s;this.x=120+s*33;this.y=201;this.angle=0;this.planted=true}
  pose(gait,side,direction,air,height,lift){
   const u=this.side===side?gait:0,k=sin(PI*u)**2;
   this.planted=k<1e-8&&height===0;
   air=clamp(air)*smooth(height/11);
   this.x=120+this.side*33+k*(this.side*2.4+direction*6)*cos(PI*u)+this.side*air*2;
   this.y=201-k*lift-height-air*(this.side===1?7:4);
   this.angle=-this.side*(.24*k+.19*air)
  }
 }
 class CharacterAnimationController{
  constructor(){
   this.time=0;this.reduced=false;this.locomotion='idle';this.motion='grounded';this.mood='';this.costume='idle';
   this.root=new Bone(null,120,212);this.hip=new Bone(this.root,120,113);this.chest=new Bone(this.hip,120,138);this.head=new Bone(this.chest,120,110);
   this.mesh=new Skin([this.hip,this.chest,this.head]);
   this.left=new Arm(this.chest,-1);this.right=new Arm(this.chest,1);
   this.feet=[new Foot(-1),new Foot(1)];
   this.layers={
    body:{breath:0,lean:new Spring(),head:new Spring(),press:new Spring(),nap:new Spring(),lift:new Spring()},
    travel:{drive:new Spring(),turn:new Spring(),balance:new Spring(),air:new Spring(),feet:this.feet},
    arms:[this.left,this.right],
    expression:{talk:new Spring(),wonder:new Spring(),listen:new Spring(),smile:new Spring(),blink:new Spring(),jaw:new Spring()},
    gaze:{x:new Spring(),y:new Spring()},
    secondary:{hat:new Spring(),tie:new Spring(),paper:new Spring(),styles:[],keys:['jobseeker','lawyer','legal','compliance']}
   };
   for(const k of this.layers.secondary.keys)this.layers.secondary.styles.push(new Spring());
   this.face=this.mesh.attach(120,113);
   this.height=this.velocity=this.startJump=this.waveEnd=this.poseEnd=this.smileEnd=0;
   this.glidingX=this.glidingY=this.lookX=this.lookY=this.rate=this.turn=0;this.jumpPending=false;this.jumpForce=1;
   this.gait=0;this.side=1;this.steps=0;this.quiet=false;this.switches=0;this.peak=0;
   this.blinkAt=2.65;this.blinks=0;this.tail=0;this.airArc=0;this.arcSign=-1;
   this.update(0)
  }
  // Commands only change intent. No live bone, velocity or clock is reset here.
  command(kind,value=true,ms=0){
   const t=this.time;
   switch(kind){
    case 'walk':this.rate=clamp(value);this.turn=clamp(ms,-1,1);return;
    case 'glide':this.glidingX=clamp(value,-1,1);this.glidingY=clamp(ms,-1,1);return;
    case 'look':this.lookX=clamp(value,-1,1);this.lookY=clamp(ms,-1,1);return;
    case 'quiet':this.quiet=!!value;if(value){this.mood='';this.jumpPending=false}break;
    case 'wear':this.costume=value||'idle';break;
    case 'expression':this.mood=value||'';this.poseEnd=ms?t+ms*.001:Infinity;break;
    case 'wave':this.waveEnd=max(this.waveEnd,t+(ms||1230)*.001);this.smileEnd=t+.34;break;
    case 'jump':this.jumpPending=true;this.jumpForce=value===2?1.1:.97;this.smileEnd=t+.65;break;
    default:return
   }
   this.switches++
  }
  update(dt){
   // Semi-implicit springs substep at <= 1/120 s, continuous commands at display rate.
   let remaining=min(.08334,max(0,dt));
   while(remaining>1e-8){const h=min(remaining,1/120);this.step(h);remaining-=h}
   this.pose()
  }
  step(dt){
   this.time+=dt;
   const t=this.time,L=this.layers,B=L.body,M=L.travel,F=L.expression,G=L.gaze,S=L.secondary;
   const reduced=this.reduced,strength=reduced?.12:1;
   if(t>=this.poseEnd)this.mood='';
   const grounded=this.motion==='grounded',ready=grounded&&!this.quiet&&!this.jumpPending;
   const moving=ready&&this.rate>.047,drive=M.drive.run(dt,13,.93,moving?this.rate:0);
   const turn=M.turn.run(dt,11,.82,ready?this.turn:0);
   const progressing=moving||this.gait>0;
   this.locomotion=moving?'walk':progressing?'last-step':drive>.02?'balance':'idle';
   if(progressing&&grounded){
    this.gait+=dt*(2.15+1.73*drive);
    if(this.gait>=1){
     this.steps++;this.side*=-1;this.gait=moving?this.gait-1:0
    }
   }
   const swing=this.side*sin(this.gait*PI)**2;
   const balance=M.balance.run(dt,22,.83,-swing*5.3*strength);
   if(grounded&&!this.gait&&this.jumpPending&&!this.quiet){
    this.jumpPending=false;this.motion='anticipation';this.startJump=t
   }
   let pressure=0;
   if(this.motion==='anticipation'){
    pressure=.151*strength;
    if(t-this.startJump>.167){
     this.motion='air';this.velocity=403*this.jumpForce*(reduced?.24:1);
     this.arcSign=-this.arcSign
    }
   }
   if(this.motion==='air'){
    const gravity=1550;
    this.height+=this.velocity*dt-.5*gravity*dt*dt;this.velocity-=dt*gravity;
    pressure=-.106*clamp(this.velocity/337,-.22,1)*strength;
    this.peak=max(this.height,this.peak);
    if(this.height<=0){
     this.height=0;this.motion='landing';this.tail=t;
     // Convert the incoming vertical impulse to deformation rather than cancelling momentum.
     B.press.v+=-this.velocity*.014*strength;this.velocity=0
    }
   }
   if(this.motion==='landing'){
    const u=t-this.tail;pressure=.058*(1-smooth(u/.128))*strength;
    if(u>.249)this.motion='grounded'
   }
   const air=M.air.run(dt,27,.71,clamp(this.height/26)*strength);
   const press=B.press.run(dt,26,.6,pressure-.035*abs(this.glidingY)*strength);
   const nap=B.nap.run(dt,8.8,.9,this.quiet&&this.motion==='grounded'&&!progressing?1:0);
   const rest=1-nap;
   const smile=F.smile.run(dt,26,.92,(this.smileEnd>t?1:0)*rest);
   const talk=F.talk.run(dt,18,.92,(this.mood==='talk'?1:0)*rest);
   const think=F.wonder.run(dt,13,.83,(this.mood==='thinking'?1:0)*rest);
   const listen=F.listen.run(dt,14,.85,(this.mood==='listen'?1:0)*rest);
   F.jaw.run(dt,34,.77,talk*(.58+.34*sin(t*24.7)+.15*cos(t*38.6))*strength);
   if(t-this.blinkAt>.168){this.blinks++;this.blinkAt+=this.blinks%4===2?.307:3.05+.94*cos(1.9*this.blinks)}
   F.blink.run(dt,58,.87,t>=this.blinkAt&&t<this.blinkAt+.061?1:0);
   const gazeX=G.x.run(dt,19,.88,(think*.74+this.lookX*(1-think)+.09*sin(t*1.4))*rest);
   G.y.run(dt,18,.85,(this.lookY*(1-think)-.78*think)*rest);
   const wave=t<this.waveEnd?rest:0;
   B.breath=sin(t*2.19)*(.012+.008*nap)*strength;
   B.lift.run(dt,25,.8,abs(swing)*4*strength);
   const lean=B.lean.run(dt,11,.85,(.068*this.glidingX+.05*turn+balance*.005-.045*wave+.048*air*this.arcSign)*strength);
   B.head.run(dt,10.3,.67,(-.082*listen+.116*think+.023*gazeX+.017*talk*sin(t*5.7)-lean*.34)*strength);
   for(let i=0;i<2;i++){
    const a=L.arms[i],s=a.side;
    a.raise.run(dt,i?19:15,.67,((i?wave*(1.24+.54*sin(t*14.25)):.16*wave)+air*(.8-.18*s)+talk*.13-think*.23)*strength);
    a.swing.run(dt,13,.8,(.67*s*swing-.46*nap-.32*press+.27*this.glidingY-.21*this.glidingX*s)*strength);
    a.bend.run(dt,15,.76,(-1.7*a.raise.x+1.32*swing)*strength);
   }
   S.hat.run(dt,14,.51,-.33*B.head.x+press*.47-.037*this.glidingX-.015*B.lean.v-.024*B.press.v);
   S.tie.run(dt,17,.54,-lean*.87+.086*swing-.017*B.press.v);
   S.paper.run(dt,10,.62,-.3*this.right.raise.x+.075*sin(2*t)*strength);
   for(let i=0;i<S.keys.length;i++)S.styles[i].run(dt,14,1,this.costume===S.keys[i]?rest:0);
   this.airArc=this.arcSign*10*smooth(this.height/63)
  }
  pose(){
   const L=this.layers,B=L.body,M=L.travel,n=clamp(B.nap.x),s=B.press.x+B.breath;
   const shift=M.balance.x+this.airArc;
   this.root.pose(shift,-this.height);
   this.hip.pose(0,42*n+78*s-B.lift.x,B.lean.x,1+n*(89/78-1)+.71*s,1-n*(1-48/77)-s);
   this.chest.pose(0,0,-B.lean.x*.3,1+.17*s,1-.08*s);
   this.head.pose(0,0,B.head.x);
   this.left.solve();this.right.solve();this.mesh.update();
   for(let i=0;i<2;i++){
    this.feet[i].pose(this.gait,this.side,M.turn.x,M.air.x,this.height,this.reduced?1.1:13);
    this.feet[i].x+=this.airArc
   }
  }
 }
 globalThis.CharacterAnimationController=CharacterAnimationController;
})();
