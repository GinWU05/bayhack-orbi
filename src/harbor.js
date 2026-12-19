// Original explorable waterfront. Coordinates are in metres; -Z points to the water.
window.buildHarbor=async function(J,pause){
 const {T,C,scene,group,mesh,box,cyl,slab,tex,surface,link,rand,PI,room,props,home}=J;
 const root=group('Harbor_walk',scene),town=group('Promenade',root),trees=group('Orchard',root);
 const far=group('Across_the_bay',root),sky=group('Cirrus',root),details=group('Quayside',root);
 root.visible=true;
 const blocks=[];
 const pearl='#fff0c8',sienna='#b96639',ink='#235356',pine='#296b64',wood='#a15c38',gold='#ffbc52',brick='#cc6942';
 const flat=c=>new T.MeshBasicMaterial({color:c});
 function rect(x,z,a,d){blocks.push([x-a/2,x+a/2,z-d/2,z+d/2])}
 const day=new T.HemisphereLight(0xf5f8ff,0xffe5c8,2.22);
 const sun=new T.DirectionalLight(0xffe6b9,2.77);sun.position.set(-11,18,11);
 sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);
 Object.assign(sun.shadow.camera,{left:-21,right:21,bottom:-20,top:20,near:.1,far:62});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00021;sun.shadow.normalBias=.012;
 root.add(day,sun,sun.target);
 const coast=buildShore({...J,root,sky,far,details,town});
 if(pause)await pause();
 const planted=growPromenade({...J,trees,details,town,rect});
 const {tree,lawn}=planted;
 for(const s of [-1,1]){
  lawn(s*7.85,6.82,7.75,2.04);tree(s*5.88,6.7,1.23);tree(s*10,6.74,1.26);
  lawn(s*13.95,-.5,2.34,10.5);tree(s*13.93,1.1,1.38);tree(s*13.87,-3.42,1.24);
  lawn(s*11.73,-6.23,2.17,1.63);tree(s*11.62,-6.35,.92);
  tree(s*2.39,-4.86,.745);tree(s*11.24,1.62,1.12);
  for(let i=0;i<5;i++)tree(s*(1.45+3.12*i),11.18,1.15+rand()*.51)
 }
 if(pause)await pause();
 const doors=[];
 const arcade=buildArcade({...J,root,details,town,rect,doors,planted});
 if(pause)await pause();
 // Baskets and the low topiary share their instanced leaves.
 buildGardenLane({...J,town});
 // Both desks stay in their own local coordinate systems, mounted in one continuous world.
 room.position.set(6.84,0,-2.5);
 home.position.set(-6.84,0,-3.82);
 const lobby=group('Return_wall',room),inside=group('Living_room_and_study',home);
 rect(6.84,-2.5,2.36,1.25);
 rect(6.79,-3.782,.756,1.211);
 rect(6.84,-4.941,5.78,.747);
 rect(-6.84,-3.939,2.53,1.516);
 rect(-6.84,-4.935,5.91,.893);
 for(const side of [-1,1]){
  rect(side*6.84-2.16,.88,1.91,.49);
  rect(side*6.84+2.16,.88,1.91,.49);
 }
 const tellHome=furnishHome({...J,rect,inside});
 box(lobby,0,2.748,-.077,5.716,.038,5.695,C.plaster('#ffefd7'));
 for(const z of [-1.593,.022,1.725]){
  C.block(lobby,0,2.693,z,5.445,.086,.117,.008,C.wood('#bf713e'));
  for(const s of [-1,1]){
   cyl(lobby,s*.871,2.646,z,.129,.139,.035,C.bronze('#c68c45'),36);
   cyl(lobby,s*.871,2.619,z,.101,.104,.021,flat('#fff8df'),36)
  }
 }
 // A small clock on the east wall. The moving hands are kept out of the static batch.
 const clock=group('Office_clock',room,2.8,1.914,-.59,-PI/2);
 C.ao(clock,.019,-.029,-.048,1.25,1.25,.73,'oval',false);
 C.ao(clock,.019,-.017,-.047,.927,.931,.41,'oval',false);
 cyl(clock,0,0,0,.41,.41,.063,C.wood('#b8612f'),64).rotation.x=PI/2;
 C.ring(clock,0,0,.041,.389,.025,C.wood('#cb7944'),64,'front');
 C.ring(clock,0,0,.051,.363,.006,C.bronze(),60,'front');
 cyl(clock,0,0,.038,.362,.362,.016,C.plaster('#fff6d6'),64).rotation.x=PI/2;
 for(let i=0;i<12;i++){
  const r=i*PI/6;
  box(clock,.309*Math.cos(r),.309*Math.sin(r),.052,.046,.011,.01,ink).rotation.z=r
 }
 C.ring(clock,0,0,.083,.021,.006,C.bronze(),16,'front');
 batchStatic(T,clock);
 const hour=group('Hour_hand',clock),minute=group('Minute_hand',clock);
 box(hour,0,.067,.076,.023,.188,.012,ink);
 box(minute,0,.094,.081,.017,.245,.011,ink);
 let late=0,night=0,morning=0;
 function shiftTime(h,m){
  const time=h+m/60;
  late=T.MathUtils.smoothstep(time,16.25,18.33);
  night=time<6?1:T.MathUtils.smoothstep(time,18.23,19.78);
  morning=1-T.MathUtils.smoothstep(time,6.68,10.25);
  tellHome(h,m);
  hour.rotation.z=-((h%12)+m/60)*PI/6;
  minute.rotation.z=-m*PI/30
 }
 shiftTime(14,10);
 const second=group('Second_hand',clock);
 box(second,0,.129,.09,.009,.319,.009,brick);
 // A pair of paper-cut seascapes. Thin layers cast real edges when viewed side-on.
 for(const z of [-1.688,1.23]){
  C.ao(lobby,2.847,1.607,z+.034,1.006,1.24,.51,'sharp',false).rotation.y=-PI/2;
  C.block(lobby,2.783,1.647,z,.084,.972,.771,.017,C.wood('#b5663a'),'z',2);
  C.block(lobby,2.738,1.647,z,.014,.876,.671,.004,C.plaster('#ffefd4'));
  const print=group('Harbour_diptych',lobby,2.726,1.647,z,-PI/2),morning=z<0;
  box(print,0,0,0,.52,.689,.012,C.plaster(morning?'#96d1d0':'#f4bb81'));
  const sun=morning?.081:-.081;
  cyl(print,sun,.113,.008,.089,.089,.003,C.plaster(morning?pearl:'#ea7347'),44).rotation.x=PI/2;
  function paper(points,d,col){
   const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   mesh(print,new T.ShapeGeometry(shape),C.plaster(col),0,0,d)
  }
  for(let j=0;j<3;j++){
   const edge=[[-.26,-.344],[.26,-.344]];
   for(let i=12;i>=0;i--){
    const x=(i-6)*.26/6;
    const rise=j===2?.003:.057*Math.sin(8.6*x+1.95*j+(morning?.2:3.1));
    edge.push([x,.003-.078*j+rise+.006*Math.cos(i+j*1.35)])
   }
   paper(edge,.011+j*.003,['#74aba2','#437580','#27575e'][j])
  }
  const boat=group('Skiff',print,morning?-.086:.087,-.197,.019);
  box(boat,0,0,0,.117,.016,.004,C.plaster(morning?'#fcbe56':pearl));
  for(const s of [-1,1])link(boat,[s*.054,-.005,0],[s*.073,.015,0],.006,C.plaster(pearl));
  box(boat,0,.076,0,.004,.154,.003,C.wood());
  const sail=new T.Shape();sail.moveTo(-.056,.021);sail.lineTo(-.006,.143);sail.lineTo(-.006,.021);
  mesh(boat,new T.ShapeGeometry(sail),C.plaster(pearl),0,0,.001);
  for(let i=0;i<5;i++)box(print,(i-2)*.081,-.254+(i%2)*.019,.022,.039+(i%3)*.013,.004,.002,C.plaster('#a6daca'));
  for(let i=0;i<3;i++)for(const s of [-1,1]){
   const x=(morning?-1:1)*(.028+i*.052),y=.186+(i%2)*.034;
   link(print,[x,y,.013],[x+.015*s,y+.009,.013],.0024,C.plaster('#396a67'))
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
  for(let j=0;j<8;j++){
   const z=-7.871+2.46*j,x=side*15.83;
   cyl(details,x,.412,z,.071,.103,.862,pine,10);
   cyl(details,x,.892,z,.129,.137,.132,gold,10);
   for(const y of [.258,.757])box(details,x,y,z+1.23,.067,.064,2.48,ink)
  }
  // Garden boundary is modelled in garden.js.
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
  for(const x of [1.51,2.815])planted.planter(side*(6.84+x),1.351)
 }
 planted.finish();
 if(pause)await pause();
 for(const part of [details,far,sky,town,lobby,inside])batchStatic(T,part,part===far||part===details?'x':null);
 // Motions use the renderer's timeline; no per-object RAF and no camera cut at a threshold.
 // Modelling stations along the keel keeps a rounded bow and a dry, flared lip.
 function hull(g,len,beam,height,c){
  const parts=[[-.12,.67,'#203d45'],[.21,.887,'#a34228'],[.277,.924,c],[.823,1.023,c],[.904,1.044,'#fff3ce'],[1.01,1,'#94543a']];
  const ring=16;
  for(let i=1;i<parts.length;i++){
   const p=[],index=[];
   for(let k=i-1;k<=i;k++){
    const [v,w]=parts[k];
    for(let j=0;j<ring;j++){
     const a=PI*2*j/ring,xx=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.604),z=Math.sin(a);
     p.push(len*xx*(.895+.117*w),(v+.112*xx**6)*height,beam*z*(1.186-.198*xx)*w)
    }
   }
   for(let j=0;j<ring;j++){
    const a=j,b=(j+1)%ring;
    index.push(a,a+ring,b,b,a+ring,b+ring);
    if(i===parts.length-1&&j>0&&j<ring-1)index.push(ring,b+ring,a+ring)
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
   geo.setIndex(index);geo.computeVertexNormals();mesh(g,geo,parts[i][2],0,0,0)
  }
 }
 const ferry=group('Morning_ferry',root,-3,-.43,-20.45);
 hull(ferry,2.166,.551,.489,pearl);
 const ferryWindow=C.glaze('#345d67',false);
 C.block(ferry,-.056,.729,0,2.74,.463,.955,.081,'#fff0d4');
 C.block(ferry,-.065,1.009,0,3.063,.118,1.226,.041,pine);
 C.block(ferry,.298,1.196,0,1.298,.315,.772,.038,pearl);
 C.block(ferry,.313,1.363,0,1.448,.06,.869,.027,brick);
 for(const k of [-1,1]){
  for(let j=-3;j<4;j++)C.block(ferry,j*.371-.068,.752,k*.478,.325,.272,.042,.018,ferryWindow);
  for(let j=-1;j<=1;j++)C.block(ferry,j*.354+.298,1.201,k*.389,.299,.215,.032,.014,ferryWindow);
  for(let j=-1;j<=1;j++)cyl(ferry,j*1.09,.49,k*.597,.113,.113,.056,ink,10).rotation.x=PI/2;
  for(let j=0;j<4;j++)cyl(ferry,1.32+j*.152,.651,k*(.419-j*.076),.011,.011,.322,pine,6);
  link(ferry,[1.321,.811,k*.419],[1.781,.811,k*.188],.015,pine);
  C.ring(ferry,-.067,.712,k*.542,.111,.031,brick,14,'front')
 }
 for(let j of [-1,1])C.block(ferry,1.312,.744,j*.203,.031,.254,.347,.011,ferryWindow);
 cyl(ferry,-.937,1.209,0,.116,.129,.346,brick,12);
 cyl(ferry,-.937,1.371,0,.137,.137,.055,ink,12);
 cyl(ferry,.611,1.585,0,.012,.021,.405,pine,7);
 const foam=tex(256,128,(p,w,h)=>{
  const r=C.seeded(398);
  for(let i=0;i<360;i++){
   const u=r(),y=(i%2?1:-1)*(.44*(1-u)+.165*(r()-.55));
   p.fillStyle=i%3?'#adffff87':'#f4fff6aa';
   p.beginPath();p.ellipse(u*w,h*(.49+y),r()*6+1,r()*.65+.52,(i%2?-.162:.162),0,PI*2);p.fill()
  }
 });
 const wake=surface(ferry,-3.15,.032,0,4.156,2.74,foam,true,true,true);
 wake.receiveShadow=false;
 ferry.traverse(o=>{o.castShadow=false;o.receiveShadow=false});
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
 const moorings=[],anchorage=group('Anchorage',root);
 const sails=new T.BufferGeometry(),sailPos=[],sailFace=[];
 for(let j=0;j<=7;j++)for(let i=0;i<=6;i++){
  const u=i/6,v=j/7;
  sailPos.push(u*1.327*(1-v)+.073,.384+v*2.263+.114*u*(1-v),.197*Math.sin(PI*u)*(1-v));
  if(i&&j){const q=j*7+i;sailFace.push(q-8,q-7,q-1,q-7,q,q-1)}
 }
 sails.setAttribute('position',new T.Float32BufferAttribute(sailPos,3));sails.setIndex(sailFace);sails.computeVertexNormals();
 for(const side of [-1,1]){
  for(let j=0;j<4;j++){
   const edge=j<3;
   const o=group('Sloop',root,side*(edge?20.826+j%2*2.122:10.339),-.396,edge?9.26-j*7.43:-17.73,side*(edge?1.34:.449));
   hull(o,1.717,.413,.332,j===1?'#d56d48':'#236578');
   const shade=C.ao(anchorage,o.position.x,-.417,o.position.z,4.574,1.52,.707);
   shade.rotation.order='YXZ';shade.rotation.y=o.rotation.y;
   C.block(o,-.179,.367,0,.925,.252,.603,.042,pearl);
   box(o,-.169,.395,.307,.741,.084,.019,ink);
   cyl(o,0,1.544,0,.019,.033,2.68,'#89633a',8);
   link(o,[.022,.374,0],[1.45,.488,0],.019,'#986038');
   link(o,[0,2.717,0],[-1.493,.312,0],.007,pearl);
   const canvas=new T.MeshLambertMaterial({color:j%2?'#fff8d8':'#fff4df',side:T.DoubleSide});
   mesh(o,sails,canvas,0,.123,0);
   mesh(o,sails,new T.MeshLambertMaterial({color:j===1?'#ffa966':'#f87851',side:T.DoubleSide}),0,.146,0,-.885,.826,1);
   C.ring(o,.652,.327,.457,.088,.02,brick,14,'front');
   o.traverse(a=>{a.receiveShadow=a.castShadow=false});batchStatic(T,o);moorings.push(o)
  }
 }
 batchStatic(T,anchorage);
 // A sphere spanning a whole row of plants intersects the street even from
 // a closed office. Test its tight, wind-padded box against the true off-axis
 // projection instead. Static world coordinates only; doors/actors stay live.
 const boxes=[],frustum=new T.Frustum(),vp=new T.Matrix4(),lastView=new T.Matrix4();
 for(const node of [town,trees,details,far]){
  node.updateWorldMatrix(true,true);
  node.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh||!o.userData.combined)return;
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   const bounds=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).expandByScalar(.035);
   const outdoor=node!==town||o.name.startsWith('Side_headlands')||o.name.startsWith('Courtyard');
   o.matrixAutoUpdate=false;
   boxes.push({o,bounds,outdoor})
  })
 }
 // Conservative window cones. The player can still see the actual boats
 // through both buildings. Only objects entirely behind a wall are rejected.
 let indoors=false;
 const holes=[
  {office:false,axis:'z',across:'x',sign:-1,at:-4.427,lo:-8.179,hi:-5.492,sill:.59,top:2.558},
  {office:true,axis:'z',across:'x',sign:-1,at:-5.067,lo:3.846,hi:5.855,sill:.63,top:2.773},
  {office:true,axis:'x',across:'z',sign:-1,at:4.221,lo:-5.499,hi:.504,sill:.416,top:2.789},
  ...[0,1].map(i=>({office:!!i,axis:'z',across:'x',sign:1,at:-.08,
     lo:doors[i].x-3.09,hi:doors[i].x+3.09,sill:-.23,top:2.822}))
 ];
 for(const w of holes){
  const b=w.bounds=new T.Box3();
  b.min[w.axis]=w.at-.122;b.max[w.axis]=w.at+.122;
  b.min[w.across]=w.lo;b.max[w.across]=w.hi;
  b.min.y=w.sill;b.max.y=w.top
 }
 let apertures=0;
 function visible(box){
  if(!frustum.intersectsBox(box))return false;
  if(!indoors)return true;
  const l=box.min,h=box.max;
  for(const w of holes){
   if(!w.open)continue;
   const i=w.axis,a=w.across;
   const far=w.sign===1?h[i]-w.base:w.base-l[i];
   if(far<w.depth)continue;
   const near=Math.max(w.depth,w.sign===1?l[i]-w.base:w.base-h[i]);
   if(h[a]<w.center+w.left*(w.left>0?near:far)||l[a]>w.center+w.right*(w.right<0?near:far))continue;
   if(h.y<w.height+w.bottom*(w.bottom>0?near:far)||l.y>w.height+w.up*(w.up<0?near:far))continue;
   return true
  }
  return false
 }
 function screen(camera){
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  if(vp.equals(lastView))return false;
  lastView.copy(vp);
  frustum.setFromProjectionMatrix(vp);
  const eye=camera.position,office=eye.x>0;
  indoors=Math.abs(Math.abs(eye.x)-6.84)<2.518&&eye.z<-.272&&eye.z>(office?-4.837:-4.202)&&eye.y<2.57;
  apertures=0;
  if(indoors)for(const w of holes){
   w.open=w.office===office&&frustum.intersectsBox(w.bounds);
   if(!w.open)continue;
   apertures++;
   w.base=eye[w.axis];w.depth=w.sign*(w.at-w.base);
   w.center=eye[w.across];w.height=eye.y;
   w.left=(w.lo-w.center)/w.depth;w.right=(w.hi-w.center)/w.depth;
   w.bottom=(w.sill-eye.y)/w.depth;w.up=(w.top-eye.y)/w.depth
  }
  for(const {o,bounds,outdoor} of boxes){
   o.visible=outdoor?visible(bounds):frustum.intersectsBox(bounds);
   if(!o.visible||!o.shoreBins)continue;
   let first=-1,last=0;
   for(const bin of o.shoreBins){
    if(!(outdoor?visible(bin.box):frustum.intersectsBox(bin.box)))continue;
    if(first<0)first=bin.from;
    last=bin.to
   }
   if(first<0)o.visible=false;
   else {o.firstIndex=first;o.indexCount=last-first}
  }
  sky.visible=!indoors||apertures>0;
  return true
 }
 // Move the light through the window, not the user's viewpoint. These
 // values do not allocate new materials or shadow maps on a time change.
 const noon=[0xffe6b9,0xf5f8ff,0xffe5c8,0xffffff,0xffffff].map(c=>new T.Color(c));
 const sunset=[0xffb07c,0xe0e5ff,0xffba85,0xc69397,0xffbf89].map(c=>new T.Color(c));
 const eveningMaterials=new Map();
 for(const p of [sky,far,town])p.traverse(o=>{
  if(o.isMesh&&(o.name.startsWith('Weather_')||o.name.startsWith('Across_the_bay_')||o.name.startsWith('Side_headlands_')))
   eveningMaterials.set(o.material,o.name.startsWith('Weather_')?4:3)
 });
 // Pools, lantern bloom and skyline windows belong to the world, not to a CSS camera filter.
 const twilight=group('Lantern_hour',root);twilight.visible=false;
 const midnight=[0x759ae0,0x7297ed,0x9883ad,0x344677,0x293567].map(c=>new T.Color(c));
 const sunrise=[0xffcf89,0xfff1df,0xffd5b3,0xe6dada,0xffdbb4].map(c=>new T.Color(c));
 const glints=tex(128,128,(p)=>{
  const gr=p.createRadialGradient(64,64,1,64,64,64);
  for(const [n,c] of [[0,'#ffffe5'],[.14,'#ffdb86a8'],[.43,'#ffad563e'],[1,'#ff9c3900']])gr.addColorStop(n,c);
  p.fillStyle=gr;p.fillRect(0,0,128,128)
 });
 const shine=new T.SpriteMaterial({map:glints,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
 const spill=new T.MeshBasicMaterial({map:glints,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 function luminous(x,y,z,scale,ground=false){
  const bloom=new T.Sprite(shine);bloom.position.set(x,y,z);bloom.scale.set(scale,scale,1);
  twilight.add(bloom);
  if(ground){
   const pool=mesh(twilight,new T.PlaneGeometry(5.7,5.7),spill,x,.017,z);
   pool.rotation.x=-PI/2;pool.castShadow=pool.receiveShadow=false
  }
 }
 for(const sign of [-1,1]){
  luminous(sign*2.576,2.697,3.329,2.38,true);
  luminous(sign*2.68,2.58,-6.75,2.08,true);
  luminous(sign*3.41,2.58,9.62,2.05,true);
  luminous(sign*6.84,2.483,.86,1.416,true)
 }
 const glows=[];
 for(const color of ['#ffd790','#ffe8bf']){
  const m=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false});
  glows.push(m)
 }
 const dots=group('Lights_across_the_water',twilight),jitter=C.seeded(1941);
 for(let x=-32;x<=32;x+=.86){
  const h=1+Math.floor(jitter()*7);
  for(let y=0;y<h;y++){
   if(jitter()<.49)continue;
   const o=box(dots,x,1.9+.58*y,-37.8,.25,.118,.036,glows[jitter()<.3?1:0]);
   o.castShadow=o.receiveShadow=false
  }
 }
 // One instanced draw per colour instead of a pass for each distant window.
 for(const m of glows){
  const list=dots.children.filter(o=>o.material===m);
  if(!list.length)continue;
  const groupLights=new T.InstancedMesh(list[0].geometry,m,list.length);
  list.forEach((o,i)=>{o.updateMatrix();groupLights.setMatrixAt(i,o.matrix);o.removeFromParent()});
  dots.add(groupLights)
 }
 // The table lamp has its own switch. Do not turn it into the overhead key light.
 const officeLight=scene.getObjectByName('Office_softbox');
 const lampPosition=bulb.position.clone(),workPosition=officeLight?.position.clone();
 function lightStep(dt,still){
  const title=document.body.dataset.phase==='launch';
  const goal=title?0:late,dark=title?0:night,warm=title?0:morning;
  if(C.dusk.value===goal&&C.night.value===dark&&C.dawn.value===warm)return false;
  function advance(u,to){
   let t=still||title?to:T.MathUtils.lerp(u.value,to,1-Math.exp(-4.7*dt));
   u.value=Math.abs(to-t)<.0015?to:t;return u.value
  }
  const t=advance(C.dusk,goal),n=advance(C.night,dark),a=advance(C.dawn,warm);
  function tint(color,i){
   color.lerpColors(noon[i],sunset[i],t).lerp(sunrise[i],a).lerp(midnight[i],n)
  }
  tint(sun.color,0);sun.intensity=(2.77-.34*t-.44*a)*(1-.87*n);
  tint(day.color,1);tint(day.groundColor,2);day.intensity=2.22-.395*t-.12*a-.79*n;
  for(const [m,i] of eveningMaterials)tint(m.color,i);
  const on=Math.min(1,t*.29+n*.93);
  twilight.visible=on>.01;shine.opacity=on*.55;spill.opacity=on*.57;
  for(const m of glows)m.opacity=on*.91;
  bulb.position.copy(lampPosition);bulb.position.x+=.39*n;bulb.position.z-=.36*n;
  bulb.intensity=1.98+n*6.9;
  if(officeLight){
   officeLight.position.copy(workPosition);officeLight.position.z+=1.936*n;
   officeLight.position.y-=.137*n;officeLight.intensity=1.12+n*5.49
  }
  return t!==goal||n!==dark||a!==warm
 }
 const path=createWayfinding({T,scene});
 let clockTime=0,last=0;

 function update(now,camera,still,walk){
  const dt=last?Math.min(.064,Math.max(0,(now-last)*.001)):1/60;last=now;
  if(!still)clockTime+=dt;
  const t=clockTime,{x,z}=camera.position;
  const moved=screen(camera);
  planted.update(t,x,z,visible,moved);arcade.update(x,z);
  sky.position.set(x,0,z);sky.rotation.y=Math.sin(t*.009)*.127;
  let changed=lightStep(dt,still);
  for(let i=0;i<2;i++){
   const d=doors[i],open=Math.abs(x-d.x)<2.11&&Math.abs(z-.265)<2.53;
   const goal=open?1:0;
   if(Math.abs(goal-d.offset)>.0004||Math.abs(d.speed)>.004){
    changed=true;
    const a=d.offset-goal,b=d.speed+16*a,k=Math.exp(-dt*16);
    d.offset=still?goal:goal+(a+b*dt)*k;d.speed=still?0:(d.speed-16*dt*b)*k;
    for(let side=0;side<2;side++)d.leaves[side].position.x=d.x+(side?1:-1)*(.501+1.061*d.offset)
   }
   // Exterior privacy glass keeps idle rooms culled. From inside, the lights face the garden.
   const inRoom=Math.abs(x-d.x)<3.38&&z<.76&&z> -5.61;
   (i?room:home).visible=inRoom||open||d.offset>.003||(!i&&z<=-5.38&&Math.abs(x-d.x)<3.65)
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
  // Both places have real windows onto the moving ferry, pier and sky.
  for(let i=0;i<moorings.length;i++){
   const m=moorings[i];
   m.position.y=-.433+.032*Math.sin(t*1.63+i);
   m.rotation.z=.023*Math.sin(t*1.31+i*.618)
  }
  coast.update(t,indoors&&!apertures);
  ferry.position.x=15*Math.sin(t*.097-.38);ferry.position.y=-.429+Math.sin(1.5*t)*.032;
  ferry.rotation.z=.011*Math.sin(1.7*t);
  wake.position.x=-3.15*Math.sign(Math.cos(t*.097-.38));
  wake.position.y=-ferry.position.y-.41;wake.scale.x=4.156*Math.cos(t*.097-.38);
  wake.material.opacity=Math.min(1,Math.abs(wake.scale.x)*.51);
  soaring(t);
  return changed
 }
 return {root,blocks,sky,doors,update,path,bulb,ferry,shiftTime,dispose:coast.dispose}
};
