// Small continuous gestures tied to the four places. No extra render loop or video sprites.
window.createBayGestures = function(J) {
 const {T,group,mesh,cyl,box,ball,link,harbor,home,lamp,shade,lighttube,bulb,brass,halo,pool} = J;
 const {PI,sin,cos,exp,min,max,hypot,abs}=Math;
 const root=group('Hands_of_the_bay',harbor.root);
 const clamp=x=>min(1,max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 // Each spring remembers velocity across fast re-triggers.
 class Spring{
  constructor(x=0){this.x=this.target=x;this.v=0}
  step(dt,w,d,still){
   if(still){this.x=this.target;this.v=0;return this.x}
   const wd=w*Math.sqrt(1-d*d),a=this.x-this.target,b=(this.v+w*d*a)/wd;
   const k=exp(-w*d*dt),u=sin(wd*dt),v=cos(wd*dt);
   this.x=this.target+k*(a*v+b*u);
   this.v=k*((wd*b-w*d*a)*v-(wd*a+w*d*b)*u);
   if(abs(this.v)<.0001&&abs(this.x-this.target)<.0001){this.x=this.target;this.v=0}
   return this.x
  }
 }
 const curtains=home.getObjectByName('South_Window').children.filter(o=>o.name==='Drapes');
 const left=new Spring(),right=new Spring(),draw=new Spring(),swing=new Spring(),lampLight=new Spring(1);
 // The cord and pull are added after the static meshes have been combined.
 const pull=group('Lamp_pull',lamp,.118,.456,.121);
 link(pull,[0,0,0],[0,-.136,0],.0012,brass);
 for(let i=1;i<19;i++)cyl(pull,0,-i*.0073,0,.0023,.0027,.004,brass,7);
 ball(pull,0,-.139,0,.009,.013,.009,brass);
 batchStatic(T,pull);
 const hot=new T.Color('#fff7c0'),cold=new T.Color('#898475');
 const amber=new T.Color('#10451b'),dark=new T.Color('#001009');
 let lit=true,open=false,elapsed=0;
 // Brass bell at the end of the pier. Its clapper has a second, offset pendulum.
 const bellPost=group('Last_pier_post',root,-1.946,0,-13.981);
 cyl(bellPost,0,1.33,0,.05,.079,1.121,'#20524d',12);
 cyl(bellPost,0,1.902,0,.084,.084,.055,brass,12);
 box(bellPost,.187,1.854,0,.489,.061,.073,'#23504a');
 link(bellPost,[0,1.568,0],[.28,1.851,0],.023,brass);
 batchStatic(T,bellPost);
 const bowl=group('Pier_bell',bellPost,.348,1.824,0),pendulum=group('Clapper',bowl);
 cyl(bowl,0,-.132,0,.061,.126,.203,brass,20);
 cyl(bowl,0,-.233,0,.146,.15,.031,brass,20);
 ball(bowl,0,-.037,0,.069,.053,.069,brass);
 link(pendulum,[0,-.188,0],[0,-.456,0],.01,'#9e4932');
 ball(pendulum,0,-.255,0,.038,.036,.038,'#482616');
 for(let i=0;i<3;i++)cyl(pendulum,0,-.444+i*.021,0,.035,.034,.019,i===1?'#ffcb62':'#c9422b',10);
 batchStatic(T,bowl.children.find(o=>o.name==='Clapper'));
 const bell=new Spring(),clapper=new Spring();
 const puff=group('Ferry_reply',harbor.ferry,-.968,1.385,0);
 const vapor=new T.MeshBasicMaterial({color:'#fff7d7',transparent:true,opacity:.78,depthWrite:false});
 for(let i=0;i<5;i++)ball(puff,0,0,0,.1,.1,.1,vapor);
 let ring=-20;
 // Three local visitors with hinged wings. Launch, climb, circle offshore and return to the same spot.
 const flock=group('Gulls_on_pavers',root);
 const birds=[];
 const wingGeometry=new T.BufferGeometry();
 wingGeometry.setAttribute('position',new T.Float32BufferAttribute([
  0,0,.082,0,0,-.09,.174,.014,-.091,.254,.011,.027,.18,.014,.103,.368,-.017,.117
 ],3));wingGeometry.setIndex([0,1,2,0,2,4,2,3,4,4,3,5]);
 wingGeometry.computeVertexNormals();
 const wingColor=new T.MeshStandardMaterial({color:'#abc6cc',side:T.DoubleSide,roughness:.9});
 const shell='#fff5da',foot='#e88e3c';
 const shadowMat=new T.MeshBasicMaterial({color:'#764629',depthWrite:false,transparent:true,opacity:.23});
 for(let i=0;i<3;i++){
  const body=group('Seagull_'+i,flock),torso=group('plumage',body);
  const sx=[-.69,.11,.99][i],sz=[4.42,3.891,4.77][i],heading=[1.09,-.74,2.07][i];
  ball(torso,0,0,0,.097,.087,.175,shell);
  ball(torso,0,.083,-.112,.08,.084,.084,shell);
  cyl(torso,0,.069,-.214,.005,.031,.099,foot,7).rotation.x=-PI/2;
  box(torso,0,.02,.161,.103,.022,.184,'#678997').rotation.x=-.18;
  const wings=[];
  for(let side=-1;side<=1;side+=2){
   ball(torso,side*.067,.098,-.146,.012,.013,.012,'#173b42');
   link(torso,[side*.039,-.061,0],[side*.039,-.134,0],.008,foot);
   ball(torso,side*.039,-.129,-.012,.021,.01,.03,foot);
   const wing=mesh(body,wingGeometry,wingColor,.064*side,.032,0,side,1,1);
   wing.name='Wing';wings.push(wing)
  }
  batchStatic(T,torso);
  const shadow=mesh(flock,new T.CircleGeometry(1,18),shadowMat,sx,.012,sz,.21,.117,1);
  shadow.rotation.x=-PI/2;
  birds.push({body,wings,shadow,sx,sz,heading,phase:-1})
 }
 root.traverse(o=>{o.castShadow=false});pull.traverse(o=>{o.castShadow=false});
 const kinds={study:'拉开窗帘',lobby:'关台灯',street:'招呼海鸥',pier:'摇响船铃'};
 function label(place){
  if(place==='lobby')return lit?'关台灯':'开台灯';
  if(place==='study')return open?'合上窗帘':'拉开窗帘';
  return kinds[place]
 }
 function trigger(place){
  if(place==='lobby'){
   lit=!lit;lampLight.target=+lit;draw.v=min(5.8,draw.v+4.6);swing.v=min(6,swing.v+5);
   chime(lit?708:489)
  }else if(place==='study'){
   open=!open;left.target=+open;chime(open?737:555)
  }else if(place==='pier'){
   bell.v=max(-8,bell.v-7.8);clapper.v=min(10,clapper.v+8.9);ring=elapsed;
   window.bayTone?.(true)
  }else{
   for(let i=0;i<3;i++){
    const b=birds[i];if(b.phase<0)b.phase=0
   }
   window.bayTone?.(false)
  }
  window.orbi?.react(false,true);studio.wake()
 }
 let last=0,flights=0;
 const progress=(b,i,dt,t,x,z,still)=>{
  const {sx,sz,heading,body,wings,shadow}=b;
  const close=hypot(x-sx,z-sz)<3.06,free=document.body.dataset.phase==='roam';
  if(!still&&free&&close&&b.phase<0){b.phase=0;flights++}
  if(b.phase>=0&&!still)b.phase+=dt;
  const q=max(0,b.phase-.065*i);
  const u=clamp((q-.19)/9.86),a=sin(PI*u),s=a*a;
  const turning=ease((u-.424)/.151),boost=ease(q/.22),glide=boost*ease((1-u)/.105);
  const head=heading*(1-glide)+glide*(turning*PI+sin(u*PI*5+i)*.23);
  const height=2.49*a+.61*s+.12*a*sin(9.6*u+i);
  const h=height-.059*clamp(sin(q*PI/.23))*clamp(1-q/.24);
  const away=2.05*sin(PI*2*u)*s*s;
  const bx=sx*(1-.53*s)+away+a*.269*sin(u*PI*6.28+i),bz=sz-(sz+17.42)*s;
  body.position.set(bx,.152+h,bz);
  body.rotation.set(-.11*glide*cos(2*PI*u)+.115*cos(4*t+2.7*i)*(1-glide),head,.29*sin(2*PI*u)*glide,'YXZ');
  for(let j=0;j<2;j++){
   const side=2*j-1,wing=wings[j];
   const beat=.145+.915*cos(t*15.6+i)*(.47+.53*cos(PI*2*u)**2);
   wing.rotation.set(0,-side*(1-glide)*1.21,side*(glide*beat-.374*(1-glide)),'YZX');
   wing.scale.x=side*(.44+.56*glide)
  }
  shadow.position.set(bx,.012,bz);shadow.scale.set(.21*clamp(1-height),.124*clamp(1-height),1);
  if(u>=1||still)b.phase=-1
 };
 let changed=false;
 function update(now,camera,still){
  const dt=last?min(.064,max(0,now-last)*.001):1/60;last=now;
  if(!still)elapsed+=dt;
  const t=elapsed;
  right.target=left.target;
  const l=left.step(dt,8.4,.71,still),r=right.step(dt,7.6,.69,still);
  for(let i=0;i<curtains.length;i++){
   const o=curtains[i],v=i?r:l,s=i?1:-1;
   o.rotation.z=s*.185*v;o.position.x=s*(.015+.361*v);
   o.position.y=-.181*v;o.position.z=-.516+.005*v*sin(2.3*t)
  }
  harbor.bulb.intensity=1.98+.49*l;
  const light=clamp(lampLight.step(dt,19,.79,still));
  bulb.intensity=.096*light;halo.material.opacity=.94*light;pool.material.opacity=.136*light;lighttube.material.color.lerpColors(cold,hot,light);
  shade.material.emissive.lerpColors(dark,amber,light);
  pull.scale.y=1+draw.step(dt,14,.38,still);
  pull.rotation.z=swing.step(dt,12,.221,still);
  bowl.rotation.z=bell.step(dt,10,.17,still);
  pendulum.rotation.z=clapper.step(dt,13,.16,still);
  const age=elapsed-ring;puff.visible=!still&&age>.38&&age<4.2;
  if(puff.visible)for(let i=0;i<5;i++){
   const m=puff.children[i],v=clamp((age-.38-i*.282)/2.65);
   m.visible=v>0&&v<1;
   m.scale.setScalar(.271*sin(PI*v));m.position.set(-2.37*v,v*(2.33+i*.091),.083*sin(v*6))
  }
  const {x,z}=camera.position;
  for(let i=0;i<birds.length;i++)progress(birds[i],i,dt,t,x,z,still);
  changed=!still&&(abs(swing.v)+abs(draw.v)+abs(bell.v)+abs(left.v)+abs(right.v)+abs(lampLight.v)>.001);
  return changed
 }
 return {trigger,label,update,birds,pull,bowl,curtains,get lit(){return lit},get open(){return open},get flights(){return flights}}
};
