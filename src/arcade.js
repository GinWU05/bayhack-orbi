// Furniture-scale shop fronts. Walkable thresholds and panel offsets match the navigation hulls.
window.buildArcade=function(J){
 const {T,C,group,root,details,town,box,slab,mesh,surface,link,cyl,tex,rect,doors,planted,PI}=J;
 const {block,glaze,wood,bronze,ao,turn,ring,tube}=C,r=C.seeded(7205);
 const {sin,cos,abs,round}=Math;
 const brass=bronze('#f8be4e',false),pine=glaze('#13443d',false),edge=glaze('#326862',false);
 const cream=C.paint('#ffefd0',.58,0,null,'o'),oak=wood('#e7a364',false),honey=wood('#cc713a',false);
 const darkWood=wood('#944122',false),iron=C.paint('#12393b',.43,.38,null,'p');
 const creamWall=C.paint('#ffe7bf',.78,0,C.pore,'a'),mortar=C.paint('#f0cdac',.82,0,C.pore,'a');
 const flat=c=>new T.MeshBasicMaterial({color:c});
 const easeMap=tex(256,384,(p,w,h)=>{
  const a=p.createLinearGradient(0,0,0,h);
  for(const [t,c] of [[0,'#283a37'],[.3,'#475b53'],[.54,'#4f5347'],[1,'#2d392f']])a.addColorStop(t,c);
  p.fillStyle=a;p.fillRect(0,0,w,h);
  for(let i=0;i<9;i++){
   const x=r()*w,top=h*(.3+r()*.67);
   p.fillStyle=i%2?'#2f42444c':'#6b817545';p.fillRect(x,top,28,h-top)
  }
 });
 const tint=tex(384,448,(p,w,h)=>{
  const sky=p.createLinearGradient(0,0,0,h);
  for(const [u,c] of [[0,'#71b6e0bd'],[.41,'#93cede67'],[.67,'#9fd8d336'],[1,'#1e565552']])sky.addColorStop(u,c);
  p.fillStyle=sky;p.fillRect(0,0,w,h);
  for(const [x,q] of [[42,32],[85,9],[357,65],[280,16]]){
   p.fillStyle='#fffae936';p.beginPath();p.moveTo(x,0);p.lineTo(x+q,0);
   p.lineTo(x-287+q,h);p.lineTo(x-287,h);p.fill()
  }
  const e=p.createLinearGradient(0,0,w,0);e.addColorStop(0,'#112e3854');e.addColorStop(.075,'#273f4700');
  e.addColorStop(.91,'#37505400');e.addColorStop(1,'#2c443e66');p.fillStyle=e;p.fillRect(0,0,w,h)
 });
 const paperbacks=['#b97745','#de955b','#405e5f','#a5482c','#385f55','#634137','#b6583b','#254c4b'];
 const linings=new T.MeshBasicMaterial({map:easeMap});
 const reflections=new T.MeshBasicMaterial({map:tint,transparent:true,depthWrite:false,opacity:.78});
 const reflectionsIn=reflections.clone();reflectionsIn.opacity=.34;
 // A narrow-angle sheen, not a wall of white streaks. The sky tint slides
 // across the actual frame as the viewer passes. No extra reflection camera.
 for(const m of [reflections,reflectionsIn]){
  m.customProgramCacheKey=()=> 'shore-glazing';
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 vPaneRay; varying vec3 vPaneNormal;\n'+s.vertexShader.replace(
    '#include <project_vertex>',`#include <project_vertex>
     vPaneRay=mvPosition.xyz;vPaneNormal=normalMatrix*normal;
    `);
   s.fragmentShader='varying vec3 vPaneRay; varying vec3 vPaneNormal;\n'+s.fragmentShader.replace(
    '#include <map_fragment>',`
     vec3 eye=normalize(vPaneRay), N=normalize(vPaneNormal);
     vec3 rv=reflect(eye,N)*mat3(viewMatrix);
     vec2 uv=vMapUv;
     float edge=1.-abs(dot(eye,N));
     uv.x=clamp(uv.x+.18*(rv.x+rv.z)*sin(3.14159*uv.x),0.,1.);
     uv.y=clamp(uv.y-.12*rv.y,0.,1.);
     vec4 glaze=texture2D(map,uv);
     glaze.a*=.732+.56*edge;
     glaze.rgb+=vec3(.08,.09,.074)*smoothstep(.2,.67,edge);
     diffuseColor*=glaze;
    `)
  }
 }
 const plate=new T.PlaneGeometry(1,1);
 function pane(g,x,y,z,w,h,inner){
  const p=mesh(g,plate,inner?reflectionsIn:reflections,x,y,z,w,h,1,'Salt_glass');
  p.receiveShadow=p.castShadow=false;p.renderOrder=2
 }
 function sign(g,x,y,z,w,h,words,c,rot=0,dir=false){
  const a=group('Enamel_'+words,g,x,y,z,rot);
  const base=C.paint(c,.32,.17,null,'p');
  const body=C.board(a,0,0,0,w,h*.114,h,h*.133,.014,base);
  body.rotation.x=PI/2;
  const size=dir?640:1024,aspect=w/h;
  const front=tex(size,round(size/aspect),(p,W,H)=>{
   const g=p.createLinearGradient(0,0,0,H);
   g.addColorStop(0,'#ffffff2c');g.addColorStop(.28,'#fffeec08');g.addColorStop(1,'#120b0344');
   p.fillStyle=c;p.fillRect(0,0,W,H);p.fillStyle=g;p.fillRect(0,0,W,H);
   p.beginPath();p.roundRect(12,12,W-24,H-24,22);p.strokeStyle='#f9db94';p.lineWidth=5;p.stroke();
   p.textAlign='center';p.textBaseline='middle';const font=H*(dir?.71:.505);
   p.font='bold '+font+'px KaiTi,"STKaiti","Songti SC","Microsoft YaHei",serif';
   const chars=[...words],step=Math.min(W/(chars.length+.78),font*1.08);
   for(const [j,ch] of chars.entries()){
    const x=W*.5+(j-(chars.length-1)*.5)*step,y=.538*H;
    p.fillStyle='#211510c9';p.fillText(ch,x+2.5,y+8);
    p.lineWidth=3;p.strokeStyle='#d49646';p.strokeText(ch,x,y);
    p.fillStyle='#fff1c5';p.fillText(ch,x,y-2)
   }
  });
  const f=surface(a,0,0,h*.057+.001,w-h*.128,h*.864,front,false,true);f.material.side=T.FrontSide;
  for(const i of [-1,1])for(const j of [-1,1])cyl(a,i*(w/2-h*.139),j*h*.33,h*.059,.009,.01,.006,brass,10).rotation.x=PI/2;
  return a
 }
 const cottage=makeCottage({...J,brass,iron,creamWall,cream,pane});
 function display(parent,x,y,z,angle,w,h,col,stock,interior=false,domestic=false){
  const g=group('Window_recess',parent,x,y,z,angle),rim=interior?col:cream;
  // Index zero is the building face. The books are real spines in front of a recessed backing.
  const hw=w/2,hh=h/2,depth=interior?.127:stock?.305:.207;
  // Only the street sees the smoked backing. From a room both glazing
  // layers open onto the real garden. Leave the sliding leaf a pocket
  // between the inner reveal and the back of the display.
  if(!interior){
   const back=mesh(g,plate,linings,0,0,-depth,w,h,1,'Showcase_back');
   back.castShadow=back.receiveShadow=false
  }else{
   for(const s of [-1,1]){
    box(g,s*(hw-.024),0,-.4,.062,h,.18,rim);
    box(g,0,s*(hh-.024),-.4,w,.054,.18,rim)
   }
  }
  for(const s of [-1,1]){
   block(g,s*(hw-.024),0,-depth/2,.064,h,depth+.036,.004,rim,'y');
   block(g,0,s*(hh-.024),-depth/2,w,.066,depth+.036,.004,rim);
   block(g,s*(hw+.032),0,.016,.048,h+.054,.076,.005,col,'y');
   block(g,0,s*(hh+.032),.015,w+.096,.051,.079,.006,col);
   block(g,s*hw*.367,.003,.01,.052,h-.036,.051,.005,rim,'y')
  }
  block(g,0,.044,.009,w,.05,.058,.005,rim);
  block(g,0,-hh-.077,.019,w+.221,.102,.235,.012,cream);
  block(g,0,-hh-.142,.012,w+.115,.043,.154,.006,col);
  if(domestic){if(!interior)cottage.curtains(g,w,h);else cottage.sill(g,hh,x)}
  else if(stock){ // Two rows of individual bindings, visible in parallax.
   const foyer=h>1.49&&w<1.6&&angle===0;
   if(foyer)for(const side of [-1,1]){
    block(g,side*(hw-.061),-hh+.412,-.17,.031,.739,.166,.003,oak,'y');
    block(g,side*(hw-.072),-hh+.367,-.201,.028,.067,.137,.003,honey)
   }
   for(let j=0;j<2;j++){
    const baseY=-hh+.063+j*.356;
    const length=w*(j===1&&r()>.43?.816:.942);
    box(g,0,baseY,-.172,w-.084,.041,.17,oak);
    const count=15+Math.floor(r()*6),sw=length/count;
    for(let i=0;i<count;i++){
     const bx=-length*.5+sw*(i+.5),height=.209+r()*.114,z1=-.168+r()*.039;
     const bk=box(g,bx,baseY+height/2+.02,z1,sw-.008,height,.128,paperbacks[Math.floor(r()*8)]);
     if(i===count-1&&length<w*.85)bk.rotation.z=-.211;
     else if(foyer){
      const v=baseY+.021+height*.755;
      for(const s of [-1,1]){
       box(g,bx,v,z1+s*.0652,sw*.73,i%3?.018:.037,.003,i%3?brass:cream);
       box(g,bx,baseY+.046,z1+s*.0652,sw*.765,.005,.003,brass)
      }
     }else if(i%2===0)box(g,bx,baseY+height*.802,z1+.066,sw*.83,.019,.004,'#e9b45d')
    }
   }
   for(let i=-1;i<=1;i++)cyl(g,i*w*.306,hh-.104,-.217,.089,.103,.024,flat('#f7d688'),12);
  }else if(interior){
   const sill=-hh+.019;
   block(g,0,sill-.029,.084,w+.127,.071,.314,.009,oak);
   block(g,0,sill-.064,.236,w+.07,.011,.005,.002,brass);
   // Three cloth files and one open space per sill. Their inscribed faces
   // sit indoors, clear of the sliding panel hidden in the wall behind.
   const hand=x<0?-1:1;
   for(let j=0;j<8;j++){
    const tall=.243+r()*.121;
    if(j>3)continue;
    const u=hand*(.232+.084*j);
    const file=group('Records',g,u,sill+.007,.155);
    if(j===0)file.rotation.z=hand*.12;
    const height=tall+.016*j;
    block(file,0,height/2,.001,.079,height,.138,.004,paperbacks[(j+(hand<0?4:0))%8],'y');
    block(file,0,height,.001,.067,.003,.123,.001,cream);
    for(const y1 of [.029,.044,height-.022])box(file,0,y1,.071,.074,.006,.0026,brass);
    box(file,0,height*.749,.071,.051,.05,.002,cream);
    for(const i of [-1,1])box(file,0,height*.75+i*.007,.0722,.036,.003,.001,darkWood)
   }
   for(let j=0;j<2;j++){
    const book=group('Daybook',g,-hand*(.394+.051*j),sill+.03+.048*j,.136,.156*hand*(j?-.55:1));
    block(book,0,0,0,.294,.046,.18,.005,j?pine:darkWood);
    block(book,0,.001,.007,.28,.034,.173,.002,cream);
    box(book,0,0,.095,.251,.003,.002,mortar)
   }
   for(const at of [-.39,.372])ao(g,at,sill+.008,.131,.64,.25,.37,'rect')
  }else{
   for(let j=0;j<8;j++){
    const y1=.262+r()*.193;
    box(g,(j-3.5)*.098,-hh+y1/2+.058,-.133,.089,y1,.075,paperbacks[j])
   }
  }
  pane(g,0,0,-.028,w-.068,h-.056,interior)
 }
 function awning(o,roof){
  const aw=group('Canvas_valance',o,0,0,0);
  for(let i=-8;i<=8;i++){
   const material=roof[i%2===0?0:1];
   const xy=[],faces=[],uv=[],n=10;
   const cross=[[2.611,3.057],[2.707,3.041],[2.852,2.986],[3.09,2.893],
     [3.337,2.787],[3.516,2.746],[3.548,2.739],[3.562,2.706],[3.561,2.61],[3.557,2.528]];
   for(let j=0;j<cross.length;j++){
    for(let k=0;k<=n;k++){
     const u=k/n,v=j/(cross.length-1),sag=sin(u*PI);
     const [z,y]=cross[j];
     xy.push((i+u-.5)*.386,y+(j===9?-.037*sag:.007*sag),z+.008*sag);
     uv.push(u,v);
     if(j&&k){
      const a=j*(n+1)+k,b=a-1,c=a-n-1,d=c-1;
      faces.push(d,b,c,b,a,c)
     }
    }
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xy,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(faces);geo.computeVertexNormals();
   const strip=mesh(aw,geo,material,0,0,0);
   strip.material.side=T.DoubleSide;
   tube(aw,[[i*.386-.185,2.535,3.556],[i*.386,2.498,3.561],[i*.386+.185,2.535,3.556]],.006,material,8,5)
  }
  for(const i of [-1,-.38,.38,1]){
   const x=i*3.107;
   block(aw,x,2.619,2.645,.089,.211,.096,.008,iron,'y');
   link(aw,[x,2.542,2.671],[x,2.683,3.53],.022,iron);
   link(aw,[x,2.942,2.648],[x,2.669,3.4],.014,brass)
  }
  block(aw,0,2.682,3.518,6.545,.051,.042,.009,brass);
  block(aw,0,3.042,2.632,6.572,.069,.112,.014,roof[0])
 }
 function slide(s,x,c,door){
  const panel=group('Slide_'+s,root,x+s*.501,0,.235);
  door.leaves.push(panel);
  if(x<0){
   cottage.door(panel,s);
   panel.traverse(o=>{if(o.isMesh)o.castShadow=false});
   batchStatic(T,panel);return
  }
  for(const a of [-1,1]){
   block(panel,a*.456,1.308,0,.092,2.616,.098,.009,c,'y');
   block(panel,0,a>.0?2.55:.072,0,.968,.14,.099,.01,c);
   block(panel,0,.493,a*.053,.743,.47,.035,.008,darkWood);
   block(panel,0,.492,a*.074,.649,.378,.014,.005,c);
   for(const t of [-1,1]){
    block(panel,t*.328,.489,a*.083,.013,.396,.012,.003,brass);
    block(panel,0,.492+t*.201,a*.083,.659,.013,.012,.003,brass)
   }
   const grip=group('Pull',panel,-s*.368,1.184,a*.042,a>0?0:PI);
   for(const j of [-1,1]){
    cyl(grip,0,j*.176,.022,.024,.035,.052,brass,18).rotation.x=PI/2;
    cyl(grip,0,j*.174,.063,.038,.038,.024,brass,16)
   }
   cyl(grip,0,0,.063,.029,.029,.464,brass,16);
   const outline=group('Door_glass',panel,0,1.694,.001*a,a>0?0:PI);
   pane(outline,0,0,.021,.837,1.568,true)
  }
  block(panel,0,.475,0,.873,.786,.091,.009,c);
  const insert=mesh(panel,plate,linings,0,1.676,0,.852,1.711,1);
  insert.castShadow=insert.receiveShadow=false; // glazed from the room, smoked from the street
  for(const y of [.864,1.23,2.051,2.493])block(panel,0,y,0,.822,y===.864?.075:.039,.089,.006,c);
  block(panel,0,1.248,.047,.82,.009,.014,.002,brass);
  panel.traverse(o=>{if(o.isMesh)o.castShadow=false});
  batchStatic(T,panel)
 }
 const streetDisplays=[],uppers=[];
 function shop(s,name){
  const x=6.84*s,w=6.46,d=6.16,shop=group(name,town,x,0,-2);
  const upper=group('Upper_'+name,shop),ground=group('Lower_'+name,shop);
  uppers.push(upper);
  const c=C.paint(s<0?'#19584d':'#9f4526',.345,.091,null,'ap'),eaves=glaze(s<0?'#1b7d70':'#d6582d',false);
  const deep=s<0?'#103d34':'#782810',roof=s<0?'#16775c':'#df5526';
  rect(x,-5.41,w,.36);
  box(upper,0,3.897,-.46,5.76,1.982,5.398,creamWall);
  for(const [y,ht,extra,m] of [[2.878,.12,.088,c],[2.993,.11,.035,creamWall],
    [4.801,.086,.013,mortar],[4.866,.095,.07,c],[4.962,.123,.137,c],[5.093,.196,.181,eaves]]){
   if(s<0&&y>4.81)continue;
   block(upper,0,y,-.483,w+extra*2,ht,d+extra*2,.026,m)
  }
  if(s>0){
  block(upper,0,5.184,-.483,w+.249,.068,d+.236,.029,eaves);
  block(upper,1.7,5.435,-2.489,.418,.588,.498,.021,c);
  block(upper,1.7,5.734,-2.489,.52,.105,.55,.022,eaves);
  }
  block(ground,0,2.737,2.536,w,.374,.192,.012,creamWall);
  if(s<0){
   for(const i of [-1,1])box(ground,i*2.224,1.405,-3.472,2.04,2.84,.176,creamWall);
   box(ground,0,.382,-3.472,2.45,.76,.176,c);
   box(ground,0,2.628,-3.472,2.45,.506,.176,creamWall)
  }
  else{
   box(ground,1.034,1.405,-3.472,4.402,2.84,.176,creamWall);
   box(ground,-2.19,.376,-3.472,2.1,.752,.176,c)
  }
  const door={x,leaves:[],offset:0,speed:0};doors.push(door);
  for(const side of [-1,1]){
   rect(x+side*3.038,-2.41,.626,6.18);rect(x+side*2.137,.35,2.24,.87);
   const openWest=s>0&&side<0;
   if(!openWest){
    box(ground,side*3.127,1.452,-.483,.2,2.907,d,creamWall);
    box(ground,side*3.129,.34,-.483,.22,.68,d,c)
   }
   for(const t of [-1,1]){
    const z=t===1?2.55:-3.521,rot=t===1?0:PI;
    block(upper,side*3.144,3.966,z,.18,1.758,.155,.013,creamWall,'y');
    block(upper,0,3.89,z,2.489,1.83,.15,.012,creamWall,'y');
    block(upper,side*2.025,3.122,z,1.92,.24,.151,.011,creamWall);
    block(upper,side*2.025,4.728,z,1.92,.186,.151,.01,creamWall);
    display(upper,side*2.067,3.92,z+t*.112,rot,1.57,1.354,c,s>0,false,s<0);
    if(t===-1&&!openWest)display(ground,side*2.067,1.573,z-.291,rot,1.57,1.43,c,false,false,s<0);
    const yaw=side*PI/2,along=t*1.341-.481;
    block(upper,side*3.074,3.934,along,.289,1.794,2.789,.004,creamWall,'z');
    display(upper,side*3.376,3.91,along,yaw,2.196,1.36,c,false,false,s<0);
    if(!openWest)display(ground,side*3.417,1.636,along,yaw,2.181,1.524,c,false)
   }
   block(ground,side*2.098,.382,2.563,2.187,.762,.218,.012,c);
   for(let k=0;k<4;k++)block(ground,side*(1.318+k*.519),.35,2.679,.505,.507,.026,.008,c,'y');
   block(ground,side*2.1,.067,2.575,2.207,.114,.286,.017,c);
   block(ground,side*2.1,2.528,2.548,2.195,.405,.182,.009,creamWall);
   block(ground,side*1.172,1.491,2.584,.159,1.931,.166,.006,creamWall,'y');
   block(ground,side*2.981,1.507,2.571,.253,1.887,.172,.007,creamWall,'y');
   block(ground,side*3.134,1.733,2.56,.181,2.135,.246,.009,creamWall,'y');
   display(ground,side*2.065,1.565,2.723,0,1.552,1.507,c,s>0,false,s<0);
   // Back of each display is a separate recess, with a clear lane for the sliding door.
   display(ground,side*2.065,1.565,2.014,PI,1.552,1.505,c,false,true,s<0);
   if(s>0){
    // Wainscot on the room side of the windows, with a narrow brass reveal.
    for(const t of [-1,1]){
     const bx=side*2.097+t*.456;
     block(ground,bx,.344,2.024,.884,.479,.051,.009,darkWood);
     block(ground,bx,.344,1.995,.796,.406,.024,.009,c)
    }
    block(ground,side*2.096,.589,2.012,1.869,.014,.024,.002,brass)
   }
   block(ground,side*1.064,1.361,2.549,.134,2.727,.721,.009,creamWall,'y');
   block(ground,side*1.014,1.325,2.348,.069,2.641,.13,.006,c,'y');
   block(ground,side*1.094,1.364,2.105,.154,2.724,.154,.01,c,'y');
   slide(side,x,c,door);
   // Tapered box, cap, iron brackets and two rows of flowers.
   const bx=side*2.068;
   block(ground,bx,.693,2.918,1.534,.231,.31,.023,honey,'x',2);
   block(ground,bx,.704,3.068,1.529,.122,.035,.011,darkWood);
   block(ground,bx,.821,2.927,1.621,.066,.353,.018,honey);
   box(ground,bx,.854,2.925,1.513,.023,.29,'#553624');
   for(let t of [-1,1])block(ground,bx+t*.544,.622,2.794,.057,.176,.284,.009,pine);
   planted.basket(x+bx,.841,.952,1.49);
   ao(details,x+bx,.004,.791,2.45,1.297,.38,'rect')
  }
  // External shelves are one-sided. The player inside looks out through real west and rear openings.
  if(s>0){
   const view=group('West_display',shop);
   for(let i=-1;i<=1;i++)display(view,-3.238,1.65,-.46+i*1.834,-PI/2,1.738,1.979,c,true);
   display(view,-2.164,1.644,-3.585,PI,1.735,1.72,c,true);
   for(let y of [.325,2.742])block(view,-3.191,y,-.496,.111,y<1?.651:.276,d,.008,c,'z');
   batchStatic(T,view);streetDisplays.push(view)
  }
  if(s<0)cottage.face(upper,ground);
  else{
  block(upper,0,3.904,2.669,2.413,1.071,.114,.035,c);
  sign(upper,0,3.904,2.759,2.429,1.061,name,deep);
  sign(ground,0,1.65,-3.691,1.988,.659,name,deep,PI);
  }
  block(ground,0,2.603,2.174,2.207,.223,.14,.012,c);
  if(s>0)sign(ground,0,2.556,2.061,1.104,.301,'返回街区',deep,PI);
  // Blade hangs off a mitred iron bracket. Its two sides are legible from the pier or the street.
  const blade=group('Wayfinding',ground,-s*3.785,2.062,2.898,-s*.525);
  sign(blade,0,0,0,1.31,.541,s<0?'← 家':'律所 →',deep,0,true);
  sign(blade,0,0,-.058,1.288,.526,'栈桥 ↑',deep,PI,true);
  for(let t of [-1,1])cyl(blade,t*.396,.363,0,.014,.014,.196,brass,10);
  block(blade,0,.465,0,1.691,.053,.054,.011,iron);
  link(blade,[s*.305,.47,0],[s*.741,.752,0],.018,iron);
  block(blade,s*.694,.614,0,.073,.388,.083,.01,iron);
  for(const h of [.47,.627])link(ground,[-s*3.185,2.062+h,3.245],[-s*3.11,2.062+h,2.568],.032,iron);
  block(ground,-s*3.118,2.577,2.679,.152,.294,.044,.013,iron);
  if(s>0)awning(upper,[C.paint(roof,.8,0,C.pore,'o'),C.paint('#fff5d8',.8,0,C.pore,'o')]);
  block(ground,0,.012,2.834,1.921,.023,.673,.01,c);
  for(const dz of [-.19,.19])block(ground,0,.025,2.834+dz,1.84,.003,.017,.001,brass);
  for(let k=0;k<5;k++)block(ground,0,.022,2.157+k*.052,1.995,.012,.039,.002,iron);
  ao(details,x,.003,.524,8.422,1.222,.477,'rect');
  batchStatic(T,upper);batchStatic(T,ground)
 }
 function lamp(x,z,main=false){
  rect(x,z,.31,.31);
  const g=group('Quay_lantern',details,x,0,z);
  ao(g,0,.003,0,.858,.717,.44);ao(g,0,.004,0,.494,.45,.52);
  const h=main?2.109:2.277;
  turn(g,0,0,0,[[0,.004],[.17,.004],[.174,.076],[.146,.102],[.139,.134],[.101,.39],
   [.131,.421],[.129,.448],[.09,.477],[.065,.491],[.057,1.966],[.058,h]],iron,22);
  for(const [y,a] of [[.067,.168],[.417,.125],[.468,.096],[1.984,.064]])
   ring(g,0,y,0,a,.009,y===.417?brass:edge,20);
  // The top bows back towards the awning, keeping the board legible along a turn.
  const cant=main?-Math.sign(x)*.194:0;
  if(main){
   tube(g,[[0,h-.036,0],[cant*.122,h+.067,-.069],[cant*.58,h+.119,-.366],[cant*.93,h+.156,-.616],[cant,h+.29,-.681]],.057,iron,19);
   tube(g,[[0,1.874,0],[0,2.071,-.073],[cant*.371,2.102,-.247],[cant*.597,2.217,-.384]],.017,brass,15)
  }
  const head=group('Lantern_cap',g,cant,main?2.387:2.275,main?-.681:0);
  turn(head,0,0,0,[[.052,-.047],[.072,-.027],[.086,.034],[.203,.049],[.205,.074],[.152,.091]],brass,18);
  const lampMat=new T.MeshBasicMaterial({map:lantern});
  cyl(head,0,.311,0,.208,.132,.469,lampMat,8);
  for(let i=0;i<4;i++){
   const a=i*PI/2+PI/4,dx=cos(a),dz=sin(a);
   link(head,[dx*.133,.084,dz*.133],[dx*.219,.553,dz*.219],.013,iron)
  }
  turn(head,0,0,0,[[.19,.532],[.291,.538],[.296,.556],[.27,.579],[.141,.623],[.071,.692],[.043,.694],[0,.724]],pine,24);
  ring(head,0,.542,0,.275,.008,brass);
  cyl(head,0,.717,0,.039,.046,.074,brass,14);
  turn(head,0,0,0,[[0,.733],[.046,.744],[.067,.792],[.064,.836],[.042,.866],[0,.88]],brass,16)
 }
 const lantern=tex(80,160,(p,w,h)=>{
  const gr=p.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#ffd171');gr.addColorStop(.15,'#ffe2a4');
  gr.addColorStop(.5,'#fffcd9');gr.addColorStop(.9,'#ffebaa');gr.addColorStop(1,'#ffc958');
  p.fillStyle=gr;p.fillRect(0,0,w,h)
 });
 function bench(x,z){
  rect(x,z,2.34,.69);
  const g=group('Pearwood_bench',details,x,0,z);
  ao(g,.093,.004,.019,3.269,1.398,.318,'rect');
  for(let i=0;i<4;i++)block(g,0,.463,-.234+.156*i,2.263,.082,.144,.014,honey);
  for(let i=0;i<3;i++){
   block(g,0,.639+.149*i,-.317-.015*i,2.228,.134,.064,.014,honey).rotation.x=-.085;
   for(let j of [-1,1])cyl(g,j*.837,.64+.149*i,-.35-.015*i,.014,.015,.011,brass,12).rotation.x=PI/2
  }
  for(const side of [-1,1]){
   const x1=side*.837;
   for(let j=0;j<3;j++){
    const y=.638+j*.149,z=-.244-.096*(y-.748);
    cyl(g,x1,y,z,.016,.017,.013,brass,12).rotation.x=PI/2;
    block(g,x1,y,z+.008,.017,.004,.004,.001,iron)
   }
   for(let end of [-1,1]){
    block(g,x1,.227,end*.224,.134,.449,.129,.012,iron,'y').rotation.x=-end*.056;
    block(g,x1,.028,end*.235,.149,.057,.145,.008,pine);
    ao(g,x1,.004,end*.244,.387,.361,.473)
   }
   block(g,x1,.43,-.031,.127,.086,.642,.014,iron,'z');
   block(g,x1,.726,-.377,.097,.59,.093,.009,iron,'y').rotation.x=-.096;
   block(g,x1,.748,-.263,.097,.563,.028,.011,iron,'y').rotation.x=-.096;
   tube(g,[[x1,.208,-.224],[x1,.36,-.191],[x1,.376,.164],[x1,.245,.22]],.03,iron,9);
  }
 }
 shop(-1,'海湾小家');shop(1,'湾畔律所');
 for(const s of [-1,1]){
  lamp(s*2.77,4.01,true);lamp(s*2.68,-6.75);lamp(s*3.41,9.62);
  bench(s*4.46,5.16)
 }
 return {update(x,z){
  for(const upper of uppers)upper.visible=Math.abs(x-upper.parent.position.x)>3.16||z>.38||z< -5.298;
  for(const display of streetDisplays)display.visible=x<3.564||z<-5.56
 }}
};
