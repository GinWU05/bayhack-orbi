// 07:12, a lived-in home beside the firm. Anchored to the old window and desk.
// All measurements are local to Prologue_Monday; navigation is in harbour coordinates.
window.furnishHome=function({T,C,group,mesh,box,cyl,surface,link,tex,PI,home,rect,inside:g}){
 const {block,turn,ring,tube,ao}=C,r=C.seeded(18311);
 const wood=c=>C.paint(c,.52,.018,C.grain,'hp'),cloth=c=>C.paint(c,.91,0,C.flax,'h');
 const plaster=c=>C.paint(c,.86,0,C.pore,'h'),gloss=c=>C.paint(c,.27,.079,null,'hp');
 const brass=C.bronze('#efb552',false),frame=wood('#a95128'),oak=wood('#eb9958'),blond=wood('#f6c382');
 const pale=plaster('#fff1d8'),blue=plaster('#a2cbba'),dark=gloss('#173d3d'),leaf=gloss('#347265');
 const teal=cloth('#50867d'),trim=cloth('#29685e'),cream=cloth('#fff1cb'),dust=cloth('#df794b');
 const flat=c=>new T.MeshBasicMaterial({color:c});
 function blockOff(x,z,w,d){rect(home.position.x+x,home.position.z+z,w,d)}
 function plant(parent,x,y,z,scale){
  const a=group('Window_plant',parent,x,y,z);
  a.scale.setScalar(scale);
  ao(a,0,.003,0,.773,.777,.73);
  turn(a,0,0,0,[[.134,.001],[.137,.021],[.15,.032],[.213,.33],[.232,.339],[.234,.401],[.199,.401],[.194,.363]],gloss('#f2c881'),23);
  cyl(a,0,.367,0,.195,.195,.016,frame,16);
  for(const y of [.272,.304])ring(a,0,y,0,.199+(y-.255)*.17,.008,leaf,20);
  const colors=['#558b43','#83ab4c','#2c6f49','#98b642'].map(c=>{
   const m=plaster(c);m.side=T.DoubleSide;m.vertexColors=true;return m
  });
  for(let i=0;i<31;i++){
   const t=i*2.4,rad=.011+r()*.107,h=.415+r()*.643;
   const b=group('Stem',a,Math.sin(t)*rad,.367,Math.cos(t)*rad,t);
   b.rotation.x=.131+(.515+r()*.45)*(.926-(h-.483)/.735);
   link(b,[0,0,0],[0,h*.53,0],.007,leaf);
   const p=mesh(b,C.blade(7),colors[i%4],0,h*.378,0,.18+.067*r(),h*.65,.34);
   p.rotation.z=.39*r()-.22;p.rotation.x=.69*(1.112-h);p.rotation.y=PI
  }
 }
 function picture(parent,x,y,z,w,h,k){
  const f=group('Harbour_print',parent,x,y,z);
  ao(f,.006,-.018,.003,w*1.258,h*1.241,.51,'sharp',false);
  block(f,0,0,.036,w,h,.064,.013,k===1?blond:frame);
  block(f,0,0,.07,w-.064,h-.064,.014,.004,pale);
  const m=group('Lino_cut',f,0,0,.082);
  m.scale.set(w-.144,h-.144,1);
  box(m,0,0,0,1,1,.007,k===1?'#ffce90':'#a9dcda');
  cyl(m,k===1?-.186:.177,.16,.01,.138,.138,.012,k===1?'#e98155':'#fff1ab',42).rotation.x=PI/2;
  m.children[1].scale.x=(h-.144)/(w-.144);
  // Layered, cut-paper silhouettes with individual edges rather than printed photos.
  for(let j=0;j<3;j++){
   const wave=new T.Shape();wave.moveTo(-.5,-.5);
   for(let i=0;i<=24;i++){
    const x=i/24-.5,yy=-.057-j*.125+.094*Math.sin(7*x+j*2+k);
    wave.lineTo(x,yy)
   }
   wave.lineTo(.5,-.5);wave.closePath();
   mesh(m,new T.ShapeGeometry(wave),plaster(['#8fbea0','#528d84','#1e5958'][j]),0,0,.017+j*.004)
  }
  if(!k){
   const sail=new T.Shape();sail.moveTo(-.28,-.163);sail.lineTo(-.102,.29);sail.lineTo(-.102,-.163);sail.closePath();
   mesh(m,new T.ShapeGeometry(sail),pale,0,0,.036);
   block(m,-.163,-.206,.033,.274,.056,.011,.003,frame)
  }
 }
 // Plank floor, low dado, ceiling crown, rear jambs and deep casement returns.
 const boards=['#e8a25f','#edb176','#e4a364','#e9aa69','#e5a26b'].map(wood);
 box(g,0,-.027,1.601,6.06,.062,5.049,frame).renderOrder=2;
 for(let i=0;i<24;i++){
  let x=-3.023;
  for(let j=0;x<3.016;j++){
   let width=Math.min(3.023-x,!j?.621+r()*1.854:1.972+r()*1.086);
   if(3.023-x-width<.32)width=3.023-x;
   block(g,x+width/2,-.009,-.718+i*.201,width-.0016,.052,.1994,.003,boards[(i+j)%boards.length]);
   x+=width
  }
 }
 box(g,0,2.757,1.712,6.06,.07,5.07,pale);
 for(const s of [-1,1]){
  box(g,s*2.996,1.377,1.589,.079,2.727,5.101,pale);
  box(g,s*2.932,.354,1.616,.068,.673,5.045,blue);
  for(const y of [.094,.68,2.624,2.703]){
   block(g,s*2.898,y,1.617,.11,y<.2?.121:.078,5.044,.009,y===.68?blond:oak,'z')
  }
  for(let j=0;j<15;j++)block(g,s*2.891,.385,-.656+j*.319,.022,.48,.019,.003,blue,'y');
  box(g,s*2.086,1.407,-.762,1.845,2.791,.12,pale);
  box(g,s*1.217,1.516,-1.137,.117,1.874,.913,oak);
  block(g,s*1.17,1.563,-.686,.125,1.802,.136,.012,frame,'y');
  block(g,s*.988,.342,-.487,.116,.672,.12,.013,frame,'y');
  block(g,s*.988,.342,.398,.116,.672,.12,.013,frame,'y');
  for(const z of [-.487,.398]){
   block(g,s*.988,.072,z,.124,.085,.126,.009,oak);
   ao(g,s*.988,.018,z,.381,.358,.45)
  }
  block(g,s*.988,.245,-.04,.078,.077,.864,.008,frame,'z');
  block(g,s*.543,.574,.495,1.057,.168,.082,.012,oak);
  for(const k of [-1,1]){
   const x=s*.543+.126*k;
   cyl(g,x,.579,.565,.022,.025,.066,brass,14).rotation.x=PI/2
  }
  block(g,s*.543,.577,.601,.296,.032,.038,.007,brass)
 }
 box(g,0,2.552,-.786,3.833,.344,.199,pale);
 box(g,0,.339,-.762,3.643,.831,.138,blue);
 block(g,0,2.394,-.679,2.534,.111,.174,.014,oak);
 block(g,0,1.959,-.729,2.377,.039,.077,.008,oak);
 block(g,.66,1.563,-.741,.044,1.699,.08,.009,oak,'y');
 block(g,0,.694,.552,2.478,.047,.074,.009,frame);
 block(g,0,.717,.583,2.435,.012,.026,.003,blond);
 ao(g,0,.0185,.035,4.173,2.794,.47,'rect');
 // A hand-woven diamond border around a quiet walking lane.
 const rug=tex(768,832,(p,w,h)=>{
  p.fillStyle='#eacb95';p.fillRect(0,0,w,h);
  for(const [j,c] of [[10,'#a34531'],[21,'#e8b468'],[30,'#2c7168'],[91,'#e7b76b'],[98,'#e8cc98'],[104,'#538f82']]){
   p.fillStyle=c;p.fillRect(j,j,w-2*j,h-2*j)
  }
  for(let y=0;y<12;y++)for(let x=0;x<11;x++){
   if(x&&y&&x!==10&&y!==11)continue;
   p.save();p.translate(x*64+64,y*64+64);p.rotate(PI/4);
   p.fillStyle='#fbebbe';p.fillRect(-15,-15,30,30);p.fillStyle='#d87843';p.fillRect(-8,-8,16,16);p.restore()
  }
  for(let i=0;i<4;i++){
   p.save();p.translate(w/2,h/2);p.rotate(PI*.5*i+PI/4);
   p.strokeStyle='#8eb198';p.lineWidth=9;p.strokeRect(24,24,104,104);
   p.fillStyle='#e9cd87';p.fillRect(56,56,48,48);p.restore()
  }
  for(let y=0;y<h;y+=3){p.fillStyle=y%2?'#fff6d619':'#46230016';p.fillRect(0,y,w,.8)}
  for(let j=0;j<16400;j++){p.fillStyle=j%2?'#fffce729':'#51361219';p.fillRect(r()*w,r()*h,2+r()*4,.81)}
 });
 block(g,0,.023,2.086,2.363,.015,2.56,.005,cream);
 const rugFace=surface(g,0,.031,2.086,2.36,2.556,rug);
 C.finish(rugFace.material,'h');rugFace.material.side=T.FrontSide;
 for(const s of [-1,1])for(let i=-38;i<=38;i++)
  box(g,i*.03,.024,2.086+s*1.305,.019,.009,.071,cream).rotation.y=r()*.16;
 // Sofa faces the TV, with rolled seams on the seat and freestanding cushions.
 const sofa=group('Two_seater',g,-2.353,0,1.501,PI/2);
 blockOff(-2.357,1.501,1.159,2.36);
 ao(sofa,0,.019,0,3.484,1.992,.72,'rect');ao(sofa,0,.02,.016,2.799,1.298,.53,'sharp');
 block(sofa,0,.241,-.005,2.296,.237,1.032,.068,trim,'x',3);
 block(sofa,0,.192,.489,2.181,.069,.066,.016,frame);
 block(sofa,0,.687,-.41,2.246,.813,.252,.092,trim,'x',3).rotation.x=-.121;
 for(const s of [-1,1]){
  const x=s*.489;
  for(const t of [-1,1])cyl(sofa,s*.981,.09,t*.37,.057,.039,.156,frame,12);
  block(sofa,x,.433,.111,.976,.201,.842,.081,teal,'x',3);
  ao(sofa,s*.674,.535,.101,.887,.602,.59);
  ao(sofa,s*.536,.539,-.134,1.589,.427,.35,'rect');
  block(sofa,x,.445,.531,.824,.013,.012,.005,trim);
  block(sofa,x,.783,-.236,.982,.836,.244,.112,teal,'x',4).rotation.x=-.161;
  block(sofa,1.071*s,.488,-.006,.224,.611,1.024,.098,teal,'z',3);
  const p=group('Loose_cushion',sofa,s*.687,.766,.074,-s*.272);
  p.rotation.z=-s*.174;p.rotation.x=-.162;
  block(p,0,0,0,.509,.454,.231,.107,s<0?dust:cream,'y',4);
  for(const a of [-1,1])block(p,a*.128,0,.113,.026,.298,.011,.005,s<0?cream:dust);
  cyl(p,0,0,.113,.022,.022,.016,brass,16).rotation.x=PI/2
 }
 // A knitted throw follows the arm down instead of stopping at the top edge.
 const throwGeo=new T.PlaneGeometry(.464,1,18,16),v=throwGeo.attributes.position;
 for(let j=0;j<v.count;j++){
  const a=v.getX(j),q=.5-v.getY(j),b=.009*Math.cos(42*a);
  v.setXYZ(j,1.074+a*.72,.818-Math.max(0,q-.39)*.737+b,-.071+Math.min(1,q/.39)*.625+b)
 }
 throwGeo.computeVertexNormals();
 const knit=cloth('#f3ac60');knit.side=T.DoubleSide;mesh(sofa,throwGeo,knit,0,0,0);
 const west=group('Gallery',g,-2.95,0,1.461,PI/2);
 picture(west,-.326,1.828,0,1.211,.886,0);picture(west,.778,1.773,0,.674,.781,1);
 // Switched-on reading lamp with a pleated linen shade and a sprung pull.
 const light=group('Floor_lamp',g,-2.518,0,3.118);
 blockOff(-2.518,3.118,.532,.535);ao(light,0,.02,0,.911,.925,.55);
 turn(light,0,0,0,[[.198,.016],[.223,.04],[.223,.071],[.165,.113],[.062,.13],[.047,.202],[.022,.241],[.022,1.514],[.054,1.576]],brass,18);
 const shadeGeo=new T.CylinderGeometry(.174,.329,.449,52,1,true),shadeV=shadeGeo.attributes.position;
 for(let j=0;j<shadeV.count;j++)if(j%53%2){shadeV.setX(j,shadeV.getX(j)*.934);shadeV.setZ(j,shadeV.getZ(j)*.934)}
 shadeGeo.computeVertexNormals();const silk=cloth('#ffe0a3');silk.side=T.DoubleSide;
 mesh(light,shadeGeo,silk,0,1.644,0);
 for(const s of [-1,1])ring(light,0,1.644+s*.224,0,s>0?.171:.321,.011,oak,42);
 cyl(light,0,1.432,0,.303,.303,.01,flat('#ffedbc'),32);
 cyl(light,.112,1.296,.129,.004,.004,.294,brass,8);
 turn(light,.112,1.121,.129,[[0,0],[.022,.008],[.018,.042],[0,.069]],brass,14);
 // East sideboard and a dark TV with the pale reflection of the casement.
 const east=group('Living_room',g,2.946,0,1.279,-PI/2);
 blockOff(2.675,1.279,.589,2.385);
 ao(east,0,.019,.253,3.128,1.25,.64,'rect');
 block(east,0,.342,.255,2.264,.511,.48,.031,frame);
 block(east,0,.617,.25,2.361,.065,.564,.014,oak);
 for(const s of [-1,1]){
  for(const z of [.123,.418])block(east,s*.98,.076,z,.069,.119,.068,.013,frame);
  for(let i=0;i<2;i++){
   block(east,.747*s,.229+i*.234,.51,.705,.217,.055,.009,oak);
   block(east,.747*s,.229+i*.234,.544,.149,.031,.04,.009,brass)
  }
  link(east,[.476*s,.752,.214],[.595*s,.663,.376],.019,dark);
  link(east,[.476*s,.752,.214],[.533*s,.661,.136],.017,dark)
 }
 block(east,0,.341,.504,.723,.447,.039,.004,dark);
 for(let i=0;i<13;i++)block(east,(i-6)*.052,.326,.531,.011,.371,.029,.003,blond);
 block(east,0,1.182,.226,1.641,.934,.081,.033,dark,'x',3);
 const panel=tex(704,392,(p,w,h)=>{
  const gr=p.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#142631');gr.addColorStop(.65,'#324345');gr.addColorStop(1,'#1a2d27');
  p.fillStyle=gr;p.fillRect(0,0,w,h);
  p.translate(w*.88,h*.49);p.rotate(.193);
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
   p.fillStyle='#9adcea15';p.fillRect(79*i,144*j-157,72,138)
  }
 });
 surface(east,0,1.187,.269,1.602,.882,panel,false,true);
 box(east,.701,.735,.267,.009,.006,.004,flat('#f38e4b'));
 plant(east,.983,.651,.259,.354);
 block(east,-.504,.665,.444,.204,.029,.063,.009,dark).rotation.y=-.09;
 // Everyday things on the way out: a canvas tote, a sun hat, and slippers.
 const hooks=group('Entry_hooks',east,1.746,1.723,.039);
 block(hooks,0,0,0,.878,.132,.067,.017,oak);
 for(let i=-1;i<=1;i++){
  link(hooks,[i*.293,0,.029],[i*.293,.077,.173],.017,brass);
  ring(hooks,.293*i,.077,.17,.021,.008,brass,12,'front')
 }
 const bag=group('Canvas_tote',hooks,.291,-.521,.126);
 block(bag,0,0,0,.378,.471,.146,.052,cream,'y',3);
 block(bag,0,-.166,.006,.382,.117,.151,.029,dust);
 for(const s of [-1,1])tube(bag,[[-.106,.199,s*.051],[-.086,.498,.013],[0,.579,0],[.086,.497,.013],[.106,.199,s*.051]],.013,frame,19,6);
 ao(hooks,-.252,-.174,-.031,.879,.788,.49,'oval',false);
 ao(hooks,.28,-.544,-.031,.666,.771,.51,'rect',false);
 const hat=group('Straw_hat',hooks,-.253,-.122,.124);hat.rotation.x=1.241;
 turn(hat,0,0,0,[[0,0],[.27,.015],[.285,.034],[.149,.055],[.134,.178],[.112,.197],[0,.221]],cloth('#ffcc7a'),29);
 ring(hat,0,.092,0,.145,.016,dark,28);
 blockOff(2.696,3.04,.475,1.13);
 for(const s of [-1,1]){
  const shoe=group('Slipper',east,1.898+.084*s,.018,.279,s*.15);
  ao(shoe,0,.001,0,.223,.344,.52);
  block(shoe,0,.019,0,.121,.034,.263,.017,frame,'z',2);
  block(shoe,0,.037,0,.119,.027,.259,.013,cream,'z',2);
  block(shoe,0,.061,-.056,.129,.083,.139,.041,teal,'z',3)
 }
 plant(g,-1.814,.018,-.018,1.013);plant(g,1.856,.018,-.076,1.104);
 for(const s of [-1,1])blockOff(s*1.843,-.042,.635,.71);
 // A reminder board, not a second task panel. No case material is exposed at home.
 const board=group('Postcards',g,2.117,1.852,-.646);
 ao(board,.017,-.017,-.054,1.427,.846,.47,'sharp',false);
 block(board,0,0,0,1.155,.638,.071,.012,frame);
 block(board,0,0,.04,1.076,.563,.022,.004,plaster('#dba769'));
 for(let j=0;j<3;j++){
  const card=group('Polaroid',board,(j-1)*.307,(j%2)*.078-.036,.056);card.rotation.z=(r()-.5)*.317;
  block(card,0,0,0,.258,.316,.009,.003,pale);
  box(card,0,.022,.006,.209,.218,.005,j%2?blue:plaster('#eaa45e'));
  cyl(card,.021,.14,.022,.019,.019,.029,brass,12).rotation.x=PI/2;
  cyl(card,j?.043:-.043,.048,.013,.046,.046,.006,pale,19).rotation.x=PI/2
 }
 const clock=group('Alarm',g,-1.975,1.838,-.644);
 ao(clock,.018,-.018,-.047,.937,.971,.64,'oval',false);
 cyl(clock,0,0,0,.303,.305,.083,frame,42).rotation.x=PI/2;
 cyl(clock,0,0,.043,.269,.269,.01,pale,42).rotation.x=PI/2;
 ring(clock,0,0,.034,.289,.024,brass,40,'front');
 for(let j=0;j<12;j++){
  const a=j*PI/6;box(clock,.227*Math.cos(a),.227*Math.sin(a),.055,.041,.011,.011,dark).rotation.z=a
 }
 const hour=group('Home_hour',clock),minute=group('Home_minute',clock);
 block(hour,0,.053,.064,.021,.173,.013,.003,dark).userData.live=true;
 block(minute,0,.087,.079,.014,.206,.014,.005,dark).userData.live=true;
 cyl(clock,0,0,.089,.023,.023,.021,brass,14).rotation.x=PI/2;
 // Shaded pendants beyond the camera's walking clearance.
 for(let k=0;k<2;k++){
  const z=1.093+k*1.989;
  block(g,0,2.671,z,5.784,.094,.117,.013,blond);
  for(const s of [-1,1]){
   const o=group('Pendant',g,s*1.232,2.638,z);
   cyl(o,0,-.113,0,.011,.011,.234,dark,10);
   cyl(o,0,-.232,0,.041,.047,.083,brass,12);
   turn(o,0,0,0,[[.242,-.429],[.247,-.411],[.208,-.353],[.12,-.31],[.091,-.256],[.048,-.246]],leaf,22);
   cyl(o,0,-.428,0,.239,.243,.015,flat('#ffe6a9'),24)
  }
 }
 return (h,m)=>{
  hour.rotation.z=-((h%12)+m/60)*PI/6;
  minute.rotation.z=-m*PI/30
 }
};
