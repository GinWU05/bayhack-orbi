// The room, cabinetry, desk and light fittings share the same world, sun and camera as the street.
window.furnishOffice=function(J){
 const {T,group,mesh,box,cyl,surface,link,ball,tex,text,tag,room,wall,shelf,table,props,lights,PI,C,D}=J;
 const {block,board,paint,wood,bronze,glaze,plaster,fabric,turn,tube,ring,ao,blade}=C;
 const {sin,cos,abs,min,max}=Math,r=C.seeded(42937);
 const gold=bronze(),oldGold=bronze('#cb8740'),paleGold=bronze('#ffe189'),green=paint('#15483e',.39,.07,null,'ip');
 const oak=wood('#ebb070'),maple=wood('#e99a5b'),walnut=wood('#cb7846'),sapele=wood('#aa5734'),umber=wood('#743b26');
 const china=glaze('#fff0d6'),porcelain=glaze('#f3e1bb'),bone=plaster('#ffefd4');
 const flat=color=>new T.MeshBasicMaterial({color});
 const lit=flat('#fff7d9'),cream=paint('#fff0cc');
 const spindle=(p,x,y,z,shape,m,n=24)=>turn(p,x,y,z,shape,m,n);
 const ridge=(g,x,y,z,w,h,t,m)=>{
  for(const s of [-1,1]){
   block(g,x,y+s*(h-t)/2,z,w,t,t,t*.32,m);
   block(g,x+s*(w-t)/2,y,z,t,h-t,t,t*.32,m,'y')
  }
 };
 function pull(g,x,y,z,d=.14,k=1){
  const a=group('Bail',g,x,y,z);a.scale.setScalar(k);
  ao(a,.007,-.036,.005,d*1.83,.061,.49,'oval',false);
  for(const s of [-1,1]){
   cyl(a,s*d*.5,0,.006,.018,.02,.012,oldGold,16).rotation.x=PI*.5;
   ball(a,s*d*.5,0,.022,.013,.013,.018,paleGold);
   ring(a,s*d*.5,0,.013,.014,.0027,gold,14,'front')
  }
  tube(a,[[-d/2,0,.023],[-d/2,-.019,.037],[-d*.37,-.027,.043],[0,-.028,.044],
     [d*.37,-.027,.043],[d*.5,-.019,.037],[d*.5,0,.023]],.0065,gold,16);
  cyl(a,0,-.028,.044,.009,.009,d*.59,gold,16).rotation.z=PI/2;
  for(const s of [-1,1])cyl(a,s*d*.295,-.028,.044,.011,.011,.008,paleGold,12).rotation.z=PI/2
 }
 function knob(g,x,y,z){
  cyl(g,x,y,z+.004,.014,.021,.01,oldGold,16).rotation.x=PI/2;
  ball(g,x,y,z+.023,.018,.018,.017,gold)
 }
 function casting(g,x,y,z,d,clay=china){
  const base=group('Stoneware',g,x,y,z);base.scale.setScalar(d);
  spindle(base,0,0,0,[[0,0],[.077,0,.48],[.082,.012,.75],[.086,.09],[.081,.118,.96],[.05,.15,.84],[.045,.16],[.045,.196],[.035,.20],[.032,.158]],clay,22);
  cyl(base,0,.2,0,.047,.051,.015,gold,22)
 }
 // One texture and one double-sided leaf batch for the two pots.
 const veins=tex(128,256,(p,w,h)=>{
  const g=p.createLinearGradient(0,h,0,0);
  g.addColorStop(0,'#b4c080');g.addColorStop(.55,'#f5fcd2');g.addColorStop(1,'#fffbe0');
  p.fillStyle=g;p.fillRect(0,0,w,h);
  for(let i=0;i<9;i++)for(let s of [-1,1]){
   const y=252-i*26;
   p.beginPath();p.moveTo(64,y);p.quadraticCurveTo(64+50*s,y-29,64+68*s,y-64);
   p.lineWidth=1.7;p.strokeStyle='#fcff9c9e';p.stroke()
  }
  p.beginPath();p.moveTo(64,255);p.lineTo(64,0);
  p.lineWidth=3;p.strokeStyle='#ffffaa';p.stroke()
 });
 function houseplant(g,x,y,z,scale){
  const pot=group('Porcelain_planter',g,x,y,z);pot.scale.setScalar(scale);
  ao(pot,0,.001,0,.386,.336,.51);
  turn(pot,0,0,0,[[0,0],[.054,0,.32],[.058,.006,.48],[.058,.012,.78],[.064,.016,.68],[.088,.076,.99],
    [.094,.131,.87],[.095,.145,.7],[.094,.151,1.1],[.089,.154,.95],[.083,.151,.71],[.082,.123,.34]],china);
  ring(pot,0,.148,0,.093,.0023,oldGold);cyl(pot,0,.132,0,.086,.08,.011,'#45291e');

  const geometry=blade(7,true);
  for(let i=0;i<31;i++){
   const a=i*2.3992,t=i/31,rad=.031+.109*t+r()*.049;
   const x1=cos(a),z1=sin(a),h=.318-.095*t+r()*.074;
   const end=[rad*x1*.728,h,rad*z1*.728];
   tube(pot,[[.009*x1,.137,.009*z1],[.017*x1,.193,.018*z1],end],.0036,'#65812f',5,4);
   const m=paint(['#599745','#a7cd40','#4a913e','#95b332','#3e8034'][i%5],.55,0,veins);
   m.vertexColors=true;m.side=T.DoubleSide;
   const o=mesh(pot,geometry,m,...end,.083+r()*.049,.131+r()*.09,.138);
   o.rotation.set(.252+t*1.142+(r()-.5)*.786,PI/2-a,(r()-.5)*.828,'YXZ')
  }
 }
 // The joints and occlusion are part of the material. No screen-space darkening filter.
 const planks=tex(1536,1536,(p,w,h)=>{
  p.fillStyle='#633522';p.fillRect(0,0,w,h);
  for(let i=0;i<26;i++){
   const y=h*i/26,h1=h/26,dx=i%3*187;
   for(let j=-1;j<3;j++){
    const x=j*567+dx;
    p.drawImage(C.grain.image,0,Math.floor(r()*390),1024,96,x,y,566,h1-1.2);
    p.fillStyle='rgba(94,42,21,'+(.025+r()*.105)+')';p.fillRect(x,y,566,h1-1);
    p.fillStyle='#fff3c88a';p.fillRect(x+2,y+1,564,1.15)
   }
  }
  const grad=p.createRadialGradient(w*.46,h*.56,248,w*.5,h*.5,958);
  grad.addColorStop(0,'#4b190700');grad.addColorStop(.7,'#4815081b');grad.addColorStop(1,'#37110298');
  p.fillStyle=grad;p.fillRect(0,0,w,h)
 });
 box(wall,0,-.035,-.065,5.946,.087,6.04,umber).renderOrder=2;
 surface(wall,0,.012,-.07,5.904,5.94,planks).material=paint('#e49a66',.58,0,planks,'ip');
 box(wall,.86,1.38,-2.84,4.05,2.76,.1,plaster('#efcd9e'));
 box(wall,2.9,1.38,0,.1,2.76,5.65,plaster('#ffebd4'));
 box(wall,-2.85,.31,0,.1,.62,5.8,'#dcb996');
 box(wall,-2.85,2.711,0,.1,.17,5.79,oak);
 // Lower wall panels, dado cap, rails and cove.
 for(const side of [-1,1]){
  const x=side*2.791;
  box(wall,x,.32,-.04,.052,.643,5.619,sapele);
  for(let i=0;i<23;i++)block(wall,x-side*.029,.319,-2.696+i*.242,.027,.50,.239,.005,walnut,'y');
  for(const [y,h,w,c] of [[.054,.092,.087,umber],[.113,.038,.081,sapele],[.58,.04,.083,sapele],
   [.613,.044,.121,side<0?green:gold],[.644,.032,.133,side<0?green:oak],[2.652,.113,.171,walnut],
   [2.589,.041,.127,sapele]]){
    block(wall,x-side*.025,y,-.05,w,h,5.61,.007,c,'z')
   }
 }
 // Deep west jambs and two panes of the rear window. The exterior is real, not a photo.
 for(let i=-3;i<=3;i++){
  block(wall,-2.811,1.646,i*.931,.108,2.058,.062,.005,green,'y');
  block(wall,-2.765,1.644,i*.931-.024,.033,2.032,.017,.003,glaze('#42766b'),'y');
  block(wall,-2.785,.672,i*.931,.129,.055,.093,.006,green)
 }
 block(wall,-2.792,.676,0,.166,.045,5.63,.011,green,'z');
 block(wall,-2.793,2.596,0,.129,.079,5.63,.009,green,'z');
 for(const x of [-2.78,-1.98,-1.17]){
  block(wall,x,1.648,-2.755,.085,2.116,.102,.007,walnut,'y');
  block(wall,x+.029,1.65,-2.711,.017,2.004,.048,.004,oak,'y')
 }
 // A stepped head jamb closes the top of the blind. Its cords pass
 // through the full slat stack. No open strip of sky above the case.
 block(wall,-2.009,2.674,-2.701,1.71,.168,.142,.011,sapele);
 block(wall,-2.009,2.586,-2.616,1.726,.067,.153,.007,walnut);
 block(wall,-2.009,2.623,-2.521,1.742,.036,.055,.007,maple);
 block(wall,-2.023,.858,-2.615,1.68,.08,.364,.019,oak);
 block(wall,-2.023,.422,-2.751,1.668,.799,.076,.004,walnut,'y');
 for(let i=0;i<6;i++){
  const b=block(wall,-2.009,2.021+i*.106,-2.611,1.685,.024,.138,.006,maple,'x',2);
  b.rotation.x=.434;
  block(wall,-2.009,1.985+i*.106,-2.55,1.681,.011,.013,.003,sapele)
 }
 for(let x of [-2.609,-1.445])for(let z of [-2.539,-2.697])cyl(wall,x,2.31,z,.003,.003,.732,cream,7);
 link(wall,[-1.268,2.592,-2.502],[-1.268,1.644,-2.502],.0028,cream);
 spindle(wall,-1.268,1.603,-2.502,[[0,0],[.014,.006],[.009,.042],[0,.043]],oldGold,12);
 // The cabinet is exactly behind the chair. Keep every material anchor on the desk untouched.
 const pine=paint('#255142',.53),flute=paint('#102f26',.56);
 box(shelf,-.03,1.428,-2.731,2.347,2.718,.117,flute);
 for(let i=0;i<28;i++){
  const x=-1.169+i*.08195;
  block(shelf,x,1.742,-2.625,.0755,1.814,.064,.008,i%4===0?paint('#1e493a',.54):pine,'y',2);
  box(shelf,x-.028,1.742,-2.591,.0025,1.81,.003,paint('#386453',.45))
 }
 // A real scale (rod, two suspended cups, rims and six stays).
 const seal=group('Balance_of_justice',shelf,.237,1.956,-2.531);
 seal.scale.setScalar(1.085);
 // Feather the contact of the centre standard, bar and suspended brass dishes.
 ao(shelf,.242,1.92,-2.575,.102,.575,.62,'rect',false);
 ao(shelf,.251,2.06,-2.574,.67,.078,.66,'rect',false);
 for(const s of [-1,1])ao(shelf,.253+s*.204,1.756,-2.577,.296,.121,.71,'oval',false);
 spindle(seal,0,-.227,0,[[0,0],[.054,0],[.058,.011],[.036,.018],[.027,.032],[.013,.041],[.013,.402],[.025,.413],[.012,.43],[0,.455]],gold);
 for(const k of [-1,1]){
  const x=k*.188;
  link(seal,[0,.129,0],[x,.113,0],.008,paleGold);
  ball(seal,x,.113,0,.021,.021,.021,gold);
  for(const a of [0,2.0944,4.1888])link(seal,[x,.117,0],[x+.087*cos(a),-.106,.087*sin(a)],.0027,gold);
  spindle(seal,x,-.166,0,[[0,0],[.034,.007],[.069,.028],[.094,.058],[.091,.064],[.085,.063],[.06,.037],[0,.011]],gold);
  ring(seal,x,-.103,0,.091,.005,paleGold)
 }
 ball(seal,0,.129,.002,.025,.024,.023,paleGold);
 // A wall washer, not a halo around the figure.
 const wash=tex(256,256,(p)=>{
  const a=p.createRadialGradient(128,58,0,128,63,148);
  a.addColorStop(0,'#ffe19863');a.addColorStop(.59,'#f4d37524');a.addColorStop(1,'#ffd58300');p.fillStyle=a;p.fillRect(0,0,256,256)
 });
 surface(shelf,.20,2.04,-2.585,1.53,1.29,wash,false,true,true);
 block(shelf,.041,.441,-2.437,5.461,.809,.51,.018,umber);
 block(shelf,-2.409,.463,-2.165,.41,.622,.056,.012,walnut,'y');
 ridge(shelf,-2.409,.465,-2.128,.369,.576,.012,maple);knob(shelf,-2.295,.461,-2.11);
 block(shelf,.041,.078,-2.406,5.461,.119,.468,.01,sapele);
 block(shelf,.041,.873,-2.411,5.566,.097,.592,.021,maple,'x',2);
 block(shelf,.041,.805,-2.166,5.512,.037,.086,.01,walnut);
 for(let i=0;i<9;i++){
  const x=-1.924+i*.553;
  if(i===3||i===4||i===5){
   for(let j=0;j<3;j++){
    const y=.233+j*.221;
    block(shelf,x,y,-2.16,.534,.208,.057,.009,walnut);
    ridge(shelf,x,y,-2.132,.468,.156,.007,sapele);
    pull(shelf,x,y+.011,-2.123,.148,.77)
   }
  }else{
   block(shelf,x,.457,-2.165,.534,.662,.058,.01,walnut,'y');
   block(shelf,x,.457,-2.132,.448,.574,.012,.005,sapele,'y');
   ridge(shelf,x,.457,-2.12,.456,.586,.011,maple);
   knob(shelf,x+(i%2?-.175:.175),.442,-2.114)
  }
 }
 const muted=['#75271a','#183646','#365342','#e4d3b3','#912f1b','#16352d','#f0dfbb','#1b3746'];
 const bindings=muted.map(c=>paint(c,.66));
 const back=tex(128,128,(p,w,h)=>{
  const grad=p.createLinearGradient(0,0,0,h);
  for(const [s,c] of [[0,'#30180f'],[.18,'#673720'],[.64,'#945734'],[1,'#4c2617']])grad.addColorStop(s,c);
  p.fillStyle=grad;p.fillRect(0,0,w,h)
 });
 function cubby(x,y,w,id){
  const s=group('Library_bay',shelf,x,y,-2.439);
  box(s,0,.195,-.16,w,.402,.046,paint('#fff5e7',.87,0,back));
  if([2,5,8].includes(id)){
   const z=.066;
   for(let i=0;i<(id===5?1:2);i++){
    const yy=.083+i*.147;
    block(s,-.135,yy,z,.427,.136,.258,.009,paint(i?'#ddbd8c':'#ebd7b5'));
    block(s,-.135,yy+.053,z,.436,.037,.267,.005,paint(i?'#cf9862':'#d9b582'));
    block(s,-.135,yy-.012,z+.132,.104,.047,.006,.003,oldGold);
    box(s,-.135,yy-.012,z+.1357,.075,.025,.003,cream)
   }
   casting(s,.215,0,.077,id===5?1.59:1.43,id===5?porcelain:china);return
  }
  let a=-w/2+.019,num=0;
  const space=(id===6||id===9)?.157:.005;
  while(a<w/2-.065-space){
   const bw=min(w/2-space-a-.003,(id>9?.085:.089)+r()*.057),h=.237+r()*.103,z=.064+r()*.026;
   if(bw<.04)break;
   const bx=a+bw/2,ix=(Math.floor(num/3)+id*2+(r()<.16?2:0))%bindings.length;
   const body=bindings[ix],ed=ix===3||ix===6?umber:gold;
   block(s,bx,h/2+.003,z,bw-.004,h,.239,.006,body,'y');
   box(s,bx,h+.003,z-.006,bw-.018,.005,.199,cream);
   const front=z+.123;
   for(const h1 of [h-.021,.029])box(s,bx,h1,front,bw-.014,.005,.003,ed);
   if(id<=9){
    block(s,bx,h*.674,front,bw*.63,.062,.005,.002,ed);
    box(s,bx,h*.674,front+.004,bw*.49,.045,.004,cream);
    for(let j=-1;j<=1;j++)box(s,bx,h*.674+.009*j,front+.0065,bw*(j?.28:.37),.002,.001,umber);
    cyl(s,bx,.069,front,.008,.008,.005,ed,10).rotation.x=PI/2
   }else box(s,bx,h*.67,front,bw-.012,.012,.004,ed);
   a+=bw;num++
  }
 }
 for(const x of [1.102,1.936,2.778]){
  block(shelf,x,1.790,-2.456,.074,1.773,.441,.011,walnut,'y');
  block(shelf,x,1.794,-2.226,.059,1.754,.026,.009,maple,'y')
 }
 for(let i=0;i<4;i++){
  const y=.924+i*.431;
  for(let j=0;j<2;j++)cubby(1.52+j*.839,y,.76,2*i+j);
  block(shelf,1.936,y+.412,-2.434,1.73,.047,.425,.009,maple);
  ao(shelf,1.94,y+.365,-2.216,1.906,.115,.28,'sharp',false);
  block(shelf,1.936,y+.39,-2.227,1.705,.014,.021,.004,walnut)
 }
 block(shelf,-1.16,1.533,-2.449,.046,1.24,.416,.007,walnut,'y');
 block(shelf,-.618,1.533,-2.446, .06,1.232,.412,.011,maple,'y');
 for(let i=0;i<3;i++){
  const y=.921+i*.399;
  if(i)block(shelf,-.884,y-.01,-2.434,.515,.031,.401,.007,maple);
  cubby(-.893,y+.006,.471,11+i)
 }
 houseplant(shelf,-1.766,.922,-2.395,1.592);
 houseplant(shelf,.823,.922,-2.399,1.008);
 // Woven rug and the green hide desk blotter share a stitched border, not a floating plane.
 function textile(w,h,mat,c,radius,thickness){
  return tex(w,h,(p,W,H)=>{
   p.fillStyle=p.createPattern(mat.image,'repeat');p.fillRect(0,0,W,H);
   p.globalCompositeOperation='multiply';p.fillStyle=c;p.fillRect(0,0,W,H);
   p.globalCompositeOperation='source-over';
   for(const [inset,width,col] of [[6,4,'#0d291e9c'],[10,2,'#c9ab7779'],[18,thickness,'#ddbf84']]){
    p.lineWidth=width;p.strokeStyle=col;
    p.beginPath();p.roundRect(inset,inset,W-2*inset,H-2*inset,radius-inset*.5);p.stroke()
   }
   p.setLineDash([5,4]);p.strokeStyle='#f8d190';p.lineWidth=1.65;
   p.beginPath();p.roundRect(25,25,W-50,H-50,radius-10);p.stroke()
  })
 }
 const rug=textile(1536,960,C.flax,'#508574',18,9);
 const rg=rug.image.getContext('2d');
 rg.save();rg.translate(768,523);rg.scale(1,.75);
 const fade=rg.createRadialGradient(0,0,7,0,0,691);
 fade.addColorStop(0,'#2714076d');fade.addColorStop(.57,'#21170e44');fade.addColorStop(1,'#2b210d00');
 rg.fillStyle=fade;rg.fillRect(-768,-826,1536,1652);rg.restore();
 board(table,0,.018,-.144,3.142,.012,1.871,.027,.003,paint('#fffdf0',.89,0,rug),'Carpet');
 const chair=group('Visitor_chair',room,-.05,0,-.99,.05);
 ao(chair,0,.025,0,1.08,.99,.49);
 board(chair,0,.459,0,.57,.076,.49,.068,.019,sapele);
 board(chair,0,.512,0,.554,.062,.47,.056,.03,fabric('#426959'));
 for(const dx of [-1,1]){
  for(const dz of [-1,1]){
   const x=.259*dx,z=.195*dz;
   const leg=block(chair,x,.237,z,.042,.441,.047,.006,umber,'y');
   leg.rotation.x=-dz*.052;leg.rotation.z=dx*.081
  }
  link(chair,[dx*.25,.42,-.145],[dx*.25,.712,-.205],.016,'#613829');
  link(chair,[dx*.25,.46,.15],[dx*.25,.68,.153],.016,'#613829');
  block(chair,dx*.253,.695,-.017,.052,.045,.401,.018,sapele,'z',2)
 }
 const pad=group('Back',chair,0,.816,-.215);pad.rotation.x=-.134;
 block(pad,0,0,0,.574,.526,.078,.032,umber,'y',3);
 block(pad,0,.005,.035,.562,.518,.069,.032,fabric('#376053'),'x',3);
 for(let i=-3;i<=3;i++)box(pad,i*.062,.009,.0704,.0015,.435,.001,'#3c5e4b');
 for(let x of [-.233,.233])for(let y of [-.18,.18])ball(pad,x,y,.069,.006,.006,.004,gold);
 // Desk: 760 mm top datum shared with navigation, material slots and the page lift solver.
 board(table,0,.709,0,2.319,.102,1.24,.116,.033,wood('#d8854e'),'Ogee_top');
 board(table,0,.656,0,2.23,.028,1.146,.069,.012,walnut);
 const lip=tex(1536,768,(p,w,h)=>{
  p.lineWidth=2.15;p.strokeStyle='#63321968';
  p.beginPath();p.roundRect(46,45,w-92,h-90,40);p.stroke();
  p.lineWidth=1.38;p.strokeStyle='#ffce9088';
  p.beginPath();p.roundRect(48,47,w-96,h-94,39);p.stroke()
 });
 surface(table,0,.76018,0,2.306,1.218,lip,true,true,true);
 for(const side of [-1,1]){
  for(const facing of [-1,1]){
   const x=side*.953,z=facing*.449;
   const leg=block(table,x,.333,z,.129,.624,.135,.014,walnut,'y',2);
   leg.rotation.z=side*.013;
   block(table,x,.06,z,.117,.07,.124,.011,sapele);
   block(table,x,.093,z,.126,.012,.137,.004,oldGold);
   block(table,x,.366,z,.138,.038,.152,.008,sapele);
   // Rounded inner edge of the four little knees beneath the apron.
   const path=new T.Shape();
   path.moveTo(0,0);path.lineTo(.152,0);path.quadraticCurveTo(.035,-.028,0,-.163);path.lineTo(0,0);
   const knee=mesh(table,new T.ExtrudeGeometry(path,{depth:.073,steps:1,curveSegments:7,
     bevelSegments:2,bevelThickness:.005,bevelSize:.005}),sapele,x-side*.043,.376,z+side*.0365);
   knee.rotation.y=side===-1?0:PI;
   ao(table,x,.0248,z,.43,.397,.67);
   ao(table,x,.0251,z,.179,.20,.66,'sharp')
  }
  block(table,side*.974,.514,0,.073,.249,.939,.008,walnut,'z');
  block(table,side*.964,.385,0,.095,.041,1.028,.011,sapele,'z')
 }
 block(table,0,.52,0,1.832,.267,1.01,.012,umber);
 block(table,0,.38,.472,1.89,.069,.109,.008,walnut);
 for(let i=-1;i<=1;i++){
  const x=i*.601;
  block(table,x,.527,.512,.583,.196,.057,.008,walnut);
  block(table,x,.528,.542,.524,.149,.014,.005,wood('#c77b47'));
  ridge(table,x,.528,.548,.535,.158,.009,sapele);
  ridge(table,x,.528,.552,.514,.137,.004,maple);
  pull(table,x,.541,.556,.128,1.09)
 }
 // Scuffed leather and edge-threading follow the rounded shape all the way round.
 const hide=textile(1536,688,C.pore,'#284e40',42,1.6);
 ao(table,.065,.7605,.13,1.745,.795,.36,'sharp');
 board(table,.065,.764,.13,1.49,.005,.665,.042,.0015,paint('#fdfff4',.53,0,hide,'ip'),'Stitched_blotter');
 const brassParts=group('Brass_and_books',props);
 // Layered art-glass shade, rolled bead and lathed foot. The original switch still owns its spring.
 const lamp=group('Bankers_lamp',props,-.747,.76,-.276,.125);
 ao(lamp,.012,.00074,.006,.50,.452,.68);ao(lamp,0,.0009,0,.354,.369,.95);
 spindle(lamp,0,0,0,[[0,.001],[.108,.001],[.117,.005],[.119,.014],[.117,.017],[.111,.018],[.111,.025],
  [.105,.029],[.104,.033],[.099,.038],[.086,.042],[.076,.048],[.058,.057],[.044,.07],[.037,.083],
  [.034,.098],[.025,.106],[.02,.116],[.017,.129],[.014,.346],[.022,.351],[.021,.364],[.016,.369],
  [.016,.391],[.024,.398],[.021,.414],[0,.417]],bronze('#e6a041'),48);
 for(const [y,rad] of [[.015,.115],[.029,.107],[.044,.083],[.085,.036],[.107,.027],[.125,.022],[.351,.023],[.367,.022],[.395,.022]]){
  ring(lamp,0,y,0,rad,.003,y>.13?paleGold:oldGold)
 }
 for(const s of [-1,1]){
  tube(lamp,[[0,.387,0],[s*.087,.403,.005],[s*.151,.422,.016],[s*.172,.448,.046],[s*.172,.46,.089]],.008,gold,21,10);
  for(const [x,w,rad,m] of [[.162,.036,.023,oldGold],[.177,.009,.019,paleGold],[.188,.018,.013,gold]]){
   cyl(lamp,s*x,.459,.089,rad,rad,w,m,24).rotation.z=PI/2
  }
  ball(lamp,s*.198,.459,.089,.008,.012,.012,paleGold)
 }
 function shell(inner){
  const geo=new T.BufferGeometry(),p=[],idx=[],uv=[],nx=18,nt=32;
  for(let i=0;i<=nx;i++){
   const u=i/nx,xx=.321*(u-.5),f=max(0,(abs(xx)-.135)/.0255);
   const radius=.09-.013*f*f-(inner?.005:0);
   for(let j=0;j<=nt;j++){
    const theta=(j/nt-.5)*3.49;
    p.push(xx,radius*cos(theta),radius*sin(theta));uv.push(u,j/nt);
    if(i&&j){
     const q=(nt+1)*i+j,a=q-nt-2,b=q-nt-1;
     if(inner)idx.push(a,q-1,b,b,q-1,q);else idx.push(a,b,q-1,b,q,q-1)
    }
   }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  const m=inner?paint('#ffe9af',.38,0,null,'ip'):glaze('#116938').clone();
  if(!inner)C.finish(m,'ip');
  const o=mesh(lamp,geo,m,0,.456,.089,1,1,1,inner?'Opal_lining':'Jade_glass');
  o.userData.live=!inner;return o
 }
 const shade=shell(false);shell(true);
 for(const side of [-1,1]){
  const m=paint('#237c47',.31,.05,null,'ip');m.side=T.DoubleSide;
  const e=mesh(lamp,new T.CircleGeometry(.078,32,-.18,PI+.36),m,side*.1598,.456,.089);
  e.rotation.y=PI/2;
  const rail=tube(lamp,[[-.16,.442,.089+side*.076],[-.142,.44,.089+side*.088],
   [0,.44,.089+side*.089],[.142,.44,.089+side*.088],[.16,.442,.089+side*.076]],.0027,oldGold,18);
  rail.castShadow=false
 }
 const lighttube=cyl(lamp,0,.442,.089,.017,.017,.229,flat('#fff7c6'));
 lighttube.rotation.z=PI/2;lighttube.userData.live=true;
 const bulb=new T.PointLight(0xffbf64,.104,.858,2);
 bulb.position.set(-.718,1.172,-.187);lights.add(bulb);
 lamp.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});
 const glow=tex(128,128,(p)=>{
  const a=p.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'#fffcbea1');
  a.addColorStop(.22,'#ffc44a41');a.addColorStop(1,'#e79c1000');p.fillStyle=a;p.fillRect(0,0,128,128)
 });
 const halo=surface(lamp,0,.44,.176,.256,.124,glow,false,true,true);halo.name='Amber_glow';halo.renderOrder=3;
 halo.material.blending=T.AdditiveBlending;
 const pool=surface(lamp,0,.0007,.019,.65,.348,glow,true,true,true);pool.name='Pool';pool.material.blending=T.AdditiveBlending;
 // Porcelain service with a rolled rim, foot, reflected meniscus and proper void in the handle.
 const cup=group('Tea',brassParts,-.421,.761,-.358,-.21);
 ao(cup,.008,.0004,.004,.325,.294,.72);
 spindle(cup,0,0,0,[[0,.001],[.056,.001,.4],[.078,.005,.71],[.093,.014,.95],[.092,.018],[.087,.019,.97],
  [.071,.0134,.87],[.058,.011,.78],[.047,.0098,.62],[.035,.009,.38],[.03,.009,.26],[0,.009,.26]],china,40);
 ring(cup,0,.017,0,.092,.0016,gold,38);
 spindle(cup,0,0,0,[[0,.009,.41],[.03,.009,.39],[.033,.014,.86],[.031,.019,.6],[.042,.033,.72],[.048,.051,.89],[.053,.085,1.07],[.054,.104,.91],
  [.052,.108,1.07],[.049,.108],[.047,.105,.74],[.046,.08,.37],[.039,.035,.24],[0,.024]],china,48);
 ring(cup,0,.106,0,.052,.00175,paleGold,44);
 tube(cup,[[-.047,.086,0],[-.071,.092,0],[-.083,.072,0],[-.071,.051,0],[-.043,.042,0]],.0063,china,20);
 spindle(cup,0,0,0,[[.047,.096,.49],[.0457,.0951,1.29],[.043,.0948,.96],[.038,.0948,.72],[0,.0948,1.21]],glaze('#652b15'),48);
 ring(cup,0,.0952,0,.0454,.00078,glaze('#ad5d27'),44);
 tube(cup,[[-.032,.0953,.025],[-.018,.0953,.037],[.003,.0953,.0408]],.00069,cream,12,5);
 tube(cup,[[.01,.0953,.0397],[.013,.0953,.0389],[.017,.0953,.0374]],.00055,cream,5,5);
 // Pen has its original centre and travel channel for two-material comparison.
 const pen=group('Fountain_pen',props,.105,.773,.203,-.19);
 ao(pen,.002,-.00615,.001,.031,.239,.56,'sharp');
 const penBody=glaze('#173837');
 spindle(pen,0,0,0,[[0,-.083],[.005,-.081],[.0066,-.076],[.0066,-.042],[.0059,-.037],[.0056,.058],[.0044,.073],[0,.074]],penBody).rotation.x=PI*.5;
 for(let z of [-.076,-.047,-.043,.052,.07])cyl(pen,0,0,z,.00675,.00675,.0026,gold,20).rotation.x=PI*.5;
 cyl(pen,0,0,.08,.00045,.005,.017,paleGold,18).rotation.x=PI/2;
 block(pen,0,.0069,-.057,.003,.002,.036,.0008,gold);
 // Pressed page signatures, rolled spines and gold tooling.
 for(let i=0;i<3;i++){
  const f=group('Reference_book',brassParts,-.888,.761+i*.038,.212,[.102,-.053,.059][i]);
  if(!i)ao(f,0,.0003,0,.331,.384,.58,'sharp');
  const m=paint(i===0?'#792d21':i===1?'#603623':'#25493b',.42,.02,C.pore,'ip');
  board(f,0,.003,0,.219,.006,.272,.009,.002,m);
  block(f,.004,.019,0,.203,.026,.261,.002,paint('#f6dfa8'));
  for(let n=0;n<3;n++)box(f,.004,.013+n*.006,0,.204,.0006,.262,'#d4ae74');
  board(f,0,.035,0,.219,.006,.272,.009,.002,m);
  block(f,0,.019,.131,.222,.037,.026,.012,m,'x',3);
  for(const x of [-.084,-.075,.072,.081])block(f,x,.019,.132,.0028,.0375,.026,.0012,gold);
  if(i===2)surface(f,0,.0387,0,.162,.042,tag(D.group+'实务',640,154),true,true,true)
 }
 batchStatic(T,brassParts);batchStatic(T,pen);batchStatic(T,table);
 return {lamp,shade,lighttube,bulb,halo,pool}
};
