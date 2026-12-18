/* Studio 01 · 可导入的程序化会谈室。米，Y 向上，桌面 y=.76，玩家朝 -Z。 */
(function(){
window.buildStudio=function(){
const T=THREE,D=LESSON, PI=Math.PI;
let seed=1718; const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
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
 if(!materials.has(k))materials.set(k,new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal}));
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
 const m=unlit?new T.MeshBasicMaterial(opt):new T.MeshStandardMaterial({...opt,roughness:.85});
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
// 建筑与窗外纵深
box(wall,0,-.038,-.035,6,.1,6.13,walnut);box(wall,0,3.25,0,6,.1,6.4,'#fffaee');
box(wall,.86,1.6,-2.84,4.05,3.2,.10,'#ddcbb1');
box(wall,2.9,1.6,0,.1,3.2,6,'#ecdfcc');
box(wall,-2.85,.31,0,.10,.62,6.3,'#dac09b');
box(wall,-2.85,3.02,0,.10,.4,6.3,'#e0ccad');
for(let i=-3;i<=3;i++){box(wall,-2.81,1.69,i,.078,2.28,.056,ink)}
for(let y of [.59,2.8])box(wall,-2.8,y,0,.14,.065,6.1,ink);
for(const x of [-2.76,-2.04,-1.25]){
 box(wall,x,1.6,-2.76,.079,3.2,.1,'#a46838');
 box(wall,x+.038,1.6,-2.74,.018,3.2,.11,'#fec67b')
}
box(wall,-2.05,.85,-2.70,1.78,.099,.34,'#cca166');
for(let i=0;i<6;i++)box(wall,-2.06,2.12+i*.097,-2.62,1.78,.052,.13,'#ae7343');
// 以书脊、棉麻背板、铜字组织景深
box(shelf,0,1.58,-2.71,2.36,3.15,.13,'#47716a');
for(const x of [-.92,.92])box(shelf,x,1.57,-2.637,.009,3.1,.01,brass);
for(let i=-13;i<=13;i++)box(shelf,i*.065,2.79,-2.634,.019,.68,.035,'#325b57');
surface(shelf,.32,1.515,-2.629,1.05,.143,tag(D.place.slice(0,15),1200,162),false,true,true);
surface(shelf,.32,1.395,-2.627,.96,.055,tag('O R B I T     /     C O N S U L T A T I O N',1200,69),false,true,true);
const art=tex(512,512,(p)=>{
 p.lineWidth=8;p.strokeStyle='#ecc28b';p.beginPath();p.arc(256,256,208,0,2*PI);p.stroke();
 p.beginPath();p.moveTo(256,104);p.lineTo(256,393);p.moveTo(188,393);p.lineTo(324,393);p.moveTo(94,177);p.lineTo(418,177);p.stroke();
 for(let x of [149,363]){p.beginPath();p.moveTo(x,177);p.lineTo(x-60,290);p.lineTo(x+60,290);p.closePath();p.stroke();p.beginPath();p.arc(x,290,60,0,PI);p.fillStyle='#ecc28b';p.fill()}
});
surface(shelf,.645,1.225,-2.628,.38,.38,art,false,true,true);
// 胡桃木格口背面柔暗，光带与书脊烫金留出材质层次
const lining=tex(256,256,(p,w,h)=>{const g=p.createLinearGradient(0,0,0,h);g.addColorStop(0,'#281609');g.addColorStop(.39,'#715035');g.addColorStop(.99,'#392119');p.fillStyle=g;p.fillRect(0,0,w,h)});
const bindings=['#32534b','#7d4731','#805542','#dad1b0','#273e45','#493831','#bda478','#4c6164','#7d342a'];
for(let side of [1]){
 const f=group('Law_library_'+side,shelf,side*1.91,0,-2.48);
 box(f,0,1.53,-.126,1.88,3.06,.12,deep);box(f,0,.415,.029,1.86,.83,.38,walnut);
 for(let i=-1;i<2;i++){box(f,i*.60,.427,.226,.583,.73,.024,deep);box(f,i*.60,.7,.26,.115,.011,.035,brass)}
 for(let dx of [-.917,0,.917])box(f,dx,1.93,.048,.038,2.2,.38,walnut);
 for(let j=0;j<6;j++)box(f,0,.865+j*.423,.042,1.87,.035,.398,walnut);
 for(let j=0;j<5;j++)for(let col=0;col<2;col++){
  let x=-.88+col*.919,top=.883+j*.423;
  surface(f,x+.436,top+.192,-.063,.886,.386,lining,false,false);
  box(f,x+.436,top+.381,.198,.877,.004,.019,new T.MeshBasicMaterial({color:'#ffdc97'}));
  if((j+col+(side===1?1:0))%4===1){
   for(let q=0;q<3;q++)box(f,x+.27,top+.033+q*.066,.086,.382,.062,.257,q===2?'#b38960':'#c7b692');
   cyl(f,x+.68,top+.109,.067,.064,.081,.218,cream);cyl(f,x+.68,top+.237,.067,.038,.064,.038,'#dfca9e');cyl(f,x+.68,top+.268,.067,.042,.039,.026,brass);continue;
  }
  let count=0;
  while(x<-.17+col*.919){
   let bw=.070+rand()*.07,hh=.224+rand()*.0787,dep=.22+rand()*.035;
   const c=bindings[(((col*5+j*3)+(count++>>2)+Math.floor(rand()*2))%bindings.length)];
   box(f,x+bw/2,top+hh/2,.052,bw-.003,hh,dep,c,'Book');
   box(f,x+bw/2,top+hh*.79,.054+dep/2,bw*.91,.007,.003,brass);
   box(f,x+bw/2,top+hh*.59,.054+dep/2,bw*.53,.05,.003,c==='#dad1b0'?'#726553':'#c9b07a');
   x+=bw
  }
 }
}
box(shelf,-.11,.393,-2.405,2.27,.79,.54,walnut);
box(shelf,-.11,.819,-2.405,2.33,.065,.59,oak);
for(let x of [-.95,-.4,.16,.71]){
 box(shelf,x,.4,-2.12,.5,.685,.04,deep);
 box(shelf,x,.55,-2.08,.145,.034,.045,brass)
}
box(shelf,-.66,1.57,-2.47,.051,1.52,.32,walnut);
for(let j=0;j<3;j++){
 const y=.85+j*.454;
 box(shelf,-.926,y,-2.48,.58,.039,.39,walnut);
 for(let i=0;i<5;i++){
  const h=.21+rand()*.173,x=-1.12+i*.095;
  box(shelf,x,y+h*.5+.021,-2.45,.089,h,.209,bindings[(i+j)%bindings.length]);
  box(shelf,x,y+h*.51+.021,-2.341,.081,.017,.01,brass)
 }
}
const seam=mat('#745841',.8);
function chair(x,z,angle,s){
 const g=group('Visitor_chair',room,x,0,z,angle);g.scale.setScalar(s);
 shadow(g,0,.003,0,.95,.8);
 slab(g,0,.459,0,.57,.078,.49,.08,'#453026');
 slab(g,0,.505,0,.551,.056,.47,.071,'#688475');
 for(const dx of [-1,1]){
   for(const dz of [-1,1])link(g,[dx*.24,.454,dz*.181],[dx*.27,0,dz*.222],.021,tobacco);
   link(g,[dx*.254,.42,-.145],[dx*.254,.689,-.205],.015,tobacco);
   link(g,[dx*.254,.46,.15],[dx*.254,.68,.153],.016,tobacco);
   slab(g,dx*.258,.691,-.017,.045,.036,.401,.02,tobacco)
 }
 const panel=group('Back',g,0,.772,-.212);panel.rotation.x=-.133;
 slab(panel,0,0,0,.53,.457,.066,.026,'#553729');slab(panel,0,.005,.032,.494,.437,.055,.022,'#557a70');
 for(let i=-3;i<=3;i++)box(panel,i*.062,.009,.0605,.0014,.417,.001,seam);
 for(let x of [-.232,.232])box(panel,x,.001,.0605,.002,.415,.002,'#d1af81');
}
chair(-.05,-.99,.05,1.02);
slab(table,0,.707,0,2.32,.095,1.24,.061,deep);
slab(table,0,.746,0,2.306,.023,1.223,.056,walnut);
surface(table,0,.76,0,2.27,1.185,walnut.map);
for(let s of [-1,1])box(table,s*.9,.337,0,.066,.65,.91,deep);
box(table,0,.376,-.17,1.79,.51,.045,deep);
box(table,0,.707,.617,2.19,.005,.004,brass);
shadow(props,0,.7604,.12,1.77,.96,.42);
slab(props,.065,.764,.13,1.49,.004,.665,.042,'#42665c');
for(let y of [-.18,.44])box(props,.065,.7663,y,1.426,.0003,.0009,'#bfa274');
for(let x of [-.647,.777])box(props,x,.7663,.13,.0009,.0003,.615,'#bfa274');
// 铜质弧形台灯和双层玻璃灯罩
const lamp=group('Bankers_lamp',props,-.732,.76,-.254,.22);shadow(lamp,0,.001,0,.403,.358);
cyl(lamp,0,.014,0,.109,.125,.026,'#3d3222');cyl(lamp,0,.033,0,.094,.107,.015,brass);cyl(lamp,0,.061,0,.04,.087,.05,brass);
cyl(lamp,0,.247,0,.013,.019,.346,brass);for(let y of [.098,.115,.377,.397])cyl(lamp,0,y,0,.023,.023,.012,brass);
for(let d of [-1,1]){
 link(lamp,[0,.398,0],[d*.163,.476,.009],.007,brass);link(lamp,[d*.163,.476,.009],[d*.163,.476,.094],.007,brass);ball(lamp,d*.166,.476,.094,.013,.013,.013,brass)
}
const shade=mesh(lamp,new T.CylinderGeometry(.099,.099,.312,48,1,true,-.135,PI+.27),new T.MeshStandardMaterial({color:'#105245',side:T.DoubleSide,roughness:.23,emissive:'#05392c'}),0,.462,.094);
shade.rotation.order='ZXY';shade.rotation.z=PI/2;shade.rotation.x=0;
for(const side of [-1,1]){const end=mesh(lamp,new T.CircleGeometry(.10,48,-.17,3.48),new T.MeshStandardMaterial({color:'#145049',side:T.DoubleSide,roughness:.23}),side*.154,.462,.094);end.rotation.y=PI/2;}
const lighttube=cyl(lamp,0,.454,.094,.018,.018,.242,new T.MeshBasicMaterial({color:'#fff3be'}));lighttube.rotation.z=PI/2;
const bulb=new T.PointLight(0xffca80,.31,1.12,2);bulb.position.set(-.80,1.169,-.13);lights.add(bulb);
// 陶瓷茶杯、金属笔、矮盆栽
function mug(x,z){
 const g=group('Tea',props,x,.76,z,.48);
 shadow(g,0,.001,0,.213,.183);cyl(g,0,.006,0,.081,.078,.011,'#d7c7a9');
 cyl(g,0,.055,0,.047,.036,.082,'#efe8d4');cyl(g,0,.097,0,.047,.047,.003,'#ebd9b2');cyl(g,0,.0986,0,.044,.044,.001,'#6e3e21');
 mesh(g,new T.TorusGeometry(.026,.005,8,26),cream,.045,.057,0);
}
mug(-.412,-.352);
function plant(x,y,z,size){
 const g=group('Plant',props,x,y,z);g.scale.setScalar(size);shadow(g,0,.001,0,.34,.34);
 cyl(g,0,.073,0,.086,.06,.142,cream);cyl(g,0,.142,0,.079,.08,.011,'#403423');
 for(let j=0;j<25;j++){
  const a=rand()*2*PI,d=.036+rand()*.153,yy=.193+rand()*.24;
  const end=[d*Math.cos(a),yy,d*Math.sin(a)];
  link(g,[0,.139,0],end,.0019,'#435a30');
  const leaf=ball(g,...end,.03+rand()*.017,.078,.008,['#506235','#26452e','#5c7535','#304c24','#586a3f'][j%5]);
  leaf.rotation.order='YXZ';leaf.rotation.y=-a;leaf.rotation.z=-.33-rand()*1.1;leaf.rotation.x=rand()-.4;
 }
}
plant(-1.69,.91,-2.64,1.53);plant(.88,.85,-2.36,.7);
const pen=group('Fountain_pen',props,.105,.773,.203,-.19);
let shaft=cyl(pen,0,0,0,.006,.0056,.152,ink);shaft.rotation.x=PI/2;
for(let z of [-.076,-.041,.064,.075])cyl(pen,0,0,z,.0062,.0062,.005,brass).rotation.x=PI/2;
cyl(pen,0,0,.084,.002,.005,.012,brass).rotation.x=PI/2;
box(pen,0,.006,-.056,.002,.003,.04,brass);shadow(pen,0,-.0066,0,.038,.222);
for(let i=0;i<3;i++){const f=group('Reference_book',props,-.896,.761+i*.034,.212,rand()*.28);shadow(f,0,.001,0,.46,.465);slab(f,0,.016,0,.21,.032,.269,.006,i===0?'#68312b':'#344c40');box(f,.004,.016,0,.207,.023,.261,paper);if(i===2)surface(f,0,.034,0,.145,.035,tag(D.group+'实务',650,108),true,true,true)}
// 证据实体和中文印刷层
const pageTexture=()=>tex(900,1230,()=>{});
function target(k,x,y,z,rot,h){
 const g=group('Interact_'+k,props,x,y,z,rot);
 targets[k]={g,anchor:new T.Vector3(x,h,z),rest:y};
 return g;
}
const phone=target('chat',-.427,.768,.126,.175,.794);
shadow(phone,0,.0002,0,.234,.32);slab(phone,0,.009,0,.126,.015,.238,.016,'#192525');
const sm=tex(512,1008,()=>{});
surface(phone,0,.0176,0,.115,.219,sm,true,true);slab(phone,0,.0183,-.104,.042,.001,.008,.003,'#131f1c');
const doc=target('contract',-.12,.768,.103,-.075,.805);
const bank=target('bank',.29,.768,.12,.122,.797);
for(let [i,g,w,d] of [[1,doc,.266,.369],[2,bank,.213,.291]]){
 shadow(g,.003,.0001,0,w*1.58,d*1.48);
 slab(g,0,.004,0,w+.028,.007,d+.027,.009,i===1?'#bd8656':'#858570');
 for(let n=0;n<4;n++){const page=box(g,(rand()-.5)*.009,.009+n*.0012,(rand()-.5)*.009,w,.001,d,paper);page.rotation.y=rand()*.024;}
 surface(g,0,.014,0,w,d,pageTexture(),true,true);
 slab(g,-w*.32,.016,-d*.5,.041,.003,.023,.002,ink);
 if(i===1){
  const clip=group('BrassClip',g,-w*.32,.018,-d*.5);
  const loop=mesh(clip,new T.TorusGeometry(.0108,.0017,8,21),brass,0,.004,-.024);
  loop.rotation.x=1.25;
  for(let side of [-1,1])link(clip,[side*.013,.001,.006],[side*.007,.004,-.017],.0018,brass)
 }

 box(g,-w*.32,.018,-d*.493,.022,.001,.019,brass);
}
const fol=target('report',.588,.77,.14,-.132,.812);
shadow(fol,0,.0001,0,.36,.45);slab(fol,0,.006,0,.26,.012,.36,.012,'#904129');slab(fol,.004,.013,.004,.247,.009,.342,.007,paper);const interior=surface(fol,.004,.018,0,.244,.332,pageTexture(),true,true);
const cover=group('Cover_hinge',fol,-.130,.021,0);
slab(cover,.131,.002,0,.263,.005,.36,.008,'#b25430');
surface(cover,.124,.005,-.059,.196,.089,tex(700,306,p=>{
 p.fillStyle='#f7dab0';p.fillRect(0,0,700,306);
 text(p,D.group+'    /    01',45,88,40);text(p,'初访工作底稿',43,200,74,'#273b31',700,true);p.fillRect(44,252,604,3)
}),true,true);
box(cover,.241,.006,0,.007,.002,.356,'#702d19');
const liningCard=surface(cover,.132,-.001,0,.241,.334,tex(384,540,p=>{
 p.fillStyle='#93442d';p.fillRect(0,0,384,540);
 p.strokeStyle='#ffce8d';p.lineWidth=2;p.setLineDash([10,5]);p.strokeRect(9,9,366,522);
 p.fillStyle='#bd6141';p.fillRect(0,326,384,220)
}),true,true);
const memo=target('client',.07,.762,-.352,-.046,.799);
shadow(memo,0,.001,0,.44,.27);slab(memo,0,.017,0,.305,.029,.181,.011,'#ceb689');
const transcript=surface(memo,0,.033,0,.296,.173,tex(800,467,()=>{}),true,true);
for(let i=-6;i<=6;i++)mesh(memo,new T.TorusGeometry(.012,.0011,6,14),brass,i*.02,.028,-.086).rotation.y=PI/2;
for(let k in targets){const a=targets[k];a.g.traverse(o=>{if(o.isMesh&&o.name!=='Contact'){hits.push(o);o.userData.pick=k}})}
// 灯光只用于美术层。法务业务由独立的 host 消息驱动。
lights.position.set(6.84,0,-2.5);
const spot=new T.PointLight(0xffdc9c,1.79,3.41,2);spot.position.set(.02,2.259,-1.678);lights.add(spot);
const {home,phone:futurePhone,badge,notebook}=window.makeDawn({T,scene,group,box,ink,brass,oak,walnut,cream,slab,shadow,tex,text,mat,mesh,link,cyl,surface,ball,plane,PI,rand,tag});
const inkBands={};
for(const [n,k] of ['chat','contract','bank'].entries()){
 const tab=group('Excerpt_'+k,cover,.052+n*.071,.008,.081,.032*n);
 slab(tab,0,.0005,0,.066,.002,.082,.002,['#eed8a4','#f8e5c2','#cadecd'][n]);
 surface(tab,0,.002,0,.061,.069,tex(224,252,(p)=>{p.fillStyle=['#eed8a4','#f8e5c2','#cadecd'][n];p.fillRect(0,0,224,252);text(p,'# 0'+(n+1),11,55,33);text(p,D.evidence[n].title.slice(0,4),11,128,42);for(let j=0;j<3;j++){p.fillStyle='#816849';p.fillRect(11,170+17*j,j===2?116:187,3)}}));tab.visible=false;inkBands[k]=tab;
}
const mark=k=>{if(inkBands[k]){inkBands[k].visible=true;window.studio.wake()}};
const anchors={clientSeat:[-.05,.51,-.99],clientEye:[-.05,1.215,-.93],clientHands:[-.085,.784,-.5],mentorStand:[1.66,0,-.89],mentorEye:[1.66,1.57,-.89],listener:[.002,1.592,1.135]};
for(const [name,posn] of Object.entries(anchors))group('Anchor_'+name,room,...posn);
const presets={
 dawn:[[.025,1.18,.96],[0,.914,-.26],48],
 evening:[[.398,1.263,.961],[.301,.968,-.423],48,.159],
 jobs:[[.264,1.28,.738],[.214,.873,.023],44,.181],
 calling:[[.025,1.18,.96],[0,.914,-.26],48,.132],
 answer:[[-.445,1.125,.447],[-.445,.77,.159],43],
 overview:[[.073,1.485,1.57],[.071,.924,-.23],44,.102],
 work:[[.073,1.56,1.445],[.062,.915,-.174],44],
 client:[[.053,1.419,.701],[.011,.998,-.399],52],
 chat:[[-.427,1.264,.413],[-.427,.877,.126],39],
 contract:[[-.12,1.494,.412],[-.12,.928,.103],41],
 bank:[[.29,1.366,.421],[.29,.891,.12],39],
 report:[[.455,1.551,.56],[.455,.918,.14],44],
 review:[[.083,1.502,1.524],[.04,.91,-.215],44,.168],
 compare:[[0,1.707,.516],[0,.774,.347],54,0]
};
const harbor=buildHarbor({T,scene,room,home,props,group,mesh,box,cyl,slab,tex,surface,link,rand,PI});
const visitor=bindVisitor({T,room,group,tex,mesh,plane,link,ball,cyl});
const J={visitor,harbor,T,camera,renderer,scene,room,home,lights,outside,futurePhone,targets,hits,anchors,presets,mark};
for(const a of Object.values(targets))a.g.traverse(o=>{o.castShadow=false});
badge.traverse(o=>{o.castShadow=false});
for(const x of [wall,shelf,outside,...props.children.filter(x=>x.isGroup&&!x.name.startsWith('Interact_')),...room.children.filter(o=>o.name==='Visitor_chair'),...home.getObjectByName('South_Window').children.filter(o=>o.isGroup&&o!==badge&&o!==futurePhone)])batchStatic(T,x);
J.gestures=createBayGestures({T,group,mesh,box,ball,cyl,link,harbor,home,lamp,shade,lighttube,bulb,brass});
J.hotspot=(ray,mode)=>{
 const object=mode==='work'?lamp:badge;
 if(ray.intersectObject(object,true).some(a=>a.object.name!=='Contact'))return mode==='work'?'lamp':'job:0';
 return ''
};
const handoff=dressDesk(Object.assign(J,{D,inkBands,props,tex,text,cover,interior,transcript}));
const bind=J.bind;J.bind=api=>{bind(api);api.badge=badge};
J.stage=(id,prev,opt)=>{
 const move=handoff(id,prev,opt);
 if(id==='answer')futurePhone.updateCall();
 const start=badge.position.y,r=badge.rotation.x,b=badge.rotation.y,c=badge.rotation.z,on=id==='jobs';
 const roll=on&&opt.reverse?PI:0,lift=Math.abs(roll-c)/PI;
 const turnArc=Math.min(lift*.092,Math.max(0,1.013-start));
 const contact=badge.getObjectByName('Contact');
 return (s,t)=>{
  move(s,t);
  badge.position.y=T.MathUtils.lerp(start,on?.89:.74,s)+Math.sin(PI*s)*turnArc;
  badge.rotation.x=T.MathUtils.lerp(r,on?.74:0,s);
  badge.rotation.y=T.MathUtils.lerp(b,on?-.07:-.23,s);
  badge.rotation.z=T.MathUtils.lerp(c,roll,s);
  contact.visible=badge.position.y<.742
 }
};
window.directStudio(J);
};
try{window.buildStudio()}catch(error){console.error(error);document.body.classList.add('unavailable')}
})();
