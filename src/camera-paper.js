// Midnight insert. A second lens looks into the existing home study. Nothing in the
// daylight desk or optional call is replaced: restore visibility before returning.
window.createLateDesk=function(J,cfg){
 const {T,C,scene,home,futurePhone,badge,group,mesh,cyl,tex,PI}=J;
 const {cos,sin,max,min,abs}=Math,mix=T.MathUtils.lerp;
 const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
 const late=group('Midnight_insert',home),view=new T.PerspectiveCamera(43,1,.009,96);
 const handset=new T.Scene(),phone=group('Message_only',handset);
 const ink=c=>new T.MeshStandardMaterial({color:c,roughness:.63});
 const light=c=>new T.MeshBasicMaterial({color:c});
 const lens=new T.DirectionalLight(0xfff0cc,2.04);
 lens.position.set(-2,3,2);handset.add(lens,new T.HemisphereLight(0xcce4fd,0x566080,1.7));
 const random=C.seeded(7721);
 // Pencil, stacked draft and warm reading light. No pseudo legal provisions.
 const script=tex(1024,768,(p,w,h)=>{
  p.fillStyle='#fff3d4';p.fillRect(0,0,w,h);
  p.strokeStyle='#ce9d6a';p.lineWidth=2;p.strokeRect(52,50,w-104,h-100);
  p.fillStyle='#254537';p.font='bold 59px KaiTi,serif';p.fillText('毕业论文',92,144);
  p.font='24px Georgia';p.fillText('D R A F T    /    0 1',691,139);
  p.lineWidth=3;p.strokeStyle='#9f632b';p.beginPath();p.moveTo(93,172);p.lineTo(942,172);p.stroke();
  for(let j=0;j<9;j++){
   const y=221+j*50;
   p.fillStyle='#d3b887';p.fillRect(96,y+12,837,1);
   let x=j%4===0?154:97;
   for(;x<(j===6?482:j>6?0:j%4===3?692:879);){
    const w=20+random()*68;
    p.fillStyle=j%3?'#46554f':'#496661';p.fillRect(x,y-10,w,6);
    x+=w+6+random()*6
   }
  }
 });
 const stack=group('Thesis',late,-.003,.805,.04,-.082);
 for(let i=0;i<3;i++)C.board(stack,0,i*.003,0,.474,.002,.357,.005,.0006,
   i===2?new T.MeshBasicMaterial({map:script}):ink('#ffe3ba')).rotation.y=(i-2)*.038;
 const pencil=group('Nib',stack);
 const written=mesh(stack,new T.PlaneGeometry(.128,.0038),light('#43504b'),.014,.0075,.0611);
 written.rotation.x=-PI/2;
 const nibShade=tex(96,256,(p,w,h)=>{
  p.fillStyle='#311509bd';p.filter='blur(7px)';p.fillRect(28,15,42,h-34)
 });
 const under=mesh(stack,new T.PlaneGeometry(.062,.236),new T.MeshBasicMaterial({map:nibShade,transparent:true,depthWrite:false}),.1,.0078,.069);
 under.rotation.order='YXZ';under.rotation.x=-PI/2;under.rotation.y=.884;
 for(const [y,r,b,h,c] of [[.014,.007,.0006,.028,'#e6aa59'],[.134,.008,.008,.219,'#185448'],[.227,.009,.009,.014,'#e6aa59'],[.251,.008,.008,.022,'#e5b39b']])
  cyl(pencil,0,y,0,r,b,h,ink(c),12);
 const lamp=group('Study_light',late,.638,.742,.077);
 C.turn(lamp,0,0,0,[[0,0],[.121,0],[.123,.014],[.102,.031],[.03,.047],[.021,.068],[0,.071]],ink('#174e49'));
 C.tube(lamp,[[0,.044,0],[.027,.241,-.073],[-.009,.476,-.061],[-.155,.568,.019],[-.241,.487,.032]],.009,ink('#d5a264'),28,10);
 C.turn(lamp,-.241,.458,.032,[[.124,-.114],[.125,-.093],[.071,-.01],[.044,.02],[.019,.022],[0,.031]],ink('#167060'));
 cyl(lamp,-.241,.346,.032,.124,.125,.011,light('#fffad9'),32);
 const night=tex(1536,768,(p,w,h)=>{
  const g=p.createLinearGradient(0,0,0,h);
  for(const [u,c] of [[0,'#081c38'],[.5,'#154279'],[.82,'#626d92'],[1,'#e38058']])g.addColorStop(u,c);
  p.fillStyle=g;p.fillRect(0,0,w,h);
  for(let j=0;j<240;j++){
   p.fillStyle=j%2?'#f8efe9a0':'#bbecfd62';p.fillRect(random()*w,random()*h,1+random()*2,1.8)
  }
  const moon=p.createRadialGradient(523,454,27,523,454,192);
  moon.addColorStop(0,'#ffecac66');moon.addColorStop(1,'#d9edff00');p.fillStyle=moon;p.fillRect(0,0,w,h);
  p.beginPath();p.ellipse(523,454,33,25,0,0,2*PI);p.fillStyle='#fff6dd';p.fill();
  for(let j=0;j<64;j++){
   const x=j*26,rise=random()*95+random()*68+41;
   p.fillStyle=j%2?'#113955':'#223d5a';p.fillRect(x,h-rise,33,rise);
   for(let y=h-rise+13;y<h;y+=13)for(let i=0;i<2;i++){
    p.fillStyle=random()<.33?'#ffdf93':'#406084';p.fillRect(x+7+i*10,y,6,5)
   }
  }
 });
 mesh(late,new T.PlaneGeometry(2.42,1.52),new T.MeshBasicMaterial({map:night}),.012,1.548,-.797);
 const shade=tex(256,512,(p,w,h)=>{
  p.filter='blur(10px)';p.fillStyle='#100e12bd';p.beginPath();p.roundRect(22,27,w-44,h-56,27);p.fill()
 });
 const shadow=mesh(late,new T.PlaneGeometry(.228,.386),new T.MeshBasicMaterial({map:shade,depthWrite:false,transparent:true}),-.434,.737,.175);
 shadow.rotation.order='YXZ';shadow.rotation.y=.29;shadow.rotation.x=-PI/2;
 late.traverse(o=>o.castShadow=false);late.visible=false;
 // Same optical screen for the real video and our own handset. All lettering is
 // placed in its own inner rectangle; the cover-crop is never applied to text twice.
 const paper=tex(732,1464,()=>{});paper.anisotropy=4;
 const casing=ink('#1a2e31');casing.metalness=.58;casing.roughness=.26;
 C.board(phone,0,0,0,.161,.014,.306,.021,.004,casing);
 C.board(phone,0,.006,0,.159,.006,.305,.021,.0015,light('#050e12'));
 for(const side of [-1,1])C.board(phone,side*.081,.001,-.033,.003,.005,.044,.001,.0006,ink('#dfc49f'));
 const face=new T.MeshBasicMaterial({map:paper,transparent:true,depthWrite:false});
 mesh(phone,new T.PlaneGeometry(.144,.288),face,0,.0092,0).rotation.x=-PI/2;
 // Push through the page instead of dissolving multiple layers of dark glass.
 const aperture={value:-1},pixels={value:new T.Vector2()},axis=new T.Vector3();
 phone.traverse(obj=>{
  const mat=obj.material;
  if(!mat)return;
  mat.onBeforeCompile=shader=>{
   shader.uniforms.pageAperture=aperture;shader.uniforms.screenPixels=pixels;
   shader.fragmentShader=`uniform float pageAperture;
    uniform vec2 screenPixels;
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
     if(pageAperture>0.){
      vec2 p=(gl_FragCoord.xy-screenPixels*vec2(.5,.556))/screenPixels.y;
      float radius=length(p)+.005*sin(14.*atan(p.y,p.x));
      float edge=radius-pageAperture;
      if(edge<0.)discard;
      outgoingLight=mix(outgoingLight,vec3(1.,.636,.182),.66*(1.-smoothstep(0.,.016,edge)));
     }
     #include <opaque_fragment>
    `)
  };
  mat.customProgramCacheKey=()=>'paper-opening-1'
 });
 const seedPos=new T.Vector3(-.445,.748,.159).add(home.position);
 const seedAngle=new T.Quaternion().setFromEuler(new T.Euler(0,.29,0)),flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),PI/2);
 const phoneSize=.288,screenW=732,screenH=1464;
 const layout=Array.from(cfg.gold,(c,i)=>({c,u:.191+i*.206,v:.496,h:.087,depart:cfg.events.depart[i]}));
 const serif='KaiTi, "STKaiti", "SimSun", serif',sans='"Microsoft YaHei", sans-serif';
 let stamp='';
 function round(p,x,y,w,h,r,c){p.beginPath();p.roundRect(x,y,w,h,r);p.fillStyle=c;p.fill()}
 function print(t,filmed){
  const phase=t<cfg.events.wake?0:t<cfg.events.steady?1:t<cfg.events.read?2:3;
  const gone=layout.filter(a=>t>=a.depart).length;
  const key=[phase,gone,filmed].join();if(stamp===key)return;
  stamp=key;
  const p=paper.image.getContext('2d'),W=screenW,H=screenH,l=cfg.safe[0]*W;
  p.clearRect(0,0,W,H);p.save();p.beginPath();p.roundRect(0,0,W,H,cfg.radius*W);p.clip();
  const reading=phase===3;
  const bg=p.createLinearGradient(0,0,W*.74,H);
  bg.addColorStop(0,phase===0?'#0a1017':reading?'#fff8e5':'#144744');
  bg.addColorStop(1,phase===0?'#1b3441':reading?'#f3dfb8':'#0c2332');
  p.fillStyle=bg;p.fillRect(0,0,W,H);
  if(phase>0){
   const fg=reading?'#224e47':'#fff0d3';
   p.fillStyle=fg;p.font='bold 26px '+sans;p.textAlign='left';p.fillText('00:47',l,65);
   round(p,W-108,41,53,23,7,fg);round(p,W-51,48,5,10,1,fg);
   p.textAlign='center';
   if(!reading){
    p.font='normal 124px Georgia';p.fillText('00:47',366,292);
    p.font='32px '+sans;p.fillText('星 期 一　·　夜',366,367);
    round(p,l,508,W-2*l,phase===2?384:195,35,'#fff9eae8');
    p.fillStyle='#225349';p.font='bold 34px '+sans;p.textAlign='left';p.fillText('初访留言',l+44,582);
    p.fillStyle='#907044';p.font='24px '+sans;p.textAlign='right';p.fillText('刚刚',W-l-40,582);
    p.fillStyle='#243b36';p.textAlign='left';
    if(phase===1){p.font='34px '+sans;p.fillText('有一条新消息',l+44,652)}
    else{
     p.font='bold 49px '+sans;
     const q=cfg.question.split('，');p.fillText(q[0]+'，',l+42,696,W-2*l-73);
     p.fillText(q[1],l+42,778,W-2*l-73)
    }
    p.fillStyle='#eddec6';p.textAlign='center';p.font='26px '+sans;p.fillText('●　●　●',366,1300)
   }else{
    p.font='bold 32px '+sans;p.fillText('初 访 手 记　 /　 0 1',366,185);
    round(p,88,229,556,3,1,'#bc9251');p.fillStyle=fg;
    const q=cfg.question.split('，');p.font='bold 54px '+serif;
    p.fillText(q[0]+'，',366,354,611);p.fillText(q[1],366,441,611);
    p.fillStyle='#a06c34';p.font='28px '+sans;p.fillText('—　线 索　—',366,569);
    p.fillStyle='#be7419';p.font='bold 116px '+serif;
    for(const [i,a] of layout.entries()){
     if(i>=gone&&!filmed)p.fillText(a.c,a.u*W,a.v*H+36)
    }
    for(let i=0;i<6;i++)round(p,94,886+i*68,544,2,1,'#bd996064');
    p.fillStyle='#966735';p.font='29px Georgia';p.fillText('O R B I T',366,1332)
   }
   round(p,245,H-46,242,9,5,fg)
  }
  round(p,276,27,180,45,23,'#091317');p.restore();paper.needsUpdate=true
 }
 // Solve unit square -> arbitrary convex quad. Use homogeneous clip W for correct
 // interior perspective, rather than two affine triangles with a visible diagonal.
 const H=new T.Matrix3();
 function projective([a,b,c,d]){
  const dx1=b[0]-c[0],dx2=d[0]-c[0],dy1=b[1]-c[1],dy2=d[1]-c[1];
  const dx=a[0]-b[0]+c[0]-d[0],dy=a[1]-b[1]+c[1]-d[1];
  const det=dx1*dy2-dx2*dy1;
  if(Math.abs(det)<1e-9)return false;
  const u=(dx*dy2-dx2*dy)/det,v=(dx1*dy-dx*dy1)/det;
  H.set(b[0]-a[0]+u*b[0],d[0]-a[0]+v*d[0],a[0],
        b[1]-a[1]+u*b[1],d[1]-a[1]+v*d[1],a[1],u,v,1);
  return true
 }
 function corners(t,source,W,H){
  const [w,h]=source||cfg.reference;
  const keys=cfg.corners;
  let next=keys.findIndex(a=>a[0]>=t);
  if(next<0)next=keys.length-1;
  const [ta,A]=keys[max(0,next-1)],[tb,B]=keys[next];
  const f=tb>ta?min(1,max(0,(t-ta)/(tb-ta))):0,k=max(W/w,H/h);
  const sX=k*w/cfg.reference[0],sY=k*h/cfg.reference[1];
  return A.map(([x,y],i)=>[((W-w*k)*.5+mix(x,B[i][0],f)*sX)/W,((H-h*k)*.5+mix(y,B[i][1],f)*sY)/H])
 }
 const overlay=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const projected=new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,
  uniforms:{sheet:{value:paper},quad:{value:H},fade:{value:1}},
  vertexShader:`uniform mat3 quad;varying vec2 pageUv;void main(){
   pageUv=uv;
   vec3 p=quad*vec3(uv.x,1.-uv.y,1.);
   gl_Position=vec4(2.*p.x-p.z,p.z-2.*p.y,0.,p.z);
  }`,
  fragmentShader:`uniform sampler2D sheet;uniform float fade;varying vec2 pageUv;
   void main(){
    vec4 ink=texture2D(sheet,pageUv);
    gl_FragColor=vec4(ink.rgb,ink.a*fade);
    #include <colorspace_fragment>
   }`
 });
 const warped=new T.Mesh(new T.PlaneGeometry(2,2),projected);warped.frustumCulled=false;overlay.add(warped);
 const at=new T.Vector3(),target=new T.Vector3(),faceQ=new T.Quaternion(),roll=new T.Quaternion();
 function pose(t,W,H){
  const f=ease(.52,8.6,t),lift=ease(7.83,10.04,t),expand=ease(16.02,17.8,t);
  view.aspect=W/H;view.fov=46-6.5*f;view.updateProjectionMatrix();
  view.position.set(.176-.395*f,1.243+.197*f,.925-.235*f).add(home.position);
  at.set(-.029-f*.147,1.049-.235*f,-.045+f*.103).add(home.position);view.lookAt(at);
  view.updateMatrixWorld(true);
  const dist=.438,scale=.778+2.71*expand;
  const height=2*dist*Math.tan(view.fov*PI/360);
  const width=height*scale/phoneSize;
  target.set(0,-.5*height*(-.116+.14*expand),-dist-.0092*width).applyMatrix4(view.matrixWorld);
  faceQ.copy(view.quaternion).multiply(flat);
  roll.setFromAxisAngle(new T.Vector3(0,1,0),.177*sin(PI*lift));faceQ.multiply(roll);
  phone.quaternion.copy(seedAngle).slerp(faceQ,lift);
  phone.position.copy(seedPos).lerp(target,lift);phone.position.y+=.046*sin(lift*PI);
  phone.scale.setScalar(mix(1,width,lift));
  phone.position.y+=t>cfg.events.wake&&t<6.11?.002*sin(64*t):0;
  phone.updateMatrixWorld(true);
  shadow.material.opacity=1-ease(7.88,8.34,t);
  const mark=ease(.56,4.96,t),rest=ease(5.02,6.152,t);
  written.position.x=.008+mark*.064;written.scale.x=max(.0001,mark);
  pencil.position.set(.008+mark*.128-.12*rest,.008+.0077*rest+.019*sin(PI*rest),.061+sin(mark*119)*.003-.034*rest);
  pencil.rotation.set(.516+rest*1.044,-.079*(1-rest),-.64-.06*cos(mark*98)-.334*rest);
  axis.set(0,1,0).applyQuaternion(pencil.quaternion);
  under.position.set(pencil.position.x+axis.x*.126,.0077,pencil.position.z+axis.z*.126+.004);
  under.rotation.y=Math.atan2(axis.x,axis.z);
  under.scale.y=Math.hypot(axis.x,axis.z)*1.155;
  under.material.opacity=.265+rest*.24;
  return view
 }
 // The opaque evening window closes the view. Keep the same light rig,
 // but do not draw the (daylit) harbour behind the student's desk.
 const street=J.harbor.children.filter(o=>o.isMesh||o.isGroup);
 const streetVisibility=[];
 function renderNight(r){
  const save=[home.visible,futurePhone.visible,badge.visible];
  late.visible=home.visible=true;futurePhone.visible=badge.visible=false;
  for(let i=0;i<street.length;i++){
   streetVisibility[i]=street[i].visible;street[i].visible=false
  }
  try{r.render(scene,view)}
  finally{
   for(let i=0;i<street.length;i++)street[i].visible=streetVisibility[i];
   late.visible=false;[home.visible,futurePhone.visible,badge.visible]=save
  }
 }
 function renderPhone(r,t,actual,filmed,source,W,h){
  if(t>17.962)return;
  if(actual&&(t<cfg.events.steady||t>16.8))return;
  print(t,filmed&&t>=14);
  if(actual){
   const q=corners(t,source,W,h);
   if(!projective(q))return;
   projected.uniforms.fade.value=ease(cfg.events.steady,cfg.events.steady+.186,t)*
    (1-ease(filmed?13.84:15.826,filmed?14.208:16.8,t));
   r.render(overlay,ortho)
  }else{
   r.getDrawingBufferSize(pixels.value);
   aperture.value=ease(16.19,17.784,t)*Math.hypot(.542*W/h,.58);
   r.render(handset,view)
  }
 }
 function prepare(r){
  r.compile(handset,view);r.compile(overlay,ortho);r.compile(late,view,scene)
 }
 function warm(r){
  pose(0,innerWidth,innerHeight);renderNight(r);
  renderPhone(r,0,false,false,null,innerWidth,innerHeight);r.render(overlay,ortho)
 }
 function release(){
  late.removeFromParent();
  const owned=new Set([paper,night,script,shade,nibShade]);
  for(const root of [late,handset,overlay])root.traverse(o=>{
   if(o.material)owned.add(o.material);if(o.geometry)owned.add(o.geometry)
  });
  for(const res of owned)res.dispose()
 }
 function departure(ch,source,W,h){
  if(!source)return [.5+(ch.u-.5)*.389*h/W,.442+(ch.v-.5)*.778];
  if(!projective(corners(ch.depart,source,W,h)))return null;
  const pos=new T.Vector3(ch.u,ch.v,1).applyMatrix3(H);
  return [pos.x/pos.z,pos.y/pos.z]
 }
 return {prepare,warm,pose,renderNight,renderPhone,layout,departure,release}
};
