// Original explorable waterfront. Coordinates are in metres; -Z points to the water.
window.buildHarbor=function(J){
 const {T,scene,group,mesh,box,cyl,slab,tex,surface,link,rand,PI,room,props,home}=J;
 const root=group('Harbor_walk',scene),town=group('Promenade',root),trees=group('Orchard',root);
 const far=group('Across_the_bay',root),sky=group('Cirrus',root),details=group('Quayside',root);
 root.visible=true;
 const blocks=[],leaf=new T.IcosahedronGeometry(1,1);
 const pearl='#fff0c8',sienna='#b96639',ink='#235356',pine='#296b64',wood='#a15c38',gold='#ffbc52',brick='#cc6942';
 const flat=c=>new T.MeshBasicMaterial({color:c});
 const rock=(o,x,y,z,a,b,d,c)=>mesh(o,leaf,c,x,y,z,a,b,d);
 function rect(x,z,a,d){blocks.push([x-a/2,x+a/2,z-d/2,z+d/2])}
 function label(o,x,y,z,w,h,title,sub,bg=ink,col=pearl,rot=0){
  const c=tex(768,224,(p,W,H)=>{
   p.fillStyle=bg;p.fillRect(0,0,W,H);p.strokeStyle=col;p.lineWidth=3;
   p.beginPath();p.roundRect(12,12,W-24,H-24,16);p.stroke();
   p.textAlign='center';p.fillStyle=col;p.font='bold '+Math.min(96,640/title.length)+'px KaiTi,"Microsoft YaHei"';
   p.fillText(title,W/2,sub?121:147);
   if(sub){p.font='600 30px "Microsoft YaHei"';p.fillText(sub,W/2,182)}
  });
  const a=surface(o,x,y,z,w,h,c,false,true);a.rotation.y=rot;return a
 }
 const day=new T.HemisphereLight(0xfff8f4,0xffecd3,2.43);
 const sun=new T.DirectionalLight(0xffeac9,2.25);sun.position.set(-14,19,10);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-21,right:21,bottom:-20,top:20,near:.1,far:62});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00032;sun.shadow.normalBias=.018;
 root.add(day,sun,sun.target);
 const skyMap=tex(12,1024,(p,w,h)=>{
  const g=p.createLinearGradient(0,0,0,h);
  for(const [u,c] of [[0,'#468cc8'],[.29,'#53a8e3'],[.415,'#7acdf1'],[.478,'#c3ebf3'],[.50,'#ffebc2'],[1,'#85c3cd']])g.addColorStop(u,c);
  p.fillStyle=g;p.fillRect(0,0,w,h)
 });
 const dome=mesh(sky,new T.SphereGeometry(68,40,24),new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,depthWrite:false}),0,0,0);
 dome.castShadow=false;dome.renderOrder=999;
 for(let i=0;i<23;i++){
  const t=i*PI*2/23,x=43*Math.sin(t),z=43*Math.cos(t),h=5+rand()*11,w=1.8+rand()*3;
  for(let j=-2;j<3;j++){
   const b=w*(.21+rand()*.4);
   const puff=rock(sky,x+j*.75*w*Math.cos(t),h+b*.56,z-j*.75*w*Math.sin(t),w*.95,b,w*.95,flat('#fffcf0'));puff.castShadow=false;
  }
  rock(sky,x,h,z,w*2.59,.37,w*1.6,flat('#fffbea')).castShadow=false;
 }
 for(let j=-17;j<=17;j++){
  const x=j*2.33,z=-39-rand()*8,w=1.35+rand()*1.73,h=1.8+rand()**2*9.3;
  const c=['#9fb9c6','#b1cdd3','#b6c3cd','#c9d4d1','#edddbc'][Math.floor(rand()*5)];
  box(far,x,h/2-1,z,w,h,2.7,flat(c));
  box(far,x-w*.4,h/2-1,z+1.38,.19*w,h,.1,flat('#fff2cf'));
  for(let i=1;i<h-1;i+=.83)box(far,x+.15,i,z+1.42,w*.68,.32,.06,flat('#83abbc'))
 }
 const tower=group('Lantern_tower',far,5,0,-38);
 for(let i=0;i<32;i++){
  const r=.68+((i-21)/25)**2*1.46;
  cyl(tower,0,i*.53,0,r,r+.025,.59,flat(i%2?'#83a8b7':'#b1c9cf'),15)
 }
 cyl(tower,0,16.85,0,1.09,.89,.65,flat('#efd1ad'),24);
 cyl(tower,0,18.25,0,.03,.14,2.89,flat('#6989a1'),9);
 for(let j=0;j<90;j++){
  const x=-41+j*.94;
  rock(far,x,.13,-32-rand()*2,2.4,.55+rand()*1.18,2,flat(j%3?'#87b6a0':'#b1c67e'))
 }
 const bridge=group('Suspension_bridge',far,-6,0,-26);
 box(bridge,0,2.07,0,76,.34,.91,flat('#7395a8'));
 for(let i=-32;i<=34;i+=7)if(i< -16||i>12)box(bridge,i,.84,0,.33,2.47,.46,flat('#7395a8'));
 for(const x of [-10,5]){
  box(bridge,x,3.45,0,.41,8.26,.54,flat('#7993a5'));
  box(bridge,x-.11,3.45,.29,.091,8.26,.05,flat('#ffdfb3'));
  for(let j=-12;j<12;j++){
   const a=j*.625,b=(j+1)*.625,H=t=>2.26+4.84*(1-Math.abs(t)/7.5)**2;
   link(bridge,[x+a,H(a),0],[x+b,H(b),0],.047,flat('#617f96'));
   link(bridge,[x+a,2,0],[x+a,H(a),0],.026,flat('#a1b5c1'))
  }
 }
 box(town,0,-.48,-10,98,.1,88,flat('#59bace'));
 const ripples=group('Tide',root);
 for(let i=0;i<600;i++){
  const x=rand()*57-28.5,z=-8-rand()*26;
  box(ripples,x,-.406,z,rand()*1.59+.14,.014,.02+rand()*.095,flat(['#fff6d9','#a5e8e7','#8ddbdc','#6ac6d5'][i%4]))
 }
 far.traverse(o=>{o.castShadow=false;o.receiveShadow=false});
 // Terracotta promenade, stone edging and a timber pier.
 box(town,0,-.29,2,32,.55,20,'#d4a178');
 const paving=tex(1024,1024,(p,w,h)=>{
  p.fillStyle='#d9aa7a';p.fillRect(0,0,w,h);
  for(let j=0;j<8;j++)for(let i=-1;i<5;i++){
   const x=256*i+128*(j%2),y=j*128;
   p.fillStyle=['#eec38a','#f1ce98','#f4ce9c','#f4d5a3','#f1c892'][Math.floor(rand()*5)];
   p.beginPath();p.roundRect(x+1,y+1,253,125,6);p.fill();
   p.fillStyle='#ffeecc9c';p.fillRect(x+6,y+3,244,2);
   for(let k=0;k<18;k++){p.fillStyle='#a3592012';p.fillRect(x+rand()*244,y+rand()*123,rand()*6,3)}
  }
 });
 paving.wrapS=paving.wrapT=T.RepeatWrapping;paving.repeat.set(4.5,2.8125);
 surface(town,0,0,2,32,20,paving);
 for(const s of [-1,1]){
  for(let j=-7;j<12;j++)box(town,s*2.35,.002,j,.185,.01,.973,j%3?brick:wood);
  for(let i=0;i<7;i++){
   const x=s*(2.1+i*2.18);
   cyl(details,x,.41,-7.83,.078,.115,.89,pine,10);cyl(details,x,.889,-7.83,.122,.12,.064,gold,10);
   if(i<6)for(let h of [.33,.76])box(details,x+s*1.09,h,-7.83,2.19,.059,.059,ink)
  }
 }
 box(town,0,-.18,-11.09,4.07,.29,6.48,wood);
 for(let i=0;i<16;i++)box(town,0,-.019,-8.15-i*.39,4.08,.058,.378,i%2?'#bd8257':'#ca8c58');
 for(const s of [-1,1])for(let i=0;i<4;i++){
  const z=-8-i*2.02;
  cyl(details,s*1.98,.164,z,.11,.133,1.45,wood,12);
  cyl(details,s*1.98,.828,z,.125,.125,.08,pearl,12);
  if(i<3)link(details,[s*1.98,.682,z],[s*1.98,.682,z-2.02],.043,'#f1c697')
 }
 function lawn(x,z,w,d){
  box(town,x,.044,z,w,.119,d,'#dfc392');box(town,x,.126,z,w-.14,.086,d-.14,'#94bf64');
  rect(x,z,w,d);
  for(let i=0;i<w*d*1.86;i++){
   const xx=x+(rand()-.5)*(w-.26),zz=z+(rand()-.5)*(d-.26);
   rock(trees,xx,.239,zz,.112,.084,.116,['#f88e59','#ffe068','#ffedbc','#fcc6ae','#73a244'][i%5])
  }
 }
 function tree(x,z,r=1){
  rect(x,z,.6,.6);
  // Keep the whole canopy above the eye capsule, even on the short trees by the pier.
  const lift=Math.max(0,2.036-1.453*r);
  cyl(trees,x,1.36*r+lift*.5,z,.098*r,.223*r,2.78*r+lift,wood,9);
  for(let i=0;i<8;i++){
   const a=i*PI*.25,r1=1.1*r,h=(2.5+rand()*.68)*r+lift;
   const xx=x+Math.cos(a)*r1*.83,zz=z+Math.sin(a)*r1*.83;
   link(trees,[x,1.52*r+lift,z],[xx,h,zz],.069*r,wood);
   rock(trees,xx,h,zz,r1,r1*.93,r1,['#4d9557','#639f50','#87af42','#6ba445'][i%4]);
   rock(trees,xx-.28*r,h+.55*r,zz+.12*r,.81*r,.72*r,.9*r,i%2?'#a5c955':'#90b745')
  }
  rock(trees,x,3.68*r+lift,z,1.32*r,1.19*r,1.35*r,'#96c445');
  rock(trees,x-.46*r,4.12*r+lift,z+.27*r,1.03*r,.8*r,.93*r,'#b2d45f')
 }
 for(const s of [-1,1]){
  lawn(s*7.85,6.82,7.75,2.04);tree(s*5.88,6.7,1.23);tree(s*10,6.74,1.26);
  lawn(s*13.95,-.5,2.34,10.5);tree(s*13.93,1.1,1.38);tree(s*13.87,-3.42,1.24);
  lawn(s*11.73,-6.23,2.17,1.63);tree(s*11.62,-6.35,.92);
  tree(s*2.39,-4.86,.745);tree(s*11.24,1.62,1.12);
  for(let i=0;i<5;i++)tree(s*(1.45+3.12*i),11.18,1.15+rand()*.51)
 }
 function lamp(x,z){
  rect(x,z,.31,.31);
  cyl(details,x,1.28,z,.042,.083,2.56,ink,12);cyl(details,x,.24,z,.102,.175,.46,pine,12);
  cyl(details,x,2.6,z,.19,.15,.48,flat('#fff4ac'),6);cyl(details,x,2.918,z,.073,.328,.208,pine,6);
  for(const y of [2.32,2.84])cyl(details,x,y,z,.204,.204,.046,gold,6);
  rock(details,x,3.092,z,.079,.111,.079,gold)
 }
 for(const s of [-1,1]){lamp(s*2.77,4.01);lamp(s*2.68,-6.75);lamp(s*3.41,9.62)}
 function bench(x,z){
  rect(x,z,2.34,.69);
  for(let i=0;i<4;i++)box(details,x,.472,z-.243+.17*i,2.34,.078,.154,sienna);
  for(let i=0;i<3;i++)box(details,x,.651+.16*i,z-.32,2.29,.134,.086,'#cc7c4a');
  for(let side of [-1,1]){
   box(details,x+side*.91,.5,z-.32,.094,1.06,.11,ink);
   box(details,x+side*.91,.214,z+.212,.094,.49,.11,ink)
  }
 }
 bench(-4.46,5.16);bench(4.46,5.16);
 const doors=[];
 function shop(s,name){
  const x=6.84*s,z=-2,w=6.46,d=6.16;
  const c=s<0?pine:'#9d5130',roof=s<0?'#288a83':'#c85536',o=group(name,town,x,0,z);
  const wall=s<0?'#ffdfac':'#ffedcd';
  // The doorway is an actual gap. The same metre coordinates define the mesh and collision hull.
  rect(x,-5.41,w,.36);
  for(const side of [-1,1]){
   rect(x+side*3.038,-2.41,.626,6.18);
   rect(x+side*2.137,.35,2.24,.87);
   box(o,side*2.134,1.35,2.548,2.196,2.7,.16,wall);
   box(o,side*2.134,.35,2.56,2.196,.70,.21,c);
   if(!(s>0&&side<0)){
    box(o,side*3.127,1.452,-.483,.2,2.907,d,wall);
    box(o,side*3.129,.34,-.483,.22,.68,d,c)
   }
   box(o,side*2.08,1.54,2.439,1.61,1.62,.085,c);
   box(o,side*2.08,1.54,2.39,1.46,1.48,.058,'#89b6bb');
   for(let j=-1;j<2;j++)box(o,side*2.08+j*.48,1.54,2.348,.032,1.48,.032,pearl);
   box(o,side*2.08,1.58,2.35,1.47,.033,.037,pearl)
  }
  label(o,0,1.6,-3.581,1.96,.681,s<0?'窗边书屋':'湾畔律所','入口在临街一侧',c,pearl,PI);
  box(o,0,2.76,2.548,w,.348,.16,wall);
  box(o,0,3.916,-.483,w,2.065,d,wall);
  box(o,0,2.97,-.483,w,.13,d,c);
  if(s<0)box(o,0,1.405,-3.472,w,2.84,.176,wall);
  else{
   box(o,1.034,1.405,-3.472,4.402,2.84,.176,wall);
   box(o,-2.19,.376,-3.472,2.1,.752,.176,c)
  }
  for(const y of [2.87,4.95])box(o,0,y,-.483,w+.36,.179,d+.27,c);
  for(let j=0;j<6;j++)box(o,0,5.1+j*.2,-.483,w+.72-j*.37,.23,d+.72-j*.84,roof);
  box(o,1.87,5.59,-.5,.56,1.92,.63,brick);box(o,1.87,6.57,-.5,.71,.16,.72,c);
  const panes=tex(512,512,(p,W,H)=>{
   const g=p.createLinearGradient(0,0,0,H);g.addColorStop(0,'#42888b');g.addColorStop(.58,'#82bdbe');g.addColorStop(1,'#528584');p.fillStyle=g;p.fillRect(0,0,W,H);
   for(let j=0;j<2;j++){
    let a=4;const b=H-12-j*144;
    while(a<500){
     const bw=11+rand()*21,h=58+rand()*69;
     p.fillStyle=['#446969','#3d7173','#588080','#527676','#9ca586'][Math.floor(rand()*5)];
     p.fillRect(a,b-h,bw,h);p.fillStyle='#dacda183';p.fillRect(a+3,b-h+13,bw-5,4);a+=bw+2
    }
    p.fillStyle='#53645f';p.fillRect(0,b,W,14)
   }
   p.fillStyle='#ddf8ef42';
   for(const a of [-100,39,370]){
    p.beginPath();p.moveTo(a+188,0);p.lineTo(a+254,0);p.lineTo(a-66,H);p.lineTo(a-132,H);p.fill()
   }
  });
  if(s===1){
   // One-sided street reflections mask a closed room from outside without occluding the vista inside.
   for(let j=-2;j<=2;j++){
    const xx=surface(o,-3.228,1.64,j*1.19-.48,1.19,2.21,panes,false,true);
    xx.rotation.y=-PI/2;xx.material.side=T.FrontSide;
    box(o,-3.242,1.671,j*1.19-.99,.057,2.18,.052,pine)
   }
   box(o,-3.202,.292,-.51,.067,.614,d,c);
   box(o,-3.202,2.776,-.51,.067,.178,d,c);
   const back=surface(o,-2.19,1.703,-3.569,2.1,2.022,panes,false,true);
   back.rotation.y=PI;back.material.side=T.FrontSide
  }
  const door={x,leaves:[],offset:0,speed:0};doors.push(door);
  for(const side of [-1,1]){
   for(const y of [1.58,3.88]){
    const h=y<2?1.65:1.48;
    for(const dir of [-1,1]){
     const back=dir<0,at=back?-3.57:2.661;
     if(!(back&&side<0&&s>0&&y<2)){
      box(o,side*2.06,y,at,1.65,h,.092,c);
      const pane=surface(o,side*2.06,y,at+dir*.052,1.45,h-.165,panes,false,true);
      if(back)pane.rotation.y=PI;
      for(const off of [-.315,.315])box(o,side*2.06+off,y,at+dir*.085,.06,h,.088,pearl);
      box(o,side*2.06,y+.13,at+dir*.079,1.65,.07,.088,pearl);
      box(o,side*2.06,y-h*.53,at+dir*.119,1.89,.134,.216,pearl)
     }
     if(s>0&&side<0&&y<2)continue;
     box(o,side*3.245,y,dir*1.32-.482,.16,h,1.61,c);
     box(o,side*3.34,y,dir*1.32-.482,.061,h-.15,1.41,'#7db6bd');
     box(o,side*3.39,y,dir*1.32-.482,.063,.067,1.52,pearl);
     box(o,side*3.39,y,dir*1.32-.482,.063,h,.06,pearl)
    }
   }
   box(o,side*3.154,2.48,2.577,.219,4.92,.245,pearl);
   // Inner sliding doors run behind the jamb, with enough clearance from the player capsule.
   const panel=group('Slide_'+side,root,x+side*.5,0,.235);
   door.leaves.push(panel);
   box(panel,0,1.31,0,1.004,2.62,.098,c);
   box(panel,0,1.66,0,.794,1.51,.118,'#548a8d');
   box(panel,0,.493,0,.736,.473,.118,wood);
   box(panel,-side*.37,1.16,0,.065,.43,.215,gold);
   for(const y of [1.25,2.07])box(panel,0,y,0,.832,.036,.142,pearl);
   panel.traverse(o=>{if(o.isMesh)o.castShadow=false});batchStatic(T,panel);
   box(o,side*1.067,1.372,2.551,.147,2.735,.744,pearl);
   box(o,side*2.07,.725,2.926,1.584,.243,.296,wood);
   box(o,side*2.07,.819,2.933,1.639,.044,.321,c);
   for(let j=0;j<26;j++){
    const xx=side*2.07+(rand()-.5)*1.49;
    rock(o,xx,.844+rand()*.07,2.963,.134,.102,.13,j%3?'#6d9f50':'#97b84c');
    rock(o,xx,.927+rand()*.117,3.009,.066,.063,.073,[pearl,'#ed874e','#fcad46','#fff4bb'][j%4])
   }
  }
  for(let i=-8;i<=8;i++){
   const color=i%2===0?roof:pearl;
   box(o,.38*i,2.84,3.014,.381,.115,1.238,color).rotation.x=.32;
   box(o,.38*i,2.586,3.548,.38,.223,.067,color)
  }
  box(o,0,3.88,2.705,2.42,1.09,.22,c);
  label(o,0,3.885,2.825,2.37,1.013,name,s<0?'MORNING  /  01':'LAW  /  02',c);
  const blade=group('Wayfinding',o,-s*3.73,2.14,2.838,-s*.68);
  box(blade,0,0,0,1.45,.588,.086,c);
  label(blade,0,0,.046,1.413,.55,s<0?'← 书屋':'律所 →','',c);
  label(blade,0,0,-.046,1.413,.55,'栈桥　↑','',c,pearl,PI);
  for(let j=0;j<2;j++)box(o,-s*(3.12+.40*j),2.666,2.71,.058,.72,.07,c);
  box(o,0,2.607,2.202,2.18,.24,.06,c);
  label(o,0,2.6,2.158,1.3,.21,'返回街区','',c,pearl,PI);
  box(o,0,.013,2.83,1.91,.024,.64,c);
  for(let i=0;i<2;i++)box(o,0,.028,2.885+.088*i,1.67,.004,.021,pearl)
 }
 shop(-1,'窗边书屋');shop(1,'湾畔律所');
 // Back edge: a line of garden townhouses and garden walls, never an empty reverse shot.
 box(town,0,1.03,12,32,2.06,.34,'#edce95');
 for(let i=-4;i<=4;i++){
  const h=4.14+rand()*5.61,x=i*4.65;
  box(town,x,h/2,15,4.62,h,4,i%2?'#ffdf9f':'#f49f72');
  box(town,x,h,15,4.78,.39,4.33,i%2?brick:pine);
  for(let y=2.9;y<h-.54;y+=1.94)for(const j of [-1,1])box(town,x+j,y,12.98,1.23,1.43,.15,'#558493')
 }
 // Both desks stay in their own local coordinate systems, mounted in one continuous world.
 room.position.set(6.84,0,-2.5);
 home.position.set(-6.84,0,-3.82);
 const lobby=group('Return_wall',room),library=group('Reading_room',home);
 rect(6.84,-2.5,2.36,1.25);
 rect(6.79,-3.782,.756,1.211);
 rect(6.84,-4.941,5.78,.747);
 rect(-6.84,-3.939,2.53,1.516);
 rect(-6.84,-4.935,5.91,.893);
 for(const side of [-1,1]){
  const x=side*2.63;
  rect(-6.84+x,-2.037,.655,4.131);
  rect(side*6.84-2.16,.88,1.91,.49);
  rect(side*6.84+2.16,.88,1.91,.49);
  // Book store: cases around an open walking aisle.
  const bookcase=group('Library_'+side,library,x,0,1.53,side<0?PI*.5:-PI*.5);
  box(bookcase,0,1.302,-.185,3.92,2.606,.114,'#613e33');
  for(let j=0;j<5;j++)box(bookcase,j*.96-1.92,1.306,0,.073,2.61,.412,wood);
  for(let j=0;j<=6;j++)box(bookcase,0,j*.407+.132,.018,3.91,.052,.473,j===6?'#bc7241':'#c78b53');
  for(let j=0;j<6;j++)for(let h=-2;h<2;h++){
   const y=.159+j*.407;
   let p=h*.96+.04;
   while(p<(h+1)*.96-.12){
    const b=.04+rand()*.094,l=.199+rand()*.141;
    const color=['#396657','#486c78','#9b6447','#ae5145','#cb8d4f','#d0bc9d','#624945'][(rand()*7)|0];
    box(bookcase,p+b/2,y+l*.5,.023,b-.006,l,.281,color);
    box(bookcase,p+b/2,y+l*.739,.166,b-.014,.017,.004,pearl);
    box(bookcase,p+b/2,y+l*.327,.166,b-.014,.034,.004,'#e9c67d');
    p+=b
   }
  }
  box(library,side*2.045,1.414,-.719,1.58,2.831,.107,'#e7bd88');
  box(library,side*1.229,1.418,-.657,.092,2.86,.099,wood);
  box(library,side*.993,.345,.352,.116,.69,.107,wood);
  box(library,side*.993,.345,-.461,.116,.69,.107,wood);
  const flower=group('Ficus',library,side*1.755,0,.079);
  rect(-6.84+side*1.755,-3.741,.511,.519);
  cyl(flower,0,.25,0,.242,.188,.5,'#dc8856',18);
  cyl(flower,0,.488,0,.242,.242,.021,'#5d412d',18);
  for(let i=0;i<22;i++){
   const t=rand()*PI*2,r=.16+rand()*.238,y=.79+rand()*.76;
   const xx=Math.cos(t)*r,zz=Math.sin(t)*r;
   link(flower,[0,.48,0],[xx,y,zz],.013,pine);
   const leaf=rock(flower,xx,y,zz,.147,.209,.068,i%2?'#88b144':'#47905b');
   leaf.rotation.y=-t;leaf.rotation.z=-.632
  }
  box(lobby,side*2.789,.34,0,.038,.68,5.61,wood);
  box(lobby,side*2.787,.68,0,.038,.02,5.61,gold);
  box(lobby,side*2.737,2.722,-.026,.146,.088,5.837,wood);
  box(library,side*2.712,2.707,1.733,.299,.107,4.899,wood);

 }
 box(library,0,-.025,1.811,5.989,.072,4.901,'#d39559');
 box(library,0,2.81,-.74,4.89,.81,.121,'#e1b484');
 box(library,0,.355,-.74,4.84,.707,.164,'#ddad75');
 box(library,0,.017,2.035,2.395,.011,2.524,pine);
 for(const s of [-1,1]){
  box(library,s*1.139,.024,2.035,.012,.004,2.447,gold);
  box(library,0,.024,2.035+s*1.217,2.29,.004,.012,gold)
 }
 box(lobby,0,2.748,-.077,5.716,.038,5.695,'#ffecd5');
 box(library,0,2.752,1.554,5.873,.061,5.165,'#fff1d9');
 for(const z of [-1.593,.022,1.725]){
  box(lobby,0,2.711,z,5.425,.056,.087,wood);
  for(const s of [-1,1]){
   cyl(lobby,s*.871,2.672,z,.129,.139,.035,wood,18);
   cyl(lobby,s*.871,2.649,z,.101,.104,.018,flat('#fff8df'),18)
  }
 }
 box(lobby,0,.015,.027,3.041,.005,2.204,'#7b9a8a');
 for(const s of [-1,1]){
  box(lobby,s*1.471,.019,.027,.015,.003,2.102,'#e3cf98');
  box(lobby,0,.019,.027+s*1.047,2.95,.003,.016,'#e3cf98')
 }
 // A small clock on the east wall. The moving hands are kept out of the static batch.
 const clock=group('Office_clock',room,2.8,1.93,-.47,-PI/2);
 cyl(clock,0,0,0,.41,.41,.063,wood,36).rotation.x=PI/2;
 cyl(clock,0,0,.038,.362,.362,.016,pearl,48).rotation.x=PI/2;
 for(let i=0;i<12;i++){
  const r=i*PI/6;
  box(clock,.309*Math.cos(r),.309*Math.sin(r),.052,.046,.011,.01,ink).rotation.z=r
 }
 box(clock,-.042,.082,.076,.019,.185,.012,ink).rotation.z=.473;
 box(clock,.114,0,.077,.245,.014,.013,ink);
 const second=group('Second_hand',clock);
 box(second,0,.129,.09,.009,.319,.009,brick);
 for(const z of [1.34,3.08]){
  for(const side of [-1,1]){
   const x=side*1.52;
   cyl(library,x,2.568,z,.009,.009,.645,ink,8);
   cyl(library,x,2.19,z,.064,.241,.217,pine,12);
   cyl(library,x,2.074,z,.192,.197,.026,flat('#fff4bd'),12)
  }
 }
 // Reception wall: two framed prints referencing the harbour and the profession.
 for(const z of [-1.753,1.23]){
  box(lobby,2.783,1.61,z,.084,.926,1.092,wood);
  box(lobby,2.728,1.61,z,.039,.816,.994,'#ffefd4');
  box(lobby,2.69,1.61,z,.041,.669,.852,z<0?'#aacec7':'#efbf86');
  cyl(lobby,2.657,1.737,z+.148,.109,.109,.026,z<0?pearl:gold,18).rotation.z=PI/2;
  for(let k=0;k<3;k++){
   const a=box(lobby,2.654-k*.009,1.447-.041*k,z,.015,.072,.815,['#41877f','#467786','#2f5f64'][k]);
   a.rotation.x=(k-1)*.116
  }
 }
 const tea=group('Tea_vapour',home,.536,.894,-.24),wisps=[];
 const vapor=new T.MeshBasicMaterial({color:0xfff5df,transparent:true,depthWrite:false,opacity:.34});
 for(let i=0;i<3;i++){
  const g=new T.PlaneGeometry(.005,.142,1,13),w=mesh(tea,g,vapor.clone(),.026*(i-1),.09,0);
  w.castShadow=false;w.frustumCulled=false;wisps.push(w)
 }
 const bulb=new T.PointLight(0xffdb98,1.98,3.5,2);bulb.position.set(-6.84,2.3,-2.683);root.add(bulb);
 // Distant headlands close the side views without a billboard horizon.
 for(const side of [-1,1]){
  for(let j=0;j<20;j++){
   const h=1.34+2.95*(.5+.5*Math.sin(j*.73+side*2));
   const x=side*(34.12+Math.sin(j*.64)*2);
   rock(far,x,-.21,-30+j*2.55,6.8,h,4.85,flat(j%2?'#91c0bd':'#a0c6bb'));
   rock(far,x-side*2.81,-.46,-30+j*2.55,4.18,h*.61,4.11,flat(j%2?'#8bb496':'#a4c993'));
   const w=1.25+j%3*.39;
   box(far,x,1,-28+j*2.48,w,2.54+j%4*.69,1.47,flat(j%2?'#ffedc9':'#edcfad'))
  }
  for(let j=0;j<8;j++){
   const z=-7.871+2.46*j,x=side*15.83;
   cyl(details,x,.412,z,.071,.103,.862,pine,10);
   cyl(details,x,.892,z,.129,.137,.132,gold,10);
   for(const y of [.258,.757])box(details,x,y,z+1.23,.067,.064,2.48,ink)
  }
  box(town,side*14.02,.986,11.74,4.15,1.886,.284,'#ecd29d');
  for(let j=0;j<7;j++){
   const x=side*(.812+j*2.256);
   box(town,x,1.024,11.74,.196,2.126,.238,'#ae6841');
   box(town,x,2.137,11.74,.291,.184,.336,'#925236');
   box(town,x,2.025,11.78,2.302,.092,.227,wood)
  }
 }
 // Individual tips trail the cord in the sea breeze. A single dynamic buffer for all pennants.
 const bunting=new T.BufferGeometry(),flagV=[],flagC=[],flagCount=13;
 const sag=a=>3.397+.096*a*a,cordZ=-2.37;
 for(let i=0;i<flagCount;i++){
  const x=(i-6)*.535,c=new T.Color(['#ffd672','#dc674b','#fff4c7','#38a9a1'][i%4]);
  const l=x-.225,r=x+.225;
  flagV.push(l,sag(l),cordZ,r,sag(r),cordZ,x,sag(x)-.43,cordZ);
  for(let j=0;j<3;j++)flagC.push(c.r,c.g,c.b);
  link(details,[x-.274,sag(x-.274),cordZ],[x+.274,sag(x+.274),cordZ],.012,wood)
 }
 const tips=new T.Float32BufferAttribute(flagV,3);
 bunting.setAttribute('position',tips);bunting.setAttribute('color',new T.Float32BufferAttribute(flagC,3));
 const flags=mesh(root,bunting,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),0,0,0);
 flags.receiveShadow=flags.castShadow=false;
 // Brass cleats and painted squares below the two awnings.
 for(const side of [-1,1]){
  for(let i=0;i<9;i++){
   const x=side*(3.488+i*.838);
   box(details,x,.004,1.676,.085,.008,.093,pine).rotation.y=PI*.25
  }
  for(let x of [1.51,2.815]){
   const planter=group('Deep_green',town,side*(6.84+x),0,1.351);
   cyl(planter,0,.211,0,.217,.165,.425,sienna,12);
   cyl(planter,0,.42,0,.224,.228,.046,pearl,12);
   cyl(planter,0,.46,0,.195,.191,.06,wood,11);
   for(let j=0;j<8;j++){
    const xx=.151*Math.cos(j*PI/4),zz=.151*Math.sin(j*PI/4);
    rock(planter,xx,.639,zz,.111,.207,.086,j%2?'#6a9e50':'#8cb849').rotation.z=-xx*3;
   }
   rect(side*(6.84+x),1.351,.481,.464)
  }
 }
 for(const side of [-1,1]){
  for(let j=0;j<125;j++){
   const x=side*(16.06+(j*14%89)*.127),z=12.72-(j*51%119)*.169;
   box(ripples,x,-.414,z,.05,.013,.24+(j*7%18)*.051,flat(j%3?'#8ad6dc':'#a8edf6'))
  }
 }
 ripples.traverse(o=>{o.castShadow=false;o.receiveShadow=false});
 for(const part of [details,trees,far,sky,town,lobby,library,ripples])batchStatic(T,part);
 // Motions use the renderer's timeline; no per-object RAF and no camera cut at a threshold.
 const ferry=group('Morning_ferry',root,-3,-.43,-20.45);
 box(ferry,0,.27,0,3.714,.395,1.118,pearl);
 box(ferry,0,.143,0,3.761,.125,1.15,brick);
 box(ferry,0,.699,0,2.883,.544,.965,'#fbddae');
 box(ferry,0,1.015,0,3.141,.102,1.139,pine);
 box(ferry,0,1.141,0,1.253,.32,.794,pearl);
 for(let j=-3;j<4;j++)box(ferry,j*.39,.749,.495,.331,.257,.041,ink);
 for(let j=-1;j<=1;j++)box(ferry,j*.355,1.174,.415,.282,.197,.036,'#55888a');
 cyl(ferry,-.967,1.19,0,.084,.099,.35,brick,9);
 for(let i=0;i<12;i++)box(ferry,-2.35-i*.27,.035,-.66+rand()*1.4,rand()*.791+.226,.01,.051,flat('#a2ede4'));
 // Shared dynamic wing mesh. Wing bases are pinned; the tips lag a beat.
 const flock=new T.BufferGeometry(),wings=new T.Float32BufferAttribute(new Float32Array(6*4*3*3),3);
 flock.setAttribute('position',wings);
 const gulls=mesh(root,flock,new T.MeshBasicMaterial({color:'#4f8597',side:T.DoubleSide}),0,0,0);
 gulls.frustumCulled=false;gulls.receiveShadow=gulls.castShadow=false;
 function soaring(t){
  let v=0;
  for(let i=0;i<6;i++){
   const u=t*.117+i*.381;
   const x=12.01*Math.sin(u)+.5*i,y=4.11+1.52*Math.sin(u*1.55+i)+.28*i,z=-10.46-4.1*Math.cos(u*.99);
   const phase=6.843*t+i*2.03,f=.146+.115*Math.cos(1.73*t+i);
   const lift=.113+f*Math.sin(phase),tip=lift+.108*Math.sin(phase-.65);
   for(let s=-1;s<=1;s+=2){
    const ex=x+s*.337,ey=y+lift,ez=z+s*.204*Math.sin(u);
    wings.setXYZ(v++,x,y,z);wings.setXYZ(v++,ex,ey,ez);wings.setXYZ(v++,ex,ey-.057,ez-.028);
    wings.setXYZ(v++,ex,ey-.057,ez-.028);wings.setXYZ(v++,ex,ey,ez);wings.setXYZ(v++,x+s*.59,y+tip,ez-.13)
   }
  }
  wings.needsUpdate=true;
  for(let i=0;i<flagCount;i++){
   const phase=2.312*t-i*.52,q=i*9;
   tips.setXYZ(i*3+2,flagV[q+6]+.081*Math.sin(phase),flagV[q+7]+.07*Math.cos(phase+.61)**2,cordZ+.212*Math.cos(phase+.61))
  }
  tips.needsUpdate=true
 }
 batchStatic(T,ferry);
 // Boats moored beside the walkable edges, so side views have depth and parallax too.
 const moorings=[];
 const canvas=new T.BufferGeometry();
 canvas.setAttribute('position',new T.Float32BufferAttribute([0,.37,0,0,2.67,0,1.273,.48,0],3));
 canvas.computeVertexNormals();
 for(const side of [-1,1]){
  for(let j=0;j<3;j++){
   const o=group('Sloop',root,side*(20.826+j%2*2.122),-.347,9.26-j*7.43,side*1.34);
   rock(o,0,.085,0,1.727,.298,.54,flat(j===1?'#cd714d':'#236578'));
   box(o,0,.264,0,2.46,.132,.79,flat('#ffebc4'));
   cyl(o,0,1.514,0,.026,.042,2.57,flat('#8b7763'),8);
   const sail=new T.MeshBasicMaterial({color:j%2?'#fff9cf':'#fff3d6',side:T.DoubleSide});
   mesh(o,canvas,sail,.053,0,0);
   mesh(o,canvas,new T.MeshBasicMaterial({color:j===1?'#ffa966':'#f78564',side:T.DoubleSide}),-.045,.087,0,-.768,.753,1);
   o.traverse(a=>{a.receiveShadow=a.castShadow=false});moorings.push(o)
  }

 }
 const path=createWayfinding({T,scene});
 let clockTime=0,last=0;

 function update(now,camera,still,walk){
  const dt=last?Math.min(.064,Math.max(0,(now-last)*.001)):1/60;last=now;
  if(!still)clockTime+=dt;
  const t=clockTime,{x,z}=camera.position;
  sky.position.set(x,0,z);sky.rotation.y=Math.sin(t*.009)*.127;
  let changed=false;
  for(let i=0;i<2;i++){
   const d=doors[i],open=Math.abs(x-d.x)<2.11&&Math.abs(z-.265)<2.53;
   const goal=open?1:0;
   if(Math.abs(goal-d.offset)>.0004||Math.abs(d.speed)>.004){
    changed=true;
    const a=d.offset-goal,b=d.speed+16*a,k=Math.exp(-dt*16);
    d.offset=still?goal:goal+(a+b*dt)*k;d.speed=still?0:(d.speed-16*dt*b)*k;
    for(let side=0;side<2;side++)d.leaves[side].position.x=d.x+(side?1:-1)*(.501+1.061*d.offset)
   }
   // Opaque windows permit culling a sealed interior; the join is visible through the real aperture.
   const inRoom=Math.abs(x-d.x)<3.38&&z<.76&&z> -5.61;
   (i?room:home).visible=inRoom||open||d.offset>.003
  }
  second.rotation.z=-t*PI/30;
  for(let i=0;i<wisps.length&&home.visible;i++){
   const m=wisps[i],v=m.geometry.attributes.position;
   for(let j=0;j<v.count;j++){
    const k=1-(j>>1)/13;
    v.setX(j,((j&1)-.5)*.0047+Math.sin(k*6.4-t*2.8+i*1.76)*(.004+.011*k))
   }
   v.needsUpdate=true;m.material.opacity=.183+.122*Math.sin(t*3.1+i*2.08)
  }
  path.update(t,dt,x,z,still);
  // The west shop has solid walls and a painted recess. Hide the landscape only
  // once the moving glass is fully behind the frame. The office has real windows.
  const sealed=home.visible&&!room.visible&&doors[0].offset<.003&&z<-.265&&Math.abs(x+6.84)<2.99;
  trees.visible=details.visible=far.visible=sky.visible=ripples.visible=ferry.visible=flags.visible=gulls.visible=!sealed;
  for(let i=0;i<moorings.length;i++){
   const m=moorings[i];m.visible=!sealed;
   m.position.y=-.352+.032*Math.sin(t*1.63+i);
   m.rotation.z=.023*Math.sin(t*1.31+i*.618)
  }
  if(sealed)return changed;
  ripples.position.set(.33*Math.sin(.43*t),.001,.123*Math.sin(.94*t));
  ferry.position.x=15*Math.sin(t*.097-.38);ferry.position.y=-.429+Math.sin(1.5*t)*.032;
  ferry.rotation.z=.011*Math.sin(1.7*t);
  soaring(t);
  return changed
 }
 return {root,blocks,sky,doors,update,path,bulb,ferry}
};
