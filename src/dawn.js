// 窗边手记 · 独立晨景。构建函数从 studio 接收共用几何和材质工厂。
window.makeDawn=function(J){
const {T,scene,group,box,ink,brass,oak,walnut,cream,slab,shadow,tex,text,mat,mesh,link,cyl,surface,ball,plane,PI,rand,tag}=J;
const home=group('Prologue_Monday',scene),city=group('City',home),sill=group('South_Window',home);
// City is retained as an export anchor. The view now opens directly onto the same 3D bay.
const {C}=J;
for(const side of [-1,1]){
 const g=group('Drapes',sill,side*.015,0,-.59);
 const fold=new T.PlaneGeometry(1,1,52,20),v=fold.attributes.position;
 for(let j=0;j<v.count;j++){
  const t=v.getY(j)+.5,u=v.getX(j)+.5;
  const w=.537+.353*t*t+.064*Math.cos(t*PI*2);
  const depth=(.049+.027*t)*Math.sin(u*PI*16+.73*t);
  v.setXYZ(j,side*(1.426-u*w+.037*Math.sin(t*PI*3)),.734+1.643*t+.014*(1-t)*Math.cos(u*PI*14),depth)
 }
 fold.computeVertexNormals();
 const linen=C.paint('#ffeaca',.96,0,C.flax,'h');linen.side=T.DoubleSide;
 mesh(g,fold,linen,0,0,0,1,1,1,'Gathered_linen');
}
C.block(sill,0,.755,-.736,3,.071,.154,.008,C.wood('#b06e45',false));
C.block(sill,0,.792,-.732,3,.015,.167,.003,C.wood('#f6c787',false));
const deskMaterial=C.paint('#e9af71',.47,.017,C.grain,'hp');
C.board(sill,0,.694,-.05,2.5,.082,1.31,.058,.014,deskMaterial);
const offer=createOfferPhone({...J,sill}),phone=offer.phone;
const notebook=group('Graduation_notes',sill,.012,.738,.021,-.093);
C.ao(notebook,.011,-.0024,.009,.669,.51,.61,'sharp');
slab(notebook,0,.008,0,.532,.016,.4,.029,'#455b44');
for(let j=0;j<4;j++)slab(notebook,.002,.018+j*.004,0,.513,.004,.385,.016,j%2?'#ffeac1':'#e6bb88');
const lid=group('Journal_lid',notebook,-.256,.037,0);
slab(lid,.256,0,0,.535,.011,.402,.018,'#829564');
surface(lid,.256,.0062,0,.523,.39,tex(1024,768,(p,w,h)=>{
 p.beginPath();p.roundRect(9,9,w-18,h-18,35);p.lineWidth=3;p.setLineDash([13,9]);
 p.strokeStyle='#ffdfa7';p.stroke();
 p.textAlign='center';text(p,'见 习 手 记',w/2,664,44,'#fff3c3',600,true);
 text(p,'O R B I T     /     0 1',w/2,704,19,'#ffe5aa');
}),true,true,true);
for(let i=-3;i<=3;i++)mesh(notebook,new T.TorusGeometry(.026,.0034,10,25),brass,-.253,.028,.052*i);
box(notebook,.093,.015,.224,.032,.004,.075,'#efa53f');
const pencil=group('Pen',notebook,.164,.054,.082,-.72);
for(const [z,h,r,c] of [[0,.147,.008,ink],[.073,.018,.008,brass],[-.063,.009,.0089,brass],[-.006,.005,.0093,brass],[-.085,.022,.008,ink]])
 cyl(pencil,0,0,z,r,r,h,c,24).rotation.x=PI/2;
cyl(pencil,0,0,.092,.001,.008,.022,brass).rotation.x=PI/2;
box(pencil,0,.009,-.05,.003,.003,.056,brass);
C.ao(pencil,.004,-.0101,.001,.034,.243,.52,'rect');
// Keep the moving cover and pen out of the static tabletop batch. The page
// is created only on the first return home, then redrawn in place.
for(const prop of [lid,pencil]){
 batchStatic(T,prop);prop.traverse(o=>{o.userData.live=true;o.castShadow=false})
}
let opening=0,page,inside;
function turnTo(id){
 const from=opening,to=id==='journal'?1:0;
 const {lerp,smoothstep}=T.MathUtils;
 return t=>{
  if(from===to)return;
  opening=lerp(from,to,t);
  const f=smoothstep(opening,0,.39);
  pencil.rotation.y=lerp(-.72,.087,f);
  pencil.position.set(lerp(.164,.322,f),lerp(.054,.0065,f)+.068*Math.sin(f*Math.PI),lerp(.082,-.056,f));
  lid.rotation.z=2.557*smoothstep(opening,.32,1)
 }
}
function journalPage({title,arrived,name,edition,count,questions,requests}){
 const sea='#254d46',red='#a34d2f';
 if(!page){
  const paper=tex(1280,960,()=>{});
  page=surface(notebook,.003,.03241,0,.502,.372,paper,true,true);
  page.name='Day_one_page';page.material.side=T.FrontSide;
  const pocket=tex(896,672,(p,w,h)=>{
   p.translate(w,0);p.scale(-1,1);
   p.fillStyle='#5a7757';p.beginPath();p.roundRect(0,0,w,h,32);p.fill();
   p.fillStyle='#395848';p.fillRect(24,365,852,282);
   p.setLineDash([8,8]);p.strokeStyle='#ffde93';p.lineWidth=2;
   p.beginPath();p.roundRect(14,14,w-28,h-28,22);p.stroke();
   p.translate(w*.52,h*.413);p.rotate(-.097);p.fillStyle='#47331842';p.fillRect(-241,-173,514,370);
   p.fillStyle='#fff4d7';p.fillRect(-256,-185,512,374);
   p.fillStyle='#9bcfc2';p.fillRect(-238,-167,476,276);
   p.fillStyle='#ffde88';p.beginPath();p.arc(103,-69,63,0,PI*2);p.fill();
   for(let j=0;j<3;j++){
    p.fillStyle=['#7fafa2','#458178','#24635d'][j];
    p.beginPath();p.moveTo(-238,-34+j*57);p.bezierCurveTo(-65,-109+j*33,26,69-j*24,238,-94+j*64);
    p.lineTo(238,109);p.lineTo(-238,109);p.fill()
   }
   p.fillStyle='#fff9df';p.beginPath();p.moveTo(0,-122);p.lineTo(-73,42);p.lineTo(0,42);p.fill();
   p.fillStyle='#d66b46';p.beginPath();p.moveTo(11,-99);p.lineTo(11,42);p.lineTo(80,42);p.fill();
   p.fillStyle=sea;p.beginPath();p.moveTo(-102,52);p.lineTo(101,52);p.lineTo(68,85);p.lineTo(-70,85);p.fill();
   p.textAlign='center';text(p,'B A Y    /    0 7',0,162,33,sea,600,true);
   p.rotate(.097);p.translate(-w*.52,-h*.413);p.fillStyle='#49664b';
   p.beginPath();p.moveTo(20,420);p.lineTo(876,526);p.lineTo(876,647);p.lineTo(20,647);p.fill();
   p.strokeStyle='#efd598';p.beginPath();p.moveTo(29,431);p.lineTo(864,537);p.stroke()
  });
  inside=surface(lid,.256,-.0063,0,.525,.392,pocket,true,true,true);
  inside.name='South_bay_postcard';inside.material.side=T.BackSide
 }
 const t=page.material.map,p=t.image.getContext('2d');
 p.fillStyle='#fff0d2';p.fillRect(0,0,1280,960);
 const shadow=p.createLinearGradient(0,0,216,0);
 shadow.addColorStop(0,'#803a0f4d');shadow.addColorStop(1,'#803a0f00');
 p.fillStyle=shadow;p.fillRect(0,0,216,960);
 p.fillStyle='#ae693853';p.fillRect(115,43,3,878);
 p.fillStyle='#25725a46';
 for(let y=357;y<=842;y+=120)p.fillRect(148,y,1053,2);
 p.textAlign='left';text(p,'W O R K B O O K       /       0 1',161,107,33,red,600,true);
 text(p,'第一天实习',156,232,99,sea,700,true);
 p.fillStyle=sea;p.font='500 48px "Microsoft YaHei",sans-serif';
 p.fillText(title+'　/　'+name,163,316,840);
 p.save();p.translate(1076,187);p.rotate(.157);p.textAlign='center';
 p.strokeStyle=red;
 for(const r of [111,124]){p.beginPath();p.arc(0,0,r,0,PI*2);p.lineWidth=r===111?3:6;p.stroke()}
 text(p,'见 习',0,-13,57,red,600,true);text(p,'D A Y   1',0,50,36,red,700,true);p.restore();
 const entries=[['08:50','到律所，接下初访任务'],[arrived,'接待来访者，追问 '+questions+' 次'],
  ['17:30','提交第 '+edition+' 稿，摘录 '+count+' 份材料'],['18:00','记下 '+requests+' 项待补材料，回家']];
 entries.forEach(([hour,s],i)=>{
  text(p,hour,166,443+i*120,55,red,600,true);
  text(p,s,369,443+i*120,49,sea,500,true)
 });
 text(p,'O R B I T       /       见 习 手 记',165,921,30,sea,600,true);
 t.needsUpdate=true
}
const journal={notebook,lid,pencil,turnTo,journalPage,get opening(){return opening}};
// Compatibility anchors only. The replacement is a tactile ring of house keys,
// not another card-shaped hotspot.
const badge=group('Career_pass',sill,.383,.74,.095,-.23);
group('Career_reverse',badge);
badge.change=n=>offer.change(n);
Object.defineProperty(badge,'index',{get:()=>offer.index});
const keys=group('House_keys',sill,.444,.74,.107,-.196);
const metal=C.bronze('#e8b662',false),steel=C.bronze('#d8c695',false);
C.ao(keys,.004,-.004,.032,.194,.279,.46);
C.ring(keys,0,.006,0,.036,.004,steel,40);
for(const side of [-1,1]){
 const key=group('Key',keys,-.018*side,.005,.026,-.32*side);
 C.ring(key,0,0,0,.017,.006,metal,24);
 C.block(key,0,0,.054,.017,.008,.078,.002,metal,'z');
 for(const z of [.058,.07,.088])C.block(key,.01,0,z,.009,.006,.009,.002,metal)
}
const fob=group('Room_07',keys,.027,.006,-.059,-.347);
C.board(fob,0,0,0,.064,.012,.089,.016,.003,C.glaze('#236758',false));
C.ring(fob,0,.007,.031,.006,.002,metal,13);
surface(fob,0,.0064,-.011,.05,.048,tex(160,156,p=>{
 p.textAlign='center';text(p,'07',80,116,105,'#ffecae',700,true)
}),true,true,true);
const cup=group('Coffee',sill,.548,.736,-.24,-.095);
C.ao(cup,.016,0,.008,.395,.351,.64);
const porcelain=C.glaze('#fff0d1',false);
C.turn(cup,0,.001,0,[[.064,0],[.072,0,.49],[.079,.003,.63],[.127,.015,.91],[.127,.018,1.06],[.119,.019],
 [.074,.009,.86],[.068,.008,.83],[.054,.008,.56],[.047,.008,.41],[0,.008,.38]],porcelain,48);
C.ring(cup,0,.019,0,.122,.0026,metal,45);
C.turn(cup,0,0,0,[[0,.009],[.048,.009,.42],[.048,.012,.78],[.054,.014,.55],[.061,.041,.81],[.066,.092,.98],[.068,.132,1.07],[.069,.151,.9],
 [.067,.155,1.05],[.062,.153,.91],[.06,.128,.49],[.056,.082,.32],[0,.082]],porcelain,48);
C.ring(cup,0,.147,0,.068,.0018,metal,48);
C.turn(cup,0,0,0,[[.061,.1355,.71],[.059,.1336,1.31],[.052,.133,.94],[.046,.133,.68],[0,.133,1.13]],C.glaze('#692b0e',false),46);
C.ring(cup,0,.134,0,.059,.0011,'#b87037',43);
C.tube(cup,[[-.043,.13377,.03],[-.021,.13377,.047],[.008,.13377,.051]],.0009,porcelain,15,6);
C.tube(cup,[[.062,.121,0],[.099,.12,0],[.113,.098,0],[.099,.061,0],[.057,.038,0]],.008,porcelain,22,8);
const vase=group('Branches',sill,-.704,.861,-.238);
C.ao(vase,0,.002,0,.358,.256,.63);C.ao(sill,-.633,.736,-.218,.614,.481,.6,'rect');
const reading=group('Reading_stack',sill);
for(let i=0;i<3;i++){
 const g=group('Reading',reading,-.607,.758+.041*i,-.222,.192-.133*i);
 const m=C.paint(['#996340','#34544e','#b05239'][i],.67,0,C.pore,'h');
 C.block(g,0,0,0,.282,.041,.258,.006,m);
 C.block(g,.007,0,.003,.28,.032,.249,.003,'#edd0a3');
 for(let j=-2;j<=2;j++)box(g,.008,.005*j,.128,.279,.0007,.0005,'#bd8959');
 for(const x of [-.116,-.104])box(g,x,0,.128,.006,.042,.004,metal)
}
C.turn(vase,0,0,0,[[.069,0,.47],[.072,.007,.64],[.079,.053,.88],[.087,.107,1.01],[.093,.147,.68],[.101,.15,.75],[.102,.176],[.092,.176,.91],[.089,.155,.44]],porcelain,32);
C.ring(vase,0,.131,0,.092,.004,metal);
cyl(vase,0,.167,0,.09,.09,.004,'#705338');
const blade=C.blade(8);
for(let k=0;k<27;k++){
 const a=k*2.4,t=rand(),radius=.016+rand()*.069;
 const stem=group('Sprig',vase,Math.sin(a)*radius,.161,Math.cos(a)*radius,a);
 stem.rotation.x=.19+t*1.231;
 link(stem,[0,0,0],[0,.1,0],.0027,'#7c8f36');
 const green=C.paint(['#98ad42','#678d48','#b2bd48','#486937'][k%4],.76,0,null,'p');
 green.side=T.DoubleSide;green.vertexColors=true;
 mesh(stem,blade,green,0,.069,0,.084+rand()*.033,.102+rand()*.092,.101).rotation.z=rand()*.38-.19
}
return {home,phone,offer,badge,notebook,journal};
};
