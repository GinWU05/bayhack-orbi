/* Studio 01 · 可导入的程序化会谈室。米，Y 向上，桌面 y=.76，玩家朝 -Z。 */
(function(){
// Yield between independent model passes on first visit so the actual menu
// remains interactive while Chrome prepares the scene. A local pack swap
// reuses the same construction order without exposing an empty world.
window.buildStudio=async function(initial=false){
// A boosted scheduler.yield() continuation can pre-empt the HTML parser
// and the player's loadeddata event for several consecutive construction
// passes. Let those tasks and real menu input run before the next batch.
const pause=initial?()=>window.scheduler?.postTask?.(()=>{},{priority:'background'})??
 new Promise(resolve=>setTimeout(resolve,0)):null;
const T=THREE,D=LESSON, PI=Math.PI;
if(pause)await pause();
let seed=1718; const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
// Some integrated GPUs only allow a default, non-MSAA context. Reuse the
// successful canvas instead of allocating a second context for the same scene.
function createRenderer(){
 const canvas=document.createElement('canvas');
 for(const type of ['webgl2','webgl','experimental-webgl']){
  for(const antialias of [true,false]){
   const options={alpha:true,stencil:true,antialias,powerPreference:antialias?'high-performance':'default'};
   let context;
   try{context=canvas.getContext(type,options)}catch{continue}
   if(context)return new T.WebGLRenderer({canvas,context,...options})
  }
 }
 throw new Error('WebGL unavailable')
}
const scene=new T.Scene(),renderer=createRenderer();
if(pause)await pause();
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
renderer.setClearColor(0xcad8da);document.querySelector('#stage').appendChild(renderer.domElement);
const camera=new T.PerspectiveCamera(49,1,.018,115),ray=new T.Raycaster();
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),sphere=new T.SphereGeometry(1,18,12);
const materials=new Map(),targets={},hits=[],axes=new T.Vector3(0,1,0);
function group(name,parent=scene,x=0,y=0,z=0,angle=0){
 const o=new T.Group();o.name=name;o.position.set(x,y,z);o.rotation.y=angle;parent.add(o);return o
}
const room=group("Studio_01_Interview"),wall=group('Shell',room),shelf=group('Shelving',room),table=group('Walnut_table',room),props=group('Objects',room),lights=group('Lighting'),outside=group('Exterior');
function mat(col,rough=.75,metal=0){
 if(typeof col==='object')return col;
 const k=[col,rough,metal].join(':');
 if(!materials.has(k))materials.set(k,!metal&&rough>=.68
  ? new T.MeshLambertMaterial({color:col}) : new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal}));
 return materials.get(k)
}
function mesh(g,geo,m,x,y,z,a=1,b=1,c=1,name='Part'){
 let o=new T.Mesh(geo,mat(m));o.name=name;o.position.set(x,y,z);o.scale.set(a,b,c);o.castShadow=true;o.receiveShadow=true;g.add(o);return o
}
const box=(g,x,y,z,a,b,c,m,n)=>mesh(g,cube,m,x,y,z,a,b,c,n);
const ball=(g,x,y,z,a,b,c,m)=>mesh(g,sphere,m,x,y,z,a,b,c);
function cyl(g,x,y,z,rt,rb,h,m,count=32){
 return mesh(g,new T.CylinderGeometry(rt,rb,h,count),m,x,y,z)
}
function link(g,a,b,r,m){
 let A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A),p=B.add(A).multiplyScalar(.5);
 let o=cyl(g,p.x,p.y,p.z,r,r,v.length(),m,12);o.quaternion.setFromUnitVectors(axes,v.normalize());return o
}
function slab(g,x,y,z,w,h,d,r,m,n='Bevel'){
 const s=new T.Shape(),a=w/2,b=d/2;r=Math.min(a*.98,b*.98,r);
 s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
 const edge=Math.min(.003,h*.23,r*.24);
 const geo=new T.ExtrudeGeometry(s,{depth:h-2*edge,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:edge,bevelThickness:edge,curveSegments:5});
 geo.rotateX(-PI/2);geo.translate(0,-h/2+edge,0);geo.computeBoundingBox();
 const o=mesh(g,geo,m,x,y,z,1,1,1,n);return o
}
function tex(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const p=c.getContext('2d');fn(p,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function surface(g,x,y,z,w,d,t,flat=true,unlit=false,alpha=false){
 const opt={map:t,transparent:alpha,depthWrite:!alpha,side:T.DoubleSide};
 const m=unlit?new T.MeshBasicMaterial(opt):new T.MeshLambertMaterial(opt);
 const o=mesh(g,plane,m,x,y,z,w,d,1,'Printing');
 if(flat)o.rotation.x=-PI/2;o.castShadow=false;return o
}
function woodgrain(base){
 const t=tex(1024,1024,(p,w,h)=>{
   p.fillStyle=base;p.fillRect(0,0,w,h);
   for(let i=0;i<650;i++){
    const y=rand()*h,l=rand()*1750,xx=rand()*w-w*.55,amp=rand()*8;
    p.strokeStyle=rand()>.53?'rgba(43,21,6,'+(.03+rand()*.078)+')':'rgba(255,211,158,'+(.025+rand()*.085)+')';
    p.lineWidth=rand()*1.75+.15;p.beginPath();p.moveTo(xx,y);
    p.bezierCurveTo(xx+l*.2,y+amp,xx+l*.7,y-amp,xx+l,y+rand()*6);p.stroke()
   }
   for(let i=1;i<7;i++){p.fillStyle='#36211140';p.fillRect(0,i*h/7,w,1.2);p.fillStyle='#ffe7c22c';p.fillRect(0,i*h/7+1,w,1)}
 });return new T.MeshStandardMaterial({map:t,roughness:.54})
}
const walnut=woodgrain('#c28356'),oak=woodgrain('#e8ac6a'),deep=woodgrain('#885132');
const brass=mat('#efb754',.31,.28),ink='#325852',steel=mat('#565853',.32,.47),paper='#fff8e9',tobacco='#6f402c',cream='#f2e5ca';
const ombre=tex(256,256,(p)=>{let a=p.createRadialGradient(128,128,15,128,128,127);
 a.addColorStop(0,'#1a0d06a0');a.addColorStop(.58,'#1a0d0645');a.addColorStop(1,'#1a0d0600');p.fillStyle=a;p.fillRect(0,0,256,256)});
function shadow(g,x,y,z,w,d,opa=.65){
 const a=surface(g,x,y,z,w,d,ombre,true,true,true);a.material.opacity=opa;a.renderOrder=1;a.name='Contact';a.receiveShadow=false;return a
}
function text(p,txt,x,y,size,col='#243633',weight=400,serif=false){
 p.fillStyle=col;p.font=weight+' '+size+'px '+(serif?'"Noto Serif CJK SC", "Songti SC",SimSun,serif':'"Noto Sans CJK SC","Microsoft YaHei",sans-serif');p.fillText(txt,x,y)
}
function tag(line,w=768,h=150,color='#f9e7ba'){
 return tex(w,h,(p)=>{p.textAlign='center';text(p,line,w/2,h*.70,Math.min(h*.62,w/(line.length+1)),color,600,true)})
}
const J0={T,scene,group,mesh,box,ball,cyl,link,slab,surface,shadow,tex,text,tag,mat,PI,rand,wall,room,shelf,table,props,lights,D};
if(pause)await pause();
const C=makeCraft(J0);
if(pause)await pause();
const {lamp,shade,lighttube,bulb,halo,pool}=furnishOffice({...J0,C});
if(pause)await pause();
// Felt, rubber and leather have different support thicknesses. Keep the authored slot centres.
function contact(g,w,d,y,opacity=.52){
 const o=shadow(g,.003,y,.003,w*1.163,d*1.173,opacity);
 o.material.map=C.smudge('sharp');o.material.side=T.FrontSide;return o
}
// 证据实体和中文印刷层
const pageTexture=()=>tex(900,1230,()=>{});
function target(k,x,y,z,rot,h){
 const g=group('Interact_'+k,props,x,y,z,rot);
 targets[k]={g,anchor:new T.Vector3(x,h,z),rest:y};
 return g;
}
const phone=target('chat',-.427,.768,.126,.175,.794);
contact(phone,.126,.238,-.001);
C.board(phone,0,.007,0,.128,.0165,.24,.017,.004,C.bronze('#706353'));
C.board(phone,0,.0101,0,.125,.014,.237,.016,.003,C.glaze('#132724'));
for(const z of [-.046,-.016])C.block(phone,-.0645,.01,z,.0028,.0038,.021,.001,steel);
const sm=tex(512,1008,()=>{});
surface(phone,0,.0176,0,.115,.219,sm,true,true);slab(phone,0,.0183,-.104,.042,.001,.008,.003,'#131f1c');
const doc=target('contract',-.12,.768,.103,-.075,.805);
const bank=target('bank',.29,.768,.12,.122,.797);
for(let [i,g,w,d] of [[1,doc,.266,.369],[2,bank,.213,.291]]){
 contact(g,w+.028,d+.027,-.0012,.51);
 C.board(g,0,.00345,0,w+.028,.009,d+.027,.009,.0019,C.paint(i===1?'#bc8355':'#758475',.61,0,C.pore));
 for(let j=0;j<2;j++)box(g,.003,.0096+j*.0021,.001,w+.001,.00048,d+.002,'#cebb98');
 for(let n=0;n<4;n++){const page=box(g,(rand()-.5)*.009,.009+n*.0012,(rand()-.5)*.009,w,.001,d,paper);page.rotation.y=rand()*.024;}
 surface(g,0,.014,0,w,d,pageTexture(),true,true);
 slab(g,-w*.32,.016,-d*.5,.041,.003,.023,.002,ink);
 if(i===1){
  const clip=group('BrassClip',g,-w*.32,.018,-d*.5);
  const loop=mesh(clip,new T.TorusGeometry(.0108,.0017,8,21),brass,0,.004,-.024);
  loop.rotation.x=1.25;
  for(let side of [-1,1])link(clip,[side*.013,.001,.006],[side*.007,.004,-.017],.0018,brass)
 }

 C.block(g,-w*.32,.018,-d*.493,.022,.002,.019,.0009,C.bronze());
 const corner=new T.BufferGeometry(),x=w*.5,z=d*.5;
 corner.setAttribute('position',new T.Float32BufferAttribute([x-.021,.01416,z,x,.01416,z-.021,x-.018,.0164,z-.018],3));
 corner.computeVertexNormals();
 mesh(g,corner,new T.MeshStandardMaterial({color:0xf4e5c4,side:T.DoubleSide,roughness:.89}),0,0,0,1,1,1,'Dogear');
}
const fol=target('report',.588,.77,.14,-.132,.812);
contact(fol,.26,.36,-.003,.49);C.board(fol,0,.004,0,.26,.014,.36,.012,.003,C.paint('#88311a',.61,0,C.pore));slab(fol,.004,.013,.004,.247,.009,.342,.007,paper);const interior=surface(fol,.004,.018,0,.244,.332,pageTexture(),true,true);
const cover=group('Cover_hinge',fol,-.130,.021,0);
C.board(cover,.131,.002,0,.263,.005,.36,.008,.0019,C.paint('#b24926',.49,.015,C.pore,'ip'));
const titlePlate=surface(cover,.124,.005,-.059,.196,.089,tex(700,306,p=>{
 p.fillStyle='#f7dab0';p.fillRect(0,0,700,306);
 text(p,D.group+'    /    01',45,88,40);text(p,'工作底稿',43,200,74,'#273b31',700,true);p.fillRect(44,252,604,3)
}),true,true);
box(cover,.241,.006,0,.007,.002,.356,'#702d19');
const liningCard=surface(cover,.132,-.001,0,.241,.334,tex(384,540,p=>{
 p.fillStyle='#93442d';p.fillRect(0,0,384,540);
 p.strokeStyle='#ffce8d';p.lineWidth=2;p.setLineDash([10,5]);p.strokeRect(9,9,366,522);
 p.fillStyle='#bd6141';p.fillRect(0,326,384,220)
}),true,true);
const memo=target('client',.07,.762,-.352,-.046,.799);
contact(memo,.305,.181,-.0014,.65);
C.board(memo,0,.003,0,.307,.009,.184,.011,.002,C.paint('#985633'));
C.block(memo,0,.019,0,.299,.026,.176,.003,C.paint('#f8e6bc'));
for(let j=0;j<3;j++)box(memo,0,.012+j*.006,0,.3,.0006,.177,'#d7bd8f');
const transcript=surface(memo,0,.033,0,.296,.173,tex(800,467,()=>{}),true,true);
for(let i=-6;i<=6;i++)mesh(memo,new T.TorusGeometry(.012,.0011,6,14),brass,i*.02,.028,-.086).rotation.y=PI/2;
// The contact patch, live print and hinged report must stay independent.
// Bind picking *after* batching the rigid pins, rings and layered stock:
// a whole stack still moves and raycasts in its original parent space.
for(const g of [memo,doc,bank,phone])batchStatic(T,g);
for(let k in targets){const a=targets[k];a.g.traverse(o=>{if(o.isMesh&&o.name!=='Contact'){hits.push(o);o.userData.pick=k}})}
// 灯光只用于美术层。法务业务由独立的 host 消息驱动。
lights.position.set(6.84,0,-2.5);
const spot=new T.PointLight(0xffdfb6,1.12,3.35,2);spot.name='Office_softbox';spot.position.set(.252,2.216,-1.732);lights.add(spot);
if(pause)await pause();
const {home,phone:futurePhone,offer,badge,journal}=window.makeDawn({T,C,scene,group,box,ink,brass,oak,walnut,cream,slab,shadow,tex,text,mat,mesh,link,cyl,surface,ball,plane,PI,rand,tag});
const inkBands={};
for(const [n,k] of ['chat','contract','bank'].entries()){
 const tab=group('Excerpt_'+k,cover,.052+n*.071,.008,.081,.032*n);
 slab(tab,0,.0005,0,.066,.002,.082,.002,['#eed8a4','#f8e5c2','#cadecd'][n]);
 surface(tab,0,.002,0,.061,.069,tex(224,252,(p)=>{p.fillStyle=['#eed8a4','#f8e5c2','#cadecd'][n];p.fillRect(0,0,224,252);text(p,'# 0'+(n+1),11,55,33);text(p,['消息','文件','凭证'][n],11,128,42);for(let j=0;j<3;j++){p.fillStyle='#816849';p.fillRect(11,170+17*j,j===2?116:187,3)}}));tab.visible=false;inkBands[k]=tab;
}
const mark=k=>{if(inkBands[k]){inkBands[k].visible=true;window.studio.wake()}};
const anchors={clientSeat:[-.05,.51,-.99],clientEye:[-.05,1.215,-.93],clientHands:[-.085,.784,-.5],mentorStand:[1.66,0,-.89],mentorEye:[1.66,1.57,-.89],listener:[.002,1.592,1.135]};
for(const [name,posn] of Object.entries(anchors))group('Anchor_'+name,room,...posn);
const presets={
 postcard:[[0,1.88,10.35],[0,2.654,.35],68,0],
 interview:[[.142,1.31,1.08],[.325,1.042,-.825],42],
 corridor:[[.036,1.596,1.104],[.026,1.335,-.934],43.4],
 faceToFace:[[.012,1.306,.914],[-.05,1.075,-.906],41],
 project:[[-.092,1.32,1.47],[-.058,1.118,-.812],48.8],
 conference:[[.172,1.306,1.411],[.172,1.074,-.449],44.5],
 lunch:[[.307,1.708,1.64],[.297,.942,-.574],47.5],
 ride:[[.466,1.305,1.108],[-.032,1.076,-.814],43.5],
 paperWork:[[.053,1.752,1.012],[.006,.793,-.031],40],
 dawn:[[.042,1.31,1.012],[0,.831,-.09],48],
 evening:[[.398,1.263,.961],[.301,.968,-.423],48,.159],
 jobs:[[-.36,1.4,.602],[-.309,1.085,.076],43,.196],
 journal:[[-.033,1.635,.408],[-.039,.779,.033],47],
 calling:[[.025,1.18,.96],[0,.914,-.26],48,.132],
 // Glide from the desk to the real window, framing the bridge and water.
 outlook:[[.14,1.51,-.37],[.32,1.37,-3.78],46,0],
 answer:[[-.445,1.125,.447],[-.445,.77,.159],43],
 overview:[[.073,1.485,1.57],[.071,.924,-.23],44,.102],
 work:[[.073,1.56,1.445],[.062,.915,-.174],44],
 client:[[.053,1.419,.701],[.011,.998,-.399],52],
 chat:[[-.427,1.351,.453],[-.427,.877,.126],39],
 contract:[[-.12,1.494,.412],[-.12,.928,.103],41],
 bank:[[.29,1.366,.421],[.29,.891,.12],39],
 report:[[.455,1.551,.56],[.455,.918,.14],44],
 review:[[.083,1.502,1.524],[.04,.91,-.215],44,.168],
 compare:[[0,1.64,.246],[0,.774,.111],43]
};
if(pause)await pause();
const harbor=await buildHarbor({T,C,scene,room,home,props,group,mesh,box,cyl,slab,tex,surface,link,rand,PI},pause);
if(pause)await pause();
const visitor=createWorkStage({...J0,C});
const J={journal,visitor,harbor,T,camera,renderer,scene,room,home,lights,outside,futurePhone,offer,targets,hits,anchors,presets,mark};
for(const a of Object.values(targets))a.g.traverse(o=>{o.castShadow=false});
badge.traverse(o=>{o.castShadow=false});
for(const x of [wall,shelf,outside,...props.children.filter(x=>x.isGroup&&!x.name.startsWith('Interact_')),...room.children.filter(o=>o.name==='Visitor_chair'),...home.getObjectByName('South_Window').children.filter(o=>o.isGroup&&o!==badge&&o!==futurePhone&&o.name!=='House_keys')])batchStatic(T,x);
// Let the table, prints and chairs write depth before the broad surfaces
// behind them. Keep glass, decals and the sun's static shadow pass separate.
for(const g of [wall,home.getObjectByName('Living_room_and_study')])g.traverse(o=>{
 if(o.isMesh&&!o.renderOrder&&!o.material.transparent&&o.material.depthWrite)o.renderOrder=1
});
J.gestures=createBayGestures({T,group,mesh,box,ball,cyl,link,harbor,home,lamp,shade,lighttube,bulb,brass,halo,pool});
J.hotspot=(ray,mode)=>{
 if(lamp.visible&&props.visible&&ray.intersectObject(lamp,true).some(a=>a.object.name!=='Contact'))return 'lamp';
 return ''
};
const handoff=dressDesk(Object.assign(J,{D,inkBands,props,tex,text,cover,interior,transcript,titlePlate}));
const bind=J.bind;J.bind=api=>{
 bind(api);api.badge=badge;api.offer=offer;api.journal=journal;
 api.cast=visitor;api.keys=home.getObjectByName('House_keys');
 api.packKeys=taken=>{
  const keys=api.keys;if(!keys)return;
  const y=keys.position.y;keys.visible=true;
  api.animate('keys',taken?360:0,(s,t)=>{
   keys.position.y=y+(.74-y)*s+.105*Math.sin(PI*t);keys.scale.setScalar(taken?1-s**3:1)
  },ok=>{if(ok){keys.visible=!taken;keys.position.y=.74;keys.scale.setScalar(1)}})
 };
};
J.stage=(id,prev,opt)=>{
 const move=handoff(id,prev,opt),handset=offer.stage(id),diary=journal.turnTo(id);
 // If a user reverses directly from the open diary to the phone,
 // wait until its cover is clear of the handset (and vice versa).
 const lifting=id==='jobs'&&journal.opening>0,flipping=id==='journal'&&futurePhone.position.y>.742;
 const delay=s=>T.MathUtils.smoothstep(s,.42,1);
 return (s,t)=>{
  move(s,t);
  handset(lifting?delay(s):flipping?Math.min(1,s*1.89):s);
  diary(flipping?delay(s):lifting?Math.min(1,s*1.89):s)
 }
};
if(pause)await pause();
return window.directStudio(J,pause);
};
})();
