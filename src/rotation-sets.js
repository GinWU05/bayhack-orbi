// The tabletop, its paper slots and camera are shared. Location-specific reverse
// angles are built on first use and struck before the player stands up.
window.createWorkStage=function(J){
 const {T,C,room,group,box,mesh,ball,cyl,link,tex,surface,text,PI,props,table}=J;
 const chair=room.getObjectByName('Visitor_chair'),lamp=props.getObjectByName('Bankers_lamp');
 const people=new Map(),sets=new Map(),live=[];
 const propRoot=group('Practical_sets',room);
 const pad=group('Visitor_chair_2',propRoot,.752,0,-.918,-.291);
 const secondChair=chair.clone();secondChair.position.set(0,0,0);secondChair.rotation.y=0;pad.add(secondChair);pad.visible=false;
 function letter(g,x,y,z,w,h,label,color='#fff2bf',bg=''){
  const map=tex(1024,160,(p,width,height)=>{
   if(bg){p.fillStyle=bg;p.fillRect(0,0,width,height)}
   p.textAlign='center';p.textBaseline='middle';
   text(p,label,width*.5,height*.506,Math.min(117,924/label.length),color,600)
  });
  const face=surface(g,x,y,z,w,h,map,false,true,!bg);face.material.side=T.FrontSide;
  return face
 }
 const brass='#d89c50',cream='#f5e9d3',pine='#255551',coffee='#71442e';
 const screen=new T.MeshBasicMaterial({color:'#bde4ef'}),led=new T.MeshBasicMaterial({color:'#feebaf'});
 function wall(g,m,panels=false){
  box(g,0,1.56,-1.996,7,3.4,.092,m);
  if(panels)for(let i=-34;i<=34;i++)box(g,i*.087,1.39,-1.944,.071,3.2,.047,i%3?'#98613c':'#a66a45');
  for(const y of [.192,2.535])box(g,0,y,-1.914,6.4,.035,.038,brass)
 }
 function chairBack(g,x,y,z,m){
  C.block(g,x,y,z,.78,.9,.174,.068,m);
  C.block(g,x,y+.53,z-.024,.457,.278,.213,.075,m);
  C.block(g,x,y-.52,z+.23,.79,.185,.671,.078,m)
 }
 function car(g){
  // Actual seat bolsters, seams, light strip, laptop case and a moving landscape.
  const leather='#264353',trim='#bb9979';
  box(g,0,.201,-.791,3.95,.12,3.33,'#273942');
  box(g,0,1.837,-.804,3.88,.137,3.42,'#c09e7e');
  box(g,0,1.754,-.941,2.15,.032,.279,'#837366');
  box(g,-.016,1.732,-.921,.51,.019,.112,led);
  for(const a of [-1,0,1]){
   chairBack(g,a*.795,.987,-1.297,leather);
   for(const side of [-1,1])C.block(g,a*.795+side*.35,.913,-1.193,.068,.742,.088,.032,'#355262','y',2);
   for(let i=0;i<4;i++)box(g,a*.795,1.164-i*.077,-1.198,.554,.003,.006,trim);
  }
  box(g,0,.684,-1.615,5,.955,.081,'#25363c');
  box(g,0,1.637,-1.684,5,.226,.091,leather);
  for(const x of [-1.26,-.477,.477,1.26]){
   const pillar=C.block(g,x,1.261,-1.572,.083,1.051,.111,.038,leather);
   pillar.rotation.z=x*.18
  }
  const route=tex(1536,360,(p,w,h)=>{
   const bg=p.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#75c8ee');bg.addColorStop(1,'#fff0c0');
   p.fillStyle=bg;p.fillRect(0,0,w,h);
   for(let j=0;j<40;j++){
    const x=j*39,y=48+Math.cos(j*1.3)*46+j%4*34;
    p.fillStyle=['#88abb9','#9cc5ca','#aacdd4'][j%3];p.fillRect(x,y,55,360);
    p.fillStyle='#cbe4de';for(let k=0;k<6;k++)p.fillRect(x+5,y+8+k*18,29,5)
   }
   for(let j=0;j<63;j++){
    p.fillStyle=['#3c8782','#629e7c','#749f60'][j%3];p.beginPath();
    p.arc(j*25,210+23*Math.cos(j),27+22*(j%4),0,PI*2);p.fill()
   }
   p.fillStyle='#eddda9';p.fillRect(0,258,w,28);
   for(let j=0;j<24;j++)p.fillRect(36+j*64,260,13,100)
  });
  route.wrapS=T.RepeatWrapping;route.repeat.x=2;
  surface(g,0,1.247,-1.85,7.5,1.094,route,false,true);
  const bag=group('Laptop_case',g,.133,.809,-.131,-.156);
  C.board(bag,0,0,0,.711,.134,.432,.058,.028,coffee);
  C.board(bag,0,.044,0,.714,.023,.434,.047,.007,trim);
  for(const x of [-.25,.25])box(bag,x,.068,0,.051,.009,.434,'#8c4f32');
  box(bag,0,.071,.092,.14,.009,.037,brass);
  return (t,still)=>{if(!still)route.offset.x=-t*.081}
 }
 function lab(g){
  wall(g,'#a6c7cb');
  for(let i=-5;i<=6;i++){
   C.block(g,i*.494,1.315,-1.905,.482,2.612,.057,.014,i< -2?'#426b76':'#c0d7dd');
   box(g,i*.494+.227,1.315,-1.868,.018,2.611,.021,screen)
  }
  box(g,0,1.81,-1.812,3.812,.306,.073,'#174c5b');
  letter(g,.105,1.827,-1.769,1.608,.213,'未 来 矩 阵    /    ROBOTICS');
  for(let i=0;i<5;i++)box(g,.255+i*.272,1.225,-1.772,.164,.601,.062,i%2?'#3b6973':'#49918f');
  // The demonstration robot can close its gripper around the sample cube.
  const demo=group('Handling_demo',g,-.874,.47,-1.472,.23);
  cyl(demo,0,0,0,.392,.456,.12,pine,32);
  cyl(demo,0,.07,0,.372,.372,.023,screen,32);
  cyl(demo,0,.246,0,.086,.176,.312,'#293a4b',18);
  C.block(demo,0,.562,0,.449,.495,.357,.105,'#eff3f3','y',3);
  C.block(demo,0,.535,.18,.243,.174,.045,.027,pine);
  for(let j=-2;j<3;j++)box(demo,.037*j,.536,.21,.014,.087,.009,screen);
  cyl(demo,0,.813,0,.102,.111,.125,'#273744',18);
  const head=group('Robot_head',demo,0,.953,.024);
  C.block(head,0,0,0,.441,.326,.364,.09,'#f1f3ec','x',4);
  C.block(head,0,.006,.156,.392,.228,.104,.047,'#1e3546','x',3);
  for(const a of [-1,1]){
   C.block(head,a*.082,.018,.212,.043,.084,.018,.009,screen);
   cyl(head,a*.231,0,0,.076,.075,.036,pine,18).rotation.z=PI/2;
   ball(demo,a*.249,.697,.01,.102,.102,.104,'#273744');
   link(demo,[a*.25,.7,.01],[a*.328,.397,.086],.075,'#f4f4ed');
   ball(demo,a*.33,.395,.086,.078,.078,.078,pine)
  }
  const arm=group('Gripper',demo,-.33,.395,.086);
  link(arm,[0,0,0],[.047,.137,.283],.061,'#f4f4ed');
  ball(arm,.05,.143,.291,.06,.057,.066,pine);
  for(const a of [-1,1])C.block(arm,.046+a*.064,.152,.37,.038,.103,.16,.015,pine);
  const parcel=C.block(arm,.047,.151,.389,.093,.114,.102,.008,'#ef853c');
  link(demo,[.33,.4,.086],[.277,.453,.303],.059,'#e5ece9');
  ball(demo,.277,.455,.324,.066,.053,.064,pine);
  for(const o of [head,arm])o.traverse(v=>{v.userData.live=true});
  batchStatic(T,head);batchStatic(T,arm);
  return (t,still)=>{
   const f=still?.6:.5+.5*Math.sin(1.93*t);
   arm.rotation.x=-.28-.87*f;arm.rotation.y=.24*f;head.rotation.y=-.309+.39*f;
   head.rotation.x=.255-.18*f;parcel.rotation.y=.38+f*.156
  }
 }
 function tribunal(g,kind){
  if(kind==='lift'){
   wall(g,'#493f36');
   // The final offer is in the hall, not at the conference table. Two real
   // sliding leaves reveal the rear brass handrail; the display stays at 01.
   const doors=[],brushed='#ada79c',edge='#625345',wallTint='#cec0a0';
   box(g,0,1.174,-1.907,1.849,2.34,.048,'#695e4c');
   box(g,0,.998,-1.836,1.75,.046,.063,brass);
   for(let j=-4;j<=4;j++)box(g,j*.185,1.75,-1.868,.009,1.18,.018,edge);
   box(g,0,2.268,-1.785,1.824,.046,.124,led);
   for(const a of [-1,1]){
    const door=group('Lift_leaf_'+a,g,a*.454,1.169,-1.732);
    C.block(door,0,0,0,.898,2.336,.055,.008,brushed);
    for(const x of [-.431,.431])box(door,x,0,.029,.008,2.329,.004,'#e7d9c0');
    door.traverse(o=>{o.userData.live=true});doors.push(door);
    box(g,a*2.07,1.56,-1.636,2.314,3.37,.08,wallTint);
    box(g,a*.938,1.176,-1.614,.091,2.39,.14,edge);
    box(g,a*.971,1.176,-1.532,.011,2.39,.015,brass)
   }
   box(g,0,2.36,-1.615,2.102,.085,.15,edge);
   box(g,0,2.731,-1.639,2.031,.661,.08,wallTint);
   box(g,0,2.078,-1.606,.51,.169,.087,'#2b3838');
   letter(g,0,2.084,-1.558,.508,.089,'▲    0 1','#ffc966');
   C.block(g,1.108,1.264,-1.561,.14,.382,.037,.018,edge);
   for(const a of [-1,1])ball(g,1.108,1.267+a*.079,-1.532,.033,.033,.015,a<0?led:brushed);
   let openedAt=null;
   return (t,still)=>{
    openedAt??=t;
    const p=still?1:T.MathUtils.smoothstep(t-openedAt,.22,1.75);
    for(const [i,o] of doors.entries())o.position.x=(i?1:-1)*(.454+.77*p)
   }
  }
  wall(g,'#623b2e',true);
  const court=kind==='court';
  C.block(g,0,1.566,-1.836,2.074,1.447,.14,.025,court?'#772e25':'#1e554f');
  for(const a of [-1,1]){
   box(g,a*1.002,1.57,-1.757,.012,1.39,.016,brass);
   box(g,0,1.57+a*.674,-1.757,1.999,.014,.016,brass)
  }
  letter(g,.35,1.749,-1.75,1.035,.199,court?'审  判  庭':'调  解  室');
  if(court){
   for(let i=-1;i<2;i++)C.block(g,i*.732,1.075,-1.592,.558,.668,.137,.044,'#4d2921');
   C.block(g,0,.936,-1.41,3.356,.298,.243,.023,'#563323');
   box(g,0,1.087,-1.41,3.427,.034,.29,'#874834');
   C.block(g,-.904,1.172,-1.405,.349,.14,.087,.01,'#632f21');
   letter(g,-.904,1.172,-1.356,.335,.087,'审 判 员')
  }
 }
 function meal(g,_,note){
  wall(g,'#9cbb9b');box(g,0,1.421,-1.866,3.83,.91,.036,'#efd9a3');
  for(let j=-8;j<=8;j++)box(g,j*.218,1.441,-1.822,.093,1.067,.05,j%2?'#569586':cream);
  C.block(g,.359,1.687,-1.674,1.326,.226,.057,.021,pine);
  letter(g,.359,1.687,-1.629,1.202,.175,'午 间 小 厨    /    12 : 00');
  C.board(g,0,.769,0,2.38,.015,1.24,.031,.002,'#e9bb73');
  const tray=group('Lunch_set',g,-.048,.777,-.18,.044);
  C.board(tray,0,.015,0,.66,.04,.404,.039,.009,coffee);
  C.board(tray,0,.03,0,.636,.018,.389,.034,.007,'#e8aa72');
  C.turn(tray,-.134,.04,0,[[0,0],[.051,0],[.068,.021],[.091,.081],[.086,.091],[.08,.076],[.043,.015],[0,.015]],cream,32);
  ball(tray,-.134,.124,0,.086,.028,.086,'#fffbee');
  cyl(tray,.071,.057,0,.106,.08,.032,cream,26);
  for(let k=0;k<22;k++){
   const a=k*2.4,r=.065*Math.sqrt(k/22);
   ball(tray,.073+Math.cos(a)*r,.098-.28*r,Math.sin(a)*r,.023,.019,.021,['#5f863b','#b46133','#ed952e'][k%3])
  }
  for(let i=0;i<2;i++)link(tray,[.215+i*.018,.045,.15],[.218+i*.024,.049,-.156],.005,pine);
  const second=tray.clone();second.position.set(.733,.777,-.132);second.rotation.y=-.145;g.add(second);
  const nearby=tray.clone();nearby.position.set(-.014,.777,.36);nearby.rotation.y=PI-.132;g.add(nearby);
  const cup=group('Soup',g,-.473,.777,-.156);
  cyl(cup,0,.036,0,.071,.046,.072,cream,28);cyl(cup,0,.069,0,.065,.065,.003,'#bb7439',26);
  const tea=cup.clone();tea.position.set(.419,.777,.334);g.add(tea);
  const cutlery=group('Utensils',g,-.792,.779,-.119);
  cyl(cutlery,0,.107,0,.079,.063,.214,'#875532',26);
  for(let j=0;j<17;j++){
   const a=j*2.4,x=Math.cos(a),z=Math.sin(a),y=.36+.035*Math.cos(a*3);
   link(cutlery,[.036*x,.202,.036*z],[.117*x,y,.104*z],.007,j%2?pine:coffee)
  }
  const phone=group('Lunch_reminder',g,.705,.794,.352,-.203);
  C.board(phone,0,0,0,.162,.025,.293,.017,.005,'#183633');
  const lock=tex(512,928,(p,w,h)=>{
   p.fillStyle='#235457';p.fillRect(0,0,w,h);
   p.textAlign='center';text(p,'12:00',w/2,227,125,'#fffbe7',600);
   p.fillStyle='#fff8dd';p.beginPath();p.roundRect(17,338,478,385,34);p.fill();
   p.textAlign='left';text(p,note.title,41,428,52,'#14564d',700);
   const v=note.lines.join('').replaceAll(' ','');
   for(let i=0;i<3;i++)text(p,v.slice(i*8,i*8+8),41,521+67*i,50,'#36403b',500);
   p.fillStyle='#e3f4da';p.fillRect(167,876,178,12)
  });
  surface(phone,0,.0131,0,.149,.274,lock,true,true)
 }
 function video(g){
  // The bezel, the two callers and the two rooms all live in 3D. The width
  // of the back wall is the aperture projected out to the farthest plane.
  const rim='#162d38',mid=.172,front=-.43;
  C.block(g,mid,.785,front,.424,.021,.21,.01,rim);
  box(g,mid,.835,front-.043,.087,.122,.062,rim);
  const feed=group('Video_feeds',g,mid,1.198,front);
  for(const side of [-1,1]){
   const back=side<0?'#407376':'#516c88';
   C.block(feed,side*.445,-.049,-.9,.889,1.026,.038,.008,new T.MeshBasicMaterial({color:back}));
   for(let j=0;j<5;j++)box(feed,side*(.072+j*.183),-.049,-.866,.035,1,.023,new T.MeshBasicMaterial({color:side<0?'#528688':'#6382a2'}));
   C.block(feed,side*.602,0,0,.027,.745,.048,.009,rim);
   C.block(feed,0,side*.361,0,1.228,.035,.048,.01,rim);
  }
  box(feed,0,-.039,.014,.009,.689,.014,rim);
  box(feed,0,-.298,.007,1.201,.116,.037,rim);
  const labels=tex(1536,134,()=>{});
  surface(feed,0,-.298,.028,1.171,.106,labels,false,true);
  ball(feed,0,.361,.024,.006,.006,.006,led);
  return Object.assign(()=>{}, {label(a,b){
   const p=labels.image.getContext('2d');
   p.fillStyle='#122e35';p.fillRect(0,0,1536,134);
   const caption=(n,c,x)=>{
    p.fillStyle=c;p.beginPath();p.arc(x+15,67,14,0,2*PI);p.fill();
    text(p,n,x+61,85,51,c,600)
   };
   caption(ROTATION.cast[a][0]+'  ·  视频通话','#a7f0da',75);
   caption(ROTATION.cast[b][0]+'  ·  静音','#fff0cd',831);
   labels.needsUpdate=true
  }})
 }
 function decor(kind,note){
  if(!['car','lab','court','mediation','lift','video','lunch'].includes(kind))return null;
  if(sets.has(kind))return sets.get(kind);
  const root=group('Set_'+kind,propRoot);
  const animate=({car,lab,lunch:meal,video}[kind]||tribunal)(root,kind,note);
  root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});
  batchStatic(T,root);
  const set={root,animate};sets.set(kind,set);return set
 }
 let set=null,t=0,last=0,kind='',stamp='',review=false;
 function get(k){
  if(!people.has(k))people.set(k,makeColleague(J,k));
  return people.get(k)
 }
 function seat(k,x,y,z,a,scale,silent,note=null){
  if(!k||['orbi','self'].includes(k))return;
  const model=get(k);model.actor.position.set(x,y,z);model.actor.scale.setScalar(scale);
  model.actor.visible=true;model.actor.rotation.y=a;model.stand(!!note,note);live.push({model,silent});
  if(!silent)model.speak(t)
 }
 function place(stage,view){
  review=view==='review';
  const key=stage?[stage.id,stage.set,stage.speaker,stage.peer,view==='roam',review].join('|'):'none';
  if(key===stamp)return;stamp=key;
  for(const {model} of live)model.actor.visible=false;live.length=0;
  if(set)set.root.visible=false;
  pad.visible=false;table.visible=props.visible=chair.visible=lamp.visible=true;
  kind=stage?.set||'';set=null;
  if(!stage||kind==='home')return;
  const away=view==='roam';
  if(away&&kind!=='office'&&kind!=='phone')return;
  set=decor(kind,stage.notice);if(set)set.root.visible=true;
  const remote=kind==='video',ride=kind==='car',lunch=kind==='lunch';
  if(ride||lunch)props.visible=false;
  if(ride)table.visible=false;
  if(remote||ride)chair.visible=false;
  if(['lab','court','mediation','lift','video'].includes(kind))lamp.visible=false;
  const distance=kind==='phone'||stage.speaker==='self';
  const actor=distance?stage.peer:stage.speaker,peer=distance?null:stage.peer;
  if(kind==='lift'){
   chair.visible=props.visible=table.visible=false;
   seat(actor,-.367,.304,-.932,.32,1,review,stage.pocket[actor]);
   seat(peer,.452,.304,-1.063,-.34,1,true,stage.pocket[peer]);
   return
  }
  if(remote){
   seat(actor,-.205,.313,-.921,.133,.76,review);
   seat(peer,.549,.313,-.921,-.133,.76,true);
   set.animate.label(actor,peer);
   return
  }
  seat(actor,-.05,lunch?.023:0,-.99,.055,1,!!distance||review);
  if(peer&&!ride){
   pad.visible=true;
   seat(peer,.752,lunch?.023:0,-.918,-.291,1,true)
  }
 }
 function update(now,camera,mode,still){
  const delta=last?Math.min(.061,(now-last)*.001):0;last=now;
  if(!room.visible||(!live.length&&!set))return false;
  if(!still)t+=delta;
  set?.animate?.(t,still);
  for(const {model,silent} of live)model.animate(t,still,silent,review&&kind==='office'?'report':mode);
  return !still
 }
 return {place,update,nod(){live[0]?.model.speak(t)},get cast(){return live.map(o=>o.model.actor.userData.identity)},get location(){return kind}}
};
