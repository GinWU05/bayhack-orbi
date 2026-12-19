// Stylised metre-scale people. Each rig has a weighted silhouette, separate head,
// brows, pupils, mouth, wrists and sleeves. Roots are cached per speaking role.
window.makeColleague=function(J,key){
 const {T,group,mesh,ball,link,box,cyl,C,PI,room}=J;
 const [name,role,cut,suit,hair,accent,specs]=ROTATION.cast[key];
 const warm=['owner','chen','cutter','xu'].includes(key),feminine=['bun','bob','knot','tail'].includes(cut);
 const skin=warm?'#f0b184':'#ffcc9f',cheek=warm?'#e78864':'#f39a7e';
 const cloth='#fff3dd',ink='#3b2424',metal='#e6b368';
 const mix=(col,other,amt)=>'#'+new T.Color(col).lerp(new T.Color(other),amt).getHexString();
 const dark=mix(suit,'#201c26',.48),lapel=mix(suit,'#f3d5ab',.081),strand=mix(hair,'#e7aa73',.095);
 const actor=group('NPC_'+key,room),base=group('Seated_'+key,actor);
 const mobile=key==='owner'||key==='against';
 const seated=mobile?group('At_the_table',actor):base;
 const stood=mobile?group('In_the_corridor',actor):null;
 let upright=false;
 actor.userData.identity=name;actor.userData.positionTitle=role;
 const head=group('Gaze_'+key,actor,0,1.074,.032);
 const face=group('Face_'+key,head,0,.197,0);
 const eyes=group('Blink_'+key,head,0,.178,.166);
 const brows=group('Brows_'+key,head,0,.229,.162);
 const lips=group('Mouth_'+key,head,0,.107,.175);
 const neutral=new T.MeshLambertMaterial({color:'#fff4ce',emissive:'#ffe7b8',emissiveIntensity:.53});
 const shirt=key==='xu'||key==='cutter'||key==='guide';
 const senior=['owner','huang','chen','judge','cfo'].includes(key);
 const broad=['owner','chen','peer'].includes(key),angular=['against','zhou','lead'].includes(key);
 head.scale.set(broad?1.059:angular?.946:1,senior?.973:angular?1.067:1,1);
 const tube=(o,pts,r,color)=>mesh(o,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),Math.max(7,pts.length*3),r,7,false),color,0,0,0);
 const egg=(o,x,y,z,w,h,d,m,roll=0)=>{
  const p=ball(o,x,y,z,w,h,d,m);p.rotation.z=roll;return p
 };
 function shape(parent,rows,m){
  const verts=[],ix=[],n=32;
  for(const [j,[y,w,d,z=0]] of rows.entries()){
   for(let k=0;k<n;k++){
    const t=k*2*PI/n;
    verts.push(Math.sin(t)*w,y,z+Math.cos(t)*d);
    const a=j*n+k,b=j*n+(k+1)%n;
    if(j)ix.push(a-n,b-n,a,a,b-n,b)
   }
  }
  const g=new T.BufferGeometry();g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
  return mesh(parent,g,m,0,0,0)
 }
 function patch(o,pts,m){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));
  const ix=T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p[0],p[1])),[]).flat();
  geo.setIndex(ix);geo.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({color:m,side:T.DoubleSide});return mesh(o,geo,mat,0,0,0)
 }
 function curl(p,q,r,start,width,depth,m){
  const curve=new T.CubicBezierCurve3(...[p,q,r,start].map(v=>new T.Vector3(...v)));
  const g=new T.TubeGeometry(curve,17,1,10,false),v=g.attributes.position,tmp=new T.Vector3();
  for(let i=0;i<v.count;i++){
   const a=Math.floor(i/11)/17,c=curve.getPointAt(a);
   const t=Math.pow(Math.max(.0002,Math.sin(a*PI)),.62);
   tmp.fromBufferAttribute(v,i).sub(c);
   v.setXYZ(i,c.x+tmp.x*t*width,c.y+tmp.y*t*width,c.z+tmp.z*t*depth)
  }
  g.computeVertexNormals();mesh(face,g,m,0,0,0)
 }
 // Tailored jacket with a separate shirt inset, roll line, button and sleeve seam.
 const wide=key==='chen'?1.14:key==='owner'?1.075:key==='xu'?.923:1;
 shape(base,[[.543,.143,.116],[.64,.191*wide,.13],[.81,.185*wide,.136],[.909,.208*wide,.145],
  [.963,.225*wide,.134],[.994,.212,.117],[1.023,.14,.091],[1.042,.084,.076],[1.042,0,0]],suit);
 cyl(base,0,1.056,.018,.078,.071,.172,skin,24);
 egg(base,0,1.032,.017,.104,.037,.089,cloth);
 patch(base,[[-.08,1.03,.126],[.08,1.03,.126],[.057,.937,.156],[0,.782,.156],[-.057,.937,.156]],cloth);
 for(const a of [-1,1]){
  const x=a*wide;
  patch(base,[[a*.076,1.033,.134],[x*.168,.983,.116],[x*.126,.94,.144],[x*.152,.926,.139],
             [a*.001,.762,.16],[a*.061,.917,.162]],lapel);
  patch(base,[[a*.076,1.04,.114],[a*.08,1.006,.154],[a*.034,.946,.17],[0,1.001,.16]],'#fff5e5');
  tube(base,[[x*.126,.94,.145],[x*.152,.926,.141],[x*.002,.764,.161]],.0019,dark);
  // Knees and shoes stay under the table, even when looking from the sides.
  link(seated,[a*.089,.571,0],[a*.099,.539,.298],.086,dark);
  egg(seated,a*.099,.53,.29,.084,.088,.092,dark);
  link(seated,[a*.1,.52,.284],[a*.108,.119,.246],.065,dark);
  egg(seated,a*.109,.071,.304,.077,.06,.139,'#3f302e');
  if(stood){
   link(stood,[a*.074,.578,0],[a*.108,-.193,.03],.076,dark);
   egg(stood,a*.109,-.239,.067,.082,.066,.142,'#44312a')
  }
 }
 if(!feminine&&!shirt){
  egg(base,0,.977,.162,.029,.029,.011,accent);
  patch(base,[[0,.978,.163],[.029,.884,.165],[0,.815,.166],[-.03,.884,.164]],accent);
  if(key==='zhou'||key==='chen'){
   for(let j=0;j<3;j++){
    const y=.933-j*.029;
    tube(base,[[-.011,y-.007,.167],[0,y,.167],[.011,y+.007,.167]],.0029,'#efd694')
   }
  }
 }else if(shirt){
  tube(base,[[-.076,1.019,.159],[-.041,.905,.17],[.016,.864,.17],[.074,1.017,.159]],.0046,accent);
  C.block(base,.019,.833,.166,.091,.071,.007,.005,cloth);
  box(base,.019,.845,.171,.081,.012,.002,accent);
  for(let j=0;j<2;j++)box(base,.007,.829-j*.009,.171,.054,.003,.001,dark)
 }else if(key==='owner'){
  // A scarf and a narrow gold bangle rather than a staff ID.
  tube(base,[[-.075,1.015,.143],[.021,.962,.172],[.083,1.017,.129]],.013,accent);
  egg(base,.031,.955,.179,.023,.018,.011,'#af572b');
  patch(base,[[.025,.952,.181],[.057,.951,.18],[.026,.89,.179],[.012,.912,.179]],accent)
 }else{
  tube(base,[[-.064,1.012,.162],[0,.947,.176],[.065,1.014,.162]],.003,metal);
  egg(base,0,.941,.178,.011,.015,.006,accent)
 }
 for(let j=0;j<2;j++)egg(base,.01,.735-.061*j,.146,.009,.009,.006,metal);
 // An enamel pin on the lapel.
 egg(base,.109,.953,.153,.012,.012,.006,metal);
 egg(base,.109,.953,.157,.007,.007,.005,accent);
 const wrists=[];
 for(const a of [-1,1]){
  const x=a*.209*wide,elbow=[a*.279,.816,.228];
  egg(base,x,.932,0,.082,.089,.085,suit);
  link(base,[x,.943,0],elbow,.075,suit);
  egg(base,...elbow,.075,.075,.075,suit);
  const wrist=group('Forearm_'+a,actor,...elbow);
  const end=[-a*.064,-.027,.138];
  link(wrist,[0,0,0],end,.061,suit);
  link(wrist,[-a*.062,-.027,.135],[-a*.075,-.029,.161],.054,cloth);
  egg(wrist,-a*.092,-.026,.186,.049,.032,.064,skin);
  for(let i=0;i<4;i++){
   const finger=egg(wrist,-a*(.079+.017*i),-.037,.221+(i===1?.009:0),.0115,.015,.049,skin);
   finger.rotation.y=-a*.39
  }
  egg(wrist,-a*.14,-.024,.175,.026,.019,.047,skin,-a*.4).rotation.y=-a*.76;
  if(a===1){
   link(wrist,[-.06,-.025,.135],[-.069,-.026,.15],.055,dark);
   cyl(wrist,-.064,.029,.148,.026,.026,.011,metal,16);
   cyl(wrist,-.064,.035,.148,.021,.021,.002,'#fff9d9',16)
  }
  wrists.push(wrist)
 }
 // Soft jaw silhouette, crown behind it and individually tapered hair locks.
 const geo=new T.SphereGeometry(1,40,28),pos=geo.attributes.position,colours=[];
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i),x=pos.getX(i),z=pos.getZ(i);
  const jaw=1-(broad?.114:angular?.284:.21)*Math.max(0,-y-.23)**1.3;
  pos.setXYZ(i,x*.201*jaw,y*.21,z*.185+.011*Math.max(-y,0));
  const blush=Math.exp(-((Math.abs(x)-.584)**2/.029+(y+.261)**2/.011))*Math.max(z,0);
  const c=new T.Color(skin).lerp(new T.Color(cheek),blush*.84);
  c.multiplyScalar(1-.127*Math.max(0,-y)-.218*Math.max(0,y));
  colours.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));geo.computeVertexNormals();
 // Bounce from the desk / screen keeps the jaw readable with the overhead
 // lamps on. Local to this mesh: nighttime windows and the street stay dark.
 const bounce=new T.MeshLambertMaterial({vertexColors:true,emissive:skin,emissiveIntensity:0});
 mesh(face,geo,bounce,0,0,0);
 egg(face,0,.041,-.037,.215,.208,.202,hair);
 if(cut==='bun'||cut==='knot'){
  const y=cut==='bun'?.256:.003;
  egg(face,-.037,y,-.111,.117,.102,.121,hair);
  egg(face,-.057,y+.028,-.112,.093,.079,.096,strand);
  if(cut==='bun')tube(face,[[-.131,.19,-.124],[-.087,.221,-.037],[.046,.224,-.028],[.093,.149,-.139]],.0082,accent)
 }
 if(cut==='tail'){
  egg(face,0,.121,-.194,.095,.083,.071,accent);
  curl([0,.182,-.152],[.187,.15,-.371],[.248,-.249,-.276],[.196,-.306,-.171],.105,.092,hair)
 }
 for(const a of [-1,1]){
  egg(face,a*.193,-.034,.005,.042,.057,.031,skin,-a*.19);
  egg(face,a*.207,-.031,.032,.014,.026,.006,cheek,-a*.12);
  if(feminine){
   egg(face,a*.208,-.078,.032,.009,.01,.01,metal);
   if(cut==='bob'||cut==='tail')egg(face,a*.208,-.097,.031,.009,.014,.01,accent)
  }
  if(cut==='bob'){
   egg(face,a*.161,-.027,-.033,.076,.205,.151,hair,a*.157);
   curl([a*.119,.153,.068],[a*.238,.112,.091],[a*.174,-.096,.126],[a*.172,-.189,.095],.035,.029,strand)
  }
  curl([a*.083,.184,.063],[a*.159,.151,.156],[a*.185,.103,.116],[a*.181,-.041,.077],.045,.044,hair);
  if(key==='chen')curl([a*.189,.114,.06],[a*.207,.088,.068],[a*.177,.05,.119],[a*.183,.007,.074],.012,.016,'#92867d')
 }
 const fringe=cut==='tousled'?.04:cut==='knot'?.061:cut==='bun'?-.016:.013;
 if(cut==='crop'){
  for(let j=-4;j<5;j++){
   const x=j*.039,y=.165-.0033*j*j;
   curl([x,y-.051,.011],[x+.031,y+.16,.07],[x+.054,y+.059,.19],[x+.003,y-.037,.15-.0028*j*j],.049,.044,hair)
  }
 }else if(key==='guide'||key==='lin'){
  for(const a of [-1,1]){
   curl([.02,.211,.003],[a*.099,.241,.155],[a*.161,.12,.191],[a*.183,-.013,.06],.065,.057,hair);
   curl([0,.202,.082],[a*.061,.195,.149],[a*.087,.089,.185],[a*.187,.051,.076],.034,.027,strand);
  }
  if(key==='guide')for(let i=-2;i<=2;i++){
   const x=.027*i;
   curl([x,.199,.077],[x,.17,.153],[x-.019,.117,.179],[x-.013,.081-.005*(i%2),.177],.024,.016,hair)
  }
 }else{
  curl([.104,.192,.022],[-.063,.242,.128],[-.09,.137-fringe,.176],[-.194,.045-fringe,.084],.082,.067,hair);
  curl([.091,.176,.083],[.008,.14,.201],[-.075,.1-fringe,.204],[-.149,.093-fringe,.125],.035,.027,hair);
  curl([.075,.207,.04],[.149,.181,.124],[.128,.105,.181],[.195,.049,.073],.066,.042,hair);
  curl([.045,.211,.092],[-.021,.205,.156],[-.093,.155-fringe,.189],[-.143,.113-fringe,.143],.009,.012,strand);
 }
 if(key==='huang'||key==='owner'){
  const sheen=key==='huang'?'#947c6c':'#a46d52';
  curl([.118,.201,.076],[.155,.17,.16],[.159,.134,.157],[.181,.069,.122],.007,.008,sheen)
 }
 if(cut==='tousled'){
  for(let j=0;j<6;j++){
   const x=(j-3)*.046;
   curl([x,.168,.07],[x+.082,.298,.073],[x+.079,.238,.112],[x+.096,.26+(j%3)*.012,.062],.036,.029,hair)
  }
 }
 const gaze=[];
 for(const a of [-1,1]){
  const socket=group('Eye_'+a,eyes,a*.072,0,.006);
  socket.rotation.y=a*.289;
  socket.scale.y=senior?.872:cut==='crop'?.78:1;
  egg(socket,0,0,0,.026,.032,.009,'#fbedd6');
  const pupil=group('Iris',socket);
  egg(pupil,0,0,.004,.0207,.031,.009,ink);
  egg(pupil,0,-.013,.012,.012,.009,.002,'#894c30');
  egg(pupil,-.006,.012,.014,.006,.006,.002,neutral);
  tube(socket,[[-.027,.014,.002],[.0,.031,.001],[.025,.018,.002]],.0038,hair);
  tube(brows,[[a*.042,-.001,.018],[a*.071,.009,.012],[a*.105,.005,-.007]],.0068,hair);
  gaze.push(pupil);
  if(specs){
   const g=new T.TorusGeometry(.0495,cut==='bun'?.0033:.0043,7,48);
   if(['crop','side'].includes(cut)){
    const coords=g.attributes.position;
    const squircle=n=>Math.sign(n)*Math.pow(Math.abs(n),.58);
    for(let j=0;j<coords.count;j++){
     const x=coords.getX(j),y=coords.getY(j),r=Math.hypot(x,y);
     coords.setXYZ(j,squircle(x/r)*r,squircle(y/r)*r,coords.getZ(j))
    }
    g.computeVertexNormals()
   }
   const rim=mesh(face,g,cut==='bun'?metal:'#453539',a*.076,-.017,.191,1.16,['crop','side'].includes(cut)?.75:.95,1);
   rim.rotation.y=a*.228;
   tube(face,[[a*.133,-.011,.177],[a*.166,.002,.128],[a*.207,.03,-.012]],.0046,'#543f37')
  }
 }
 if(specs)tube(face,[[-.021,-.011,.202],[0,-.003,.209],[.021,-.011,.202]],.0048,'#6b5141');
 egg(face,0,-.047,.183,.019,.016,.013,mix(skin,cheek,.46));
 const worried=['owner','cutter','against','lin','books','judge','lead'].includes(key);
 const mouth=egg(lips,0,0,0,.024,.011,.006,'#964633');
 tube(lips,[[-.027,worried?-.004:.005,-.003],[0,worried?.001:-.005,.001],[.027,worried?-.004:.005,-.003]],.0036,'#78392b');
 let copy;
 if(stood){
  const file=group('Hand_copy',stood,0,.764,.333,-.077);
  file.rotation.x=-.29;
  C.block(file,0,0,0,.387,.261,.018,.007,key==='owner'?'#6f4233':'#284245');
  box(file,.001,.013,.011,.352,.205,.008,cloth);
  copy=J.tex(512,284,()=>{});
  J.surface(file,0,.008,.0156,.34,.19,copy,false,true);
  box(file,.039,.111,.017,.055,.038,.005,'#e5b467');
  batchStatic(T,seated);batchStatic(T,stood);stood.visible=false
 }
 function stand(on,note){
  if(!stood)return;
  upright=on;stood.visible=on;seated.visible=!on;
  if(!on||!note)return;
  const p=copy.image.getContext('2d');
  p.fillStyle='#fff4d7';p.fillRect(0,0,512,284);
  p.textAlign='center';
  for(let j=0;j<2;j++)J.text(p,note[j],256,83+105*j,j?84:48,j?'#963e28':'#3a544c',700,true);
  p.strokeStyle='#c6ac80';p.lineWidth=3;p.beginPath();p.moveTo(69,219);p.lineTo(443,219);p.stroke();
  copy.needsUpdate=true
 }
 // Batch only subassemblies that really share a transform.
 for(const g of [base,face,...wrists,brows,...gaze])batchStatic(T,g);
 actor.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});
 actor.visible=false;
 const offset=key.charCodeAt(0)*.39+key.length;
 let talkUntil=0,emphasis=0;
 function speak(t){talkUntil=t+2.85;emphasis=t}
 function animate(t,still,listening,view){
  bounce.emissiveIntensity=C.night.value*(view==='conference'?.184:.123);
  const local=still?0:t+offset;
  const speak=still||listening?0:T.MathUtils.clamp((talkUntil-t)*4,0,1);
  const nod=speak*Math.sin((t-emphasis)*5.46)*.072;
  const blink=still?0:Math.max(0,1-Math.abs(local%4.32-2.46)*9.9);
  const reading=['contract','bank','chat','report','compare','client','paperWork'].includes(view);
  head.rotation.set((reading?.208:0)+nod+(still?0:.029*Math.sin(local*2.13)),(listening?.122:-.011)+(still?0:.06*Math.sin(local*1.45)),worried?-.044:.012);
  head.position.y=1.074+(still?0:.0045*Math.sin(local*2.47));
  eyes.scale.y=Math.max(.05,1-blink);
  for(const g of gaze){g.position.x=still?0:.0034*Math.sin(local*2.086);g.position.y=reading?-.002:0}
  brows.rotation.z=worried?.047:0;brows.position.y=.229+.004*speak;
  mouth.scale.y=.001+speak*(.009+.0043*Math.sin(t*21.7)+.003*Math.cos(t*12.1));
  const motion=speak*Math.sin(Math.min(1,(t-emphasis)*.47)*PI);
  wrists[0].rotation.x=upright?.08:-motion*.36;
  wrists[1].rotation.z=upright?0:-motion*.126;
  return !still
 }
 return {actor,head,animate,speak,stand}
};
