// The west building is a two-storey seaside home, not another shop.
// Its porch and upstairs use the original arcade footprint; the lock stays on its rail.
window.makeCottage=function({T,C,group,box,mesh,link,tex,cyl,surface,PI,brass,iron,creamWall,cream,pane}){
 const {block,turn,tube,ring}=C;
 const sea=C.glaze('#236856',false),pine=C.glaze('#144842',false),mint=C.glaze('#419480',false);
 const oak=C.wood('#d1814b',false),cedar=C.wood('#9c542b',false),rim=C.wood('#ffe7b2',false);
 const clay=C.paint('#c8643b',.72,0,C.pore,'o'),joint=C.paint('#804834',.81,0,C.pore,'o');
 const lemon=C.paint('#ffde7d',.45,.04,null,'o');
 const light=c=>new T.MeshBasicMaterial({color:c});
 const glass=light('#45787a'),warm=light('#ffebad'),night=light('#234645');
 const r=C.seeded(7802);
 // Open voile with a fixed header and a narrower tie. It is translucent only
 // in silhouette; the glazing in front is the only blended layer.
 const cloth=C.paint('#fff2cc',.91,0,C.flax,'o');cloth.side=T.DoubleSide;
 const drapeGeo=new T.PlaneGeometry(1,1,16,10),v=drapeGeo.attributes.position;
 for(let j=0;j<v.count;j++){
  const u=v.getX(j)+.5,y=v.getY(j)+.5;
  const spread=.17+.14*(1-y)**3+.78*y**3;
  v.setXYZ(j,.474-u*spread*.391,y-.5+.016*Math.sin(8*PI*u)*(1-y)**8,.023*Math.cos(8*PI*u)+.041*spread)
 }
 drapeGeo.computeVertexNormals();
 function curtains(g,w,h){
  for(const s of [-1,1]){
   mesh(g,drapeGeo,cloth,0,0,-.142,w*s,h*.954,1,'Window_ties');
   block(g,s*.431*w,-.201*h,-.108,.102*w,.036,.068,.004,lemon)
  }
  block(g,0,.457*h,-.109,w*.941,.065,.033,.009,rim)
 }
 const lightPane=new T.PlaneGeometry(1,1);
 function sill(g,hh,x){
  const side=x<0?1:-1;
  const linen=C.paint('#fff3d6',.87,0,C.flax,'h');
  const nook=group('Casement',g,0,-hh-.037,.121);
  block(nook,0,0,0,1.585,.065,.182,.011,oak);
  const pot=group('Bud_jar',nook,side*.446,.033,-.009);
  C.ao(pot,0,.001,0,.186,.158,.61);
  turn(pot,0,0,0,[[.037,0],[.055,.018],[.062,.111],[.026,.148],[.028,.196],
   [.036,.206],[.034,.218],[.024,.218],[.024,.152]],x>0?clay:cream,19);
  for(let j=0;j<5;j++){
   const a=j*2.4,dx=Math.sin(a),dz=Math.cos(a),h=.297+.093*Math.sin(j*1.184)+.106;
   const y=.226+j*.022;
   link(pot,[.009*dx,.178,0],[.088*dx,h,.052*dz],.003,pine);
   const b=mesh(pot,C.blade(4),mint,.029*dx,y,.024*dz,.052,.082,.043);b.rotation.set(dz*.84,.21,-dx);
   const head=group('Marigold',pot,.088*dx,h,.052*dz);
   for(let k=0;k<5;k++)cyl(head,.018*Math.cos(1.257*k),.018*Math.sin(1.257*k),0,.017,.013,.012,j%2?linen:lemon,6).rotation.x=PI/2;
   cyl(head,0,0,.009,.015,.018,.01,clay,8).rotation.x=PI/2
  }
  if(x<0){
   for(let j=0;j<2;j++){
    block(nook,-.453,.057+j*.041,0,.238,.037,.139,.003,j?pine:rim);
    box(nook,-.446,.057+j*.041,.004,.224,.025,.137,cream)
   }
  }
 }
 function door(g,s){
  // The two faces, recessed field panels and small glazed lights all move as one.
  block(g,0,.709,0,.991,1.418,.092,.012,sea,'y');
  block(g,0,2.504,0,.991,.236,.092,.012,sea,'y');
  for(const dx of [-.43,.43])block(g,dx,1.903,0,.133,.989,.094,.009,sea,'y');
  const privacy=mesh(g,lightPane,night,0,1.902,.028,.748,1.01,1,'Porch_light');
  privacy.castShadow=privacy.receiveShadow=false;
  for(const a of [-1,1]){
   const f=group('Entry_face',g,0,0,.042*a,a<0?PI:0);
   for(const i of [-1,1]){
    block(f,i*.444,1.31,.019,.109,2.613,.057,.006,pine,'y');
    for(const y of [.163,1.29,2.472])block(f,0,y,.026,.793,.122,.045,.008,pine);
    block(f,i*.186,.723,.037,.331,.876,.046,.013,mint,'y');
    block(f,i*.186,.723,.067,.29,.818,.024,.008,sea,'y')
   }
   pane(f,0,1.903,.04,.739,.989,true);
   for(let j=-1;j<=1;j++){
    block(f,j*.368,1.903,.057,.038,.99,.043,.005,j?mint:sea);
    block(f,0,1.903+j*.485,.057,.744,.036,.043,.006,j?mint:sea)
   }
   const x=-s*a*.4;
   block(f,x,1.066,.061,.097,.24,.036,.016,brass,'y',2);
   cyl(f,x,1.104,.111,.034,.047,.086,brass,16).rotation.x=PI/2;
   cyl(f,x,.996,.084,.009,.009,.016,iron,14).rotation.x=PI/2;
   turn(f,x,1.104,.144,[[.036,0],[.056,.019],[.061,.045],[.048,.067],[.027,.079],[0,.08]],brass,20).rotation.x=PI/2;
   if(s>0&&a>0){
    block(f,.03,1.286,.061,.388,.086,.029,.009,brass);
    block(f,.03,1.286,.079,.332,.038,.005,.002,iron);
    block(f,.03,1.304,.087,.347,.026,.037,.006,brass).rotation.x=-.242
   }
  }
 }
 function face(upper,ground){
  const attic=group('Loft',upper);
  const gable=new T.Shape();
  gable.moveTo(-3.217,4.804);gable.lineTo(0,6.337);gable.lineTo(3.217,4.804);gable.closePath();
  const wedge=new T.ExtrudeGeometry(gable,{depth:6.25,bevelEnabled:false,steps:1});
  mesh(attic,wedge,creamWall,0,0,-3.59);
  const slope=Math.atan2(1.619,3.46),length=Math.hypot(1.619,3.46);
  const tiles=['#296e61','#277466','#297e72','#257161'].map(c=>C.paint(c,.54,.04,C.pore,'o'));
  for(const s of [-1,1]){
   const side=group('Tiled_roof',attic,0,6.375,-.401);
   side.rotation.z=-s*slope;
   block(side,s*length/2,0,0,length+.049,.147,6.943,.021,pine);
   // Overlapping rows and raised ribs make a scalloped edge when seen from below.
   for(let i=0;i<14;i++){
    const step=length/14;
    block(side,s*step*(i+.5),.088,.004,step+.024,.061,6.905,.009,tiles[i%4],'z').rotation.z=-s*.112;
    block(side,s*step*(i+.98),.079,.003,.019,.069,6.919,.004,pine,'z')
   }
   for(let i=0;i<31;i++){
    const z=(i-15)*.222;
    cyl(side,s*length*.501,.13,z,.036,.033,length,tiles[(i+1)%4],7).rotation.z=PI/2;
    cyl(side,s*(length+.012),.129,z,.023,.028,.013,sea,8).rotation.z=PI/2
   }
   for(const t of [-1,1]){
    block(side,s*length/2,-.055,t*3.455,length+.06,.192,.112,.014,pine);
    block(side,s*length/2,-.074,t*3.516,length+.039,.036,.019,.006,rim);
    block(side,s*length/2,.088,t*3.482,length+.089,.121,.133,.017,mint);
    for(let i=1;i<11;i++)block(side,s*i*.337,-.139,t*3.271,.083,.145,.432,.012,oak,'z')
   }
   for(let i=-5;i<=5;i++)block(side,s*3.605,-.104,i*.597,.463,.124,.076,.011,cedar);
   block(side,s*3.762,-.038,0,.164,.207,7.017,.018,sea,'z');
   block(side,s*3.846,-.086,0,.025,.041,6.997,.006,rim,'z')
  }
  cyl(attic,0,6.477,-.394,.132,.132,7.119,sea,18).rotation.x=PI/2;
  for(const z of [3.159,-3.947])cyl(attic,0,6.475,z,.081,.081,.046,brass,16).rotation.x=PI/2;
  // Round attic window, two panes on each side and a rolled wooden surround.
  for(const t of [-1,1]){
   const fan=group('Attic_light',attic,0,5.421,t===1?2.681:-3.602,t===1?0:PI);
   cyl(fan,0,0,0,.388,.388,.076,glass,36).rotation.x=PI/2;
   ring(fan,0,0,.028,.387,.069,sea,42,'front');
   ring(fan,0,0,.065,.323,.028,rim,40,'front');
   for(let k=0;k<2;k++)block(fan,0,0,.064,.64,.042,.053,.006,cream).rotation.z=k*PI/2;
   for(const s of [-1,1]){
    block(fan,s*1.162,-.28,0,.112,.631,.117,.009,oak,'y');
    block(fan,s*1.743,-.414,0,.094,.342,.108,.009,cedar,'y')
   }
  }
  const stack=group('Chimney',upper,1.932,5.637,-1.182);
  block(stack,0,.391,0,.574,.811,.645,.009,joint);
  for(let j=0;j<7;j++)for(const t of [-1,1]){
   const y=j*.109+.054;
   for(let k=0;k<(j%2?3:2);k++){
    const x=j%2?(k-1)*.219:(k-.5)*.29,w=j%2&&k!==1?.134:.282;
    box(stack,x,y,.321*t,w,.098,.023,clay);
    box(stack,.285*t,y,x*1.11,.021,.098,w*1.094,clay)
   }
  }
  block(stack,0,.818,0,.734,.121,.808,.018,creamWall);
  block(stack,0,.914,0,.811,.099,.86,.019,clay);
  for(const x of [-.169,.169])turn(stack,x,.955,0,[[.147,0],[.112,.188],[.151,.21],[.152,.246],[.11,.246],[.11,.21]],clay,14);
  // A shallow balcony doubles as the porch shelter. French windows, not a shop sign.
  const deck=group('Balcony',upper,0,0,2.646);
  for(const s of [-1,1]){
   const f=group('French_window',deck,s*.445,3.906,.047);
   block(f,0,0,-.162,.869,1.629,.027,.004,glass);
   curtains(f,.853,1.621); // casing and glass in front of the curtains
   pane(f,0,0,-.025,.846,1.609,false);
   for(const a of [-1,1]){
    block(f,a*.411,0,.026,.057,1.64,.056,.006,sea,'y');
    block(f,0,a*.783,.026,.861,.074,.056,.006,sea);
    block(f,0,a*.272,.025,.861,.042,.041,.006,rim)
   }
   block(f,0,0,.023,.043,1.55,.044,.005,rim,'y');
   block(f,s*.546,0,.019,.142,1.71,.121,.014,sea,'y');
   for(let j=0;j<15;j++)box(f,s*.545,j*.102-.717,.089,.136,.074,.039,mint).rotation.x=-.31;
   block(deck,s*1.169,2.602,.364,.131,.135,.886,.015,cedar,'z');
   tube(deck,[[s*1.17,2.162,.035],[s*1.17,2.364,.21],[s*1.17,2.508,.572],[s*1.17,2.581,.724]],.043,oak,10,7);
   block(deck,s*1.216,3.314,.946,.114,.879,.11,.011,sea,'y');
   block(deck,s*1.216,3.729,.946,.17,.094,.177,.014,lemon);
   block(deck,s*1.216,3.667,.472,.103,.074,.962,.013,sea,'z');
   for(let k=1;k<=4;k++)block(deck,s*1.216,3.284,k*.184,.042,.754,.041,.006,sea,'y')
  }
  block(deck,0,2.863,.467,2.82,.185,1.11,.019,sea);
  block(deck,0,2.917,.472,2.878,.065,1.137,.014,rim);
  block(deck,0,2.739,.511,2.757,.078,.971,.014,oak);
  block(deck,0,3.646,.945,2.452,.101,.109,.015,sea);
  block(deck,0,3.031,.947,2.442,.077,.085,.009,pine);
  for(let i=-6;i<=6;i++){
   const x=i*.176;
   block(deck,x,3.321,.941,.052,.597,.048,.006,sea,'y');
   if(i%2===0)block(deck,x,3.319,.962,.105,.109,.034,.008,i?mint:lemon).rotation.z=PI/4
  }
  // Geraniums in two clay pots; a striped tea towel drapes over the rail.
  const greens=['#65903a','#305a43','#91ad48'].map(c=>C.paint(c,.73,0,null,'o'));
  for(const m of greens){m.side=T.DoubleSide;m.vertexColors=true}
  for(const s of [-1,1]){
   const pot=group('Window_garden',deck,s*.884,2.959,.606);
   turn(pot,0,0,0,[[.142,0],[.197,.327],[.214,.332],[.218,.394],[.187,.394],[.182,.358]],clay,16);
   for(let j=0;j<17;j++){
    const t=PI*2*r(),x=.19*Math.sin(t),z=.19*Math.cos(t),h=.204+.395*r();
    const leaf=mesh(pot,C.blade(4),greens[j%3],x*.5,.381,z*.5,.192,h,.226);
    leaf.rotation.set(.46+r()*.52,t,.16,'YXZ');
    if(j%4===0){
     link(pot,[0,.364,0],[x,.754+h*.346,z],.008,sea);
     const bloom=mesh(pot,new T.IcosahedronGeometry(.078,0),j%8?lemon:clay,x,.754+h*.346,z);
     bloom.scale.y=.795
    }
   }
  }
  const towel=group('Beach_towel',deck,-.46,3.666,.959);
  const towelMat=C.paint('#fff3de',.93,0,C.flax,'o');
  block(towel,0,.036,0,.413,.048,.184,.021,towelMat);
  for(const s of [-1,1]){
   block(towel,0,-.191,s*.087,.416,.468,.032,.014,towelMat);
   for(let i=0;i<2;i++)block(towel,0,-.363+i*.064,s*.104,.416,.028,.003,.001,i?lemon:clay)
  }
  const porch=group('Porch_light',ground,0,2.696,3.062);
  turn(porch,0,0,0,[[.126,0],[.129,-.04],[.051,-.062],[.046,-.113],[.213,-.176],[.216,-.207]],pine,20);
  cyl(porch,0,-.212,0,.166,.148,.03,warm,24);
  // Visible from the approach lane, out of the opening and clear of the moving panels.
  const no=group('Number_07',ground,1.066,1.612,2.926);
  block(no,0,0,0,.263,.194,.033,.016,brass);
  const sign=tex(320,216,(p,w,h)=>{
   p.fillStyle='#15463e';p.fillRect(0,0,w,h);
   p.strokeStyle='#f0c77e';p.lineWidth=5;p.strokeRect(11,11,w-22,h-22);
   p.font='bold 166px Georgia,serif';p.textAlign='center';p.fillStyle='#fff1d3';p.fillText('07',w/2,h-49)
  });
  surface(no,0,0,.019,.252,.182,sign,false,true);
  const bell=group('Bell',ground,1.064,1.24,2.922);
  block(bell,0,0,0,.116,.164,.042,.014,cedar);
  cyl(bell,0,0,.031,.039,.038,.036,brass,16).rotation.x=PI/2;
  const post=group('Post',ground,-1.108,1.28,2.973);
  block(post,0,0,0,.331,.378,.264,.023,clay);
  block(post,0,.194,0,.377,.059,.328,.012,cedar).rotation.x=.122;
  block(post,0,.07,.132,.249,.029,.015,.004,iron);
  block(post,0,-.06,.138,.159,.068,.018,.004,cream);
  for(const s of [-1,1])link(post,[.078*s,-.026,.148],[0,-.071,.148],.004,clay);
  for(const y of [2.717,2.814])block(ground,0,y,2.698,6.534,.073,.164,.009,sea)
 }
 return {face,door,curtains,sill}
};
