// The street canopy is built in three scales: tapered wood, lobed crowns and folded leaf sprays.
window.growPromenade=function(J){
 const {T,C,group,mesh,cyl,box,tex,trees,details,town,PI,rect}=J;
 const {sin,cos,abs,max,min,sqrt}=Math,r=C.seeded(44882),tau=2*PI;
 const bark=C.paint('#915137',.91,0,C.grain,'o'),curb=C.plaster('#e9b17f',false);
 const woodCells=new Map(),beds=group('Raised_beds',trees);
 let stems;
 const wind={value:0},clusters=[],pool=new Map(),dummy=new T.Object3D();
 // Keep separate north/south instance buffers so the frustum can reject entire rows.
 function instance(name,g,m,x,y,z,w,h,d,a,b,c,col,cast=false){
  const sector=(x<0?'west':'east')+(z>9.1?'back':abs(x)>10?'outer':z>5?'near':abs(x)<3.788?'pier':'shop');
  const id=name+'_'+sector;
  if(name==='Spray'&&sector.endsWith('pier'))g=C.blade(5,true);
  if(!pool.has(id))pool.set(id,{g,m,cast,items:[],sector,name});
  dummy.position.set(x,y,z);dummy.rotation.set(a,b,c,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();
  pool.get(id).items.push([dummy.matrix.clone(),new T.Color(col)])
 }
 function canopyMaterial(leaf=false){
  const m=new T.MeshLambertMaterial({color:'#ffffff',vertexColors:true,
   side:leaf?T.DoubleSide:T.FrontSide,emissive:leaf?'#1c2b03':'#0d1c05'});
  m.customProgramCacheKey=()=>leaf?'bay-leaf':'bay-crown';
  m.onBeforeCompile=s=>{
   s.uniforms.windTime=wind;
   s.vertexShader='uniform float windTime;\n'+s.vertexShader.replace('#include <project_vertex>',`
    vec4 mvPosition=instanceMatrix*vec4(transformed,1.0);
    float amp=smoothstep(.6,3.9,mvPosition.y);
    float phase=windTime*1.571+mvPosition.x*.54+mvPosition.z*.36;
    mvPosition.x+=amp*(.036*sin(phase)+.019*sin(phase*2.+mvPosition.y));
    mvPosition.z+=amp*.023*cos(phase+.23);
    `+(leaf?'mvPosition.y+=.022*amp*position.y*sin(phase*3.+mvPosition.y*3.4);':'')+`
    mvPosition=modelViewMatrix*mvPosition;
    gl_Position=projectionMatrix*mvPosition;
   `)
   // Curved faces pick up the sun along their outer rim. Keep the
   // transmission local to green tissue instead of lifting ambient light.
   const code=leaf?`
    float along=vMapUv.y;
    float f=abs(vMapUv.x-.5)*2.;
    vec3 n=normal*mat3(viewMatrix);
    float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    float sunward=.42+.58*max(dot(n,normalize(vec3(-.61,.95,.62))),0.);
    outgoingLight*=mix(vec3(.78,.88,.84),vec3(1.14,1.09,.89),along);
    float glint=pow(max(0.,dot(n,normalize(vec3(-.39,.76,.638)))),5.);
    outgoingLight+=diffuseColor.rgb*vec3(.75,.63,.146)*(.42*rim+smoothstep(.85,.993,f))*sunward;
    float scatter=smoothstep(.215,.818,along)*(.29+.71*sunward);
    outgoingLight+=vec3(.251,.201,.064)*glint*scatter;
    outgoingLight+=vec3(.227,.173,.023)*diffuseColor.g*scatter*(.73+rim);
   `:`
    float top=.5+.5*(normal*mat3(viewMatrix)).y;
    float sunward=max(dot(normal*mat3(viewMatrix),normalize(vec3(-.48,.74,.68))),0.);
    outgoingLight*=mix(vec3(.607,.777,1.32),vec3(1.21,1.081,.939),top);
    outgoingLight+=vec3(.38,.201,.04)*pow(sunward,6.)*smoothstep(.3,.638,top);
   `;
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',code+'#include <opaque_fragment>')
  };
  return m
 }
 const leaves=canopyMaterial(true),lobes=canopyMaterial();
 const vein=tex(128,256,(p,w,h)=>{
  const fill=p.createLinearGradient(0,0,w,0);
  fill.addColorStop(0,'#fffde4');fill.addColorStop(.142,'#e5f4b7');fill.addColorStop(.465,'#f8fddc');fill.addColorStop(.494,'#9cb464');fill.addColorStop(.505,'#f9ffb4');
  fill.addColorStop(.535,'#fffdef');fill.addColorStop(1,'#f7fdb4');p.fillStyle=fill;p.fillRect(0,0,w,h);
  p.lineWidth=1.49;p.strokeStyle='#8b983653';
  for(let i=0;i<8;i++)for(const d of [-1,1]){
   const y=256-i*29.5;
   p.beginPath();p.moveTo(64,y);p.bezierCurveTo(64+d*11,y-12,64+d*36,y-14,64+d*67,y-42);p.stroke()
  }
 });
 leaves.map=vein;
 const fleck=C.repeat(tex(256,128,(p,w,h)=>{
  const r=C.seeded(884);p.fillStyle='#f4fbe0';p.fillRect(0,0,w,h);
  for(let i=0;i<790;i++){
   const x=r()*w,y=r()*h,size=.83+r()*3.61;
   p.fillStyle=i%3?'#486a1331':'#fff9bc58';
   for(let j=-1;j<=1;j++){
    p.beginPath();p.ellipse(x+j*w,y,size*.82,size,r()*3.14,0,tau);p.fill()
   }
  }
 }));
 lobes.map=fleck;
 function makeLobe(){
  const g=new T.SphereGeometry(1,12,9),a=g.attributes.position,c=[];
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
   const q=1+.087*sin(9*x+3*z)*sin(7*y-2*x)+.067*cos(8*z-y)*cos(9*y);
   a.setXYZ(i,q*x,q*y,q*z);
   const v=.734+y*.418+.049*sin(15*x*y);
   c.push(v*(.903+.378*y),v,.845*v)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g
 }
 // Thousands of buds and petals use the same smooth 20-face seed. The
 // non-indexed primitive repeats each tip ~5 times. Keep distinct UV seams.
 function seedShape(){
  const original=new T.IcosahedronGeometry(1,0),shape=new T.BufferGeometry();
  const {position,uv}=original.attributes,p=[],u=[],indices=[],seen=new Map();
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i),a=uv.getX(i),b=uv.getY(i);
   const key=[x,y,z,a,b].join(',');
   if(!seen.has(key)){seen.set(key,p.length/3);p.push(x,y,z);u.push(a,b)}
   indices.push(seen.get(key))
  }
  const xyz=new T.Float32BufferAttribute(p,3);
  shape.setAttribute('position',xyz);shape.setAttribute('normal',xyz.clone());
  shape.setAttribute('uv',new T.Float32BufferAttribute(u,2));shape.setIndex(indices);
  original.dispose();return shape
 }
 const cap=makeLobe(),spray=C.blade(6,true),short=C.blade(3),bud=seedShape();
 const buds=new T.MeshLambertMaterial({emissive:'#111903',map:fleck}),daub=bud;
 buds.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   float growth=.5+.5*(normal*mat3(viewMatrix)).y;
   outgoingLight*=mix(vec3(.354,.553,.781),vec3(1.09,1.052,.929),smoothstep(.126,.938,growth));
   #include <opaque_fragment>
  `)
 };
 const petal=new T.MeshLambertMaterial({emissive:'#291604'});
 const greens=['#70ac38','#99d632','#4b9b42','#9cc72f','#408b3f','#b0d633','#5fa535'];
 const tint=(a)=>greens[(a*greens.length)|0];
 function branch(points,radii,n=8){
  const p=[],indices=[],uv=[],curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
  const seg=points.length*2,b=curve.computeFrenetFrames(seg,false);
  for(let i=0;i<=seg;i++){
   const t=i/seg,u=t*(radii.length-1),f=min(radii.length-2,u|0),rad=T.MathUtils.lerp(radii[f],radii[f+1],u-f);
   const pt=curve.getPointAt(t);
   for(let j=0;j<=n;j++){
    const a=tau*j/n,rr=rad*(1+.043*cos(5*a+t*4));
    const q=pt.clone().addScaledVector(b.normals[i],cos(a)*rr).addScaledVector(b.binormals[i],sin(a)*rr);
    p.push(q.x,q.y,q.z);uv.push(t*1.78,j/n);
    if(i&&j){const k=(n+1)*i+j;indices.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)}
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();mesh(stems,g,bark,0,0,0).name='Bough'
 }
 function clump(x,y,z,w,h,d,detail,bright){
  const col=new T.Color(tint(r())).multiplyScalar(bright);
  instance('Crown',cap,lobes,x,y,z,w,h,d,.06*r(),tau*r(),.2*(r()-.5),col,false);
  const count=detail?22:5;
  for(let k=0;k<count;k++){
   const a=k*2.3999632,b=(k+.42)/count*1.78-.86,side=sqrt(1-b*b),sz=(.143+r()*.223)*w;
   const u=x+.919*w*side*cos(a),v=y+.877*h*b,l=z+.93*d*side*sin(a);
   const c=col.clone().multiplyScalar((.711+b*.291+r()*.393));
   instance('Buds',bud,buds,u,v,l,sz,sz*(.71+.33*r()),sz*.88,a,b,0,c);
   if(detail&&k%4===2){
    for(let j=0;j<3;j++){
     const t=PI/2-a+(j-1)*.566,yaw=1.35+r()*.966;
     const len=(.211+r()*.15)*w;
     instance('Spray',spray,leaves,u,v+.022,l,len*.61,len,len*.34,yaw,t,(j-1)*.78,tint(r()))
    }
   }
  }
 }
 function tree(x,z,s=1){
  const band=z>9?'rear':abs(x)>9?'outer':z>5?'front':'pier';
  if(!woodCells.has(band))woodCells.set(band,group('Boughs_'+band,trees));
  stems=woodCells.get(band);
  rect(x,z,.6,.6);
  const hero=abs(x)<7&&z>6&&z<8,shore=abs(x)<3&&z<0;
  const large=hero||shore,dx=(x<0?1:-1);
  const bend=dx*(hero?.307:.12)*s,base=hero?3.681:shore?2.978:1.73+1.37*s;
  const w=hero?1.17:shore?.862:s*.937;
  const bottom=z>5.51&&z<8||abs(x)>12?.146:0;
  const pt=[x+bend,base-.23,z-.09];
  branch([[x,bottom,z],[x+.041,base*.35,z+.064],[x-bend*.18,base*.62,z+.022],pt,[x+bend*.9,base+w,z]],
    [.204*s,.136*s,.113*s,.088*s,.038*s],large?12:8);
  for(let i=0;i<5;i++){
   const a=i*tau/5;
   branch([[x+.04,.49*s+bottom,z],[x+.11*s*cos(a),.135*s+bottom,z+.108*s*sin(a)],
    [x+.297*s*cos(a),.011+bottom,z+.294*s*sin(a)]],[.065*s,.078*s,.015*s],6)
  }
  C.ao(stems,x,bottom+.022,z,1.32*s,1.25*s,.51);
  if(shore||z>10){
   C.block(stems,x,.012,z,.74,.023,.741,.012,curb);
   C.block(stems,x,.029,z,.661,.012,.656,.005,'#96623d')
  }
  for(let j=0;j<7;j++){
   const a=tau*j/7+.13*r(),k=cos(a),l=sin(a);
   const radius=w*(.73+.34*r());
   const x1=pt[0]+k*radius,z1=z+l*radius,y1=base+w*(r()*.45-.042)+
      (hero?.349*(k*dx+.32):.111*cos(a*2.67+.33));
   const foot=[x+.035,base*((large?.566:.57)+.174*r()),z+.02];
   const elbow=[x+(.514*k+.224*l)*radius+bend*.35,y1-.41*w,z+(.53*l-.12*k)*radius];
   if(!large||j%2===0)branch([foot,elbow,[x1,y1,z1]],[.083*s,.053*s,.016*s],7);
   else branch([[x+bend*.41,base*.78,z+.03],elbow,[x1,y1,z1]],[.058*s,.043*s,.014*s],6);
   if(large)branch([elbow,[x1+.148*l,y1-w*.24,z1-.11*k],[x1+.38*l,y1+.13,z1-.26*k]],[.046*s,.028*s,.011*s],6);
   const rw=(.592+.168*r())*w;
   clump(x1,y1,z1,rw,rw*.89,rw*.94,large,.85+.19*r());
   if(hero){
    clump(x1-.268*k,y1+.576,z1-.257*l,rw*.97,rw*.95,rw,large,1.09);
    for(let j=0;j<5;j++){
     const t=j*1.2566,ax=x1+.72*rw*cos(t),az=z1+.77*rw*sin(t);
     const yy=y1+(.13*r()-.497)*rw,phi=PI/2-t;
     for(let n=-1;n<=1;n++){
      const L=.279+.178*r();
      instance('Spray',spray,leaves,ax,yy,az,L*.627,L,L*.48,1.68+.79*r(),phi+n*.55,n*.79,'#9dca42')
     }
    }
   }
  }
  // Side-lit sprays at the lower fork are also seen through the office
  // windows. Use a separate seed so that the rest of the promenade stays put.
  if(shore){
   const leaf=C.seeded(x>0?9413:5281);
   for(let k=0;k<4;k++){
    const ang=.44+k*.68,reach=.94+.33*leaf();
    const tip=[x-dx*reach*cos(ang),2.438+.224*leaf(),z+reach*sin(ang)];
    const mid=[x-dx*.44*cos(ang),2.351+.087*leaf(),z+.358*sin(ang)];
    branch([[x,2.053,z],mid,tip],[.052,.034,.013],6);
    for(let i=0;i<5;i++){
     const angle=ang+i*1.256,end=[tip[0]+.205*cos(angle),tip[1]+.092*leaf(),tip[2]+.293*sin(angle)];
     branch([tip,end],[.012,.005],4);
     for(let j=-1;j<=1;j++){
      const size=.164+leaf()*.128;
      const color=['#deee55','#a5ce2b','#7eb530','#e3ed5b','#539626'][Math.floor(leaf()*5)];
      instance('Spray',spray,leaves,...end,.735*size,size,.813*size,
         .181+leaf()*.87,.667*ang+leaf()-.5,PI+j*.961+.44*leaf(),color)
     }
    }
   }
  }
  // The entrance trees frame the signs. A fan of folded leaves grows out
  // of a real branch towards the street, leaving gaps below the crown.
  if(hero){
   const l=C.seeded(x<0?914:721),unit=l();
   const start=[x+.187*dx,2.649,z+.08],fork=[x+1.667*dx,3.127+unit*.17,z+.034];
   branch([start,[x+.799*dx,2.825,z+.076],fork,[x+2.571*dx,3.829,z-.152]],
          [.144,.113,.072,.018],9);
   const tipLow=[x+2.455*dx,3.198,z-.231];
   branch([fork,[x+2.081*dx,3.072,z-.193],tipLow],[.064,.042,.019],7);
   // New lower boughs are physically connected, not green cards above the shop.
   const lower=C.seeded(x<0?235:321);
   for(let i=0;i<9;i++){
    const u=i/8,a=u*2.14;
    const start=[x+dx*(1.78+.72*u),3.164+.082*cos(5*a),z-.121*u];
    const end=[start[0]+dx*.12,start[1]+.062+lower()*.122,start[2]+.103*lower()];
    branch([start,end],[.016,.005],5);
    for(let j=-1;j<=1;j++){
     const len=.236+lower()*.148;
     const tint=['#94c92e','#39813b','#6ca61b','#85b82f','#cce744'][Math.floor(lower()*5)];
     instance('Spray',spray,leaves,...end,len*.74,len,len*.61,.11+lower()*.817,dx*(.17+lower()*.693),
      PI+j*.868+lower()*.435-.105,tint)
    }
   }
   for(let j=0;j<8;j++){
    const t=j/7;
    const tip=[x+dx*(1.59+t*1.329),3.262+t*.754+l()*.29,z-.045+l()*.315];
    const join=[fork[0]+dx*t*.81,fork[1]+t*.335,z+.074],elbow=[tip[0]-dx*.17,tip[1]-.131,z+.207];
    branch([join,elbow,tip],[.041,.022,.009],5);
    for(let k=0;k<4;k++){
     const yy=tip[1]+k*.325+l()*.269-.263;
     const xx=tip[0]+dx*(l()-.5)*.455,zz=tip[2]+l()*.203;
     const shade=kk=>['#eaff41','#83c531','#b6df2e','#70c235','#559232','#f1fe60','#5fb037'][kk];
     for(let i=-1;i<=1;i++){
      const len=.239+l()*.151,clr=shade((l()*7)|0);
      instance('Spray',spray,leaves,xx,yy,zz,len*.69,len,len*.46,.065+l()*.959,dx*(.268+l()*.97),PI+i*1.01+l()*.35-.17,clr)
     }
     if(k%2){
      const len=.259+l()*.236;
      instance('Spray',spray,leaves,xx,yy,zz,len*.66,len,len*.54,.348+l()*.673,dx*.74,dx*(1.21+l()*.522),'#dbe849')
     }
    }
   }
  }
  clump(pt[0],base+.685*w,z,.95*w,.791*w,.93*w,large,1.093);
  if(shore||hero)for(let i=0;i<3;i++)clump(pt[0]+cos(2.094*i)*.6*w,base+.769*w,z+sin(i*2.094)*.633*w,.629*w,.701*w,.603*w,true,1.19)
 }
 function flowers(x,y,z,s,n=3){
  for(let i=0;i<n;i++){
   const a=2.4*i;
   instance('Leaves',short,leaves,x,y,z,s*.087,s*(.092+r()*.11),s*.106,1.13+r()*.8,a,r()-.47,tint(r()))
  }
  const c=['#ff8a31','#fffbd3','#ffd44d','#fff7e8','#e85627'][Math.floor(r()*5)];
  const size=(.038+r()*.036)*s,cy=y+s*(.063+.094*r());
  for(let i=0;i<5;i++){
   const a=i*tau/5,b=sin(a)*size*.62;
   instance('Petals',daub,petal,x+cos(a)*size*.61,cy+.725*b,z-.67*b,.56*size,.448*size,.46*size,0,0,a,c)
  }
  instance('Petals',daub,petal,x,cy+.009*s,z+.014*s,size*.37,size*.37,size*.37,0,0,0,'#ffa51c')
 }
 function lawn(x,z,w,d){
  rect(x,z,w,d);
  C.block(beds,x,.051,z,w,.122,d,.028,curb);
  C.block(beds,x,.118,z,w-.14,.081,d-.14,.028,'#779947');
  for(let k=0;k<2;k++){
   const wide=k===0?w:d,count=Math.floor(wide/.46);
   for(const side of [-1,1])for(let j=0;j<count;j++){
    const offset=(j+.5-count/2)*wide/count;
    C.block(beds,x+(k?side*(w/2-.068):offset),.103,z+(k?offset:side*(d/2-.068)),
     k?.132:wide/count-.007,.137,k?wide/count-.007:.132,.014,C.plaster(j%3?'#eac69b':'#eebb84',false))
   }
  }
  if(abs(x)<9&&z>6){
   const dir=Math.sign(x);
   for(let j=0;j<13;j++){
    const xx=dir*(4.175+r()*.928),zz=6.104+r()*1.46;
    instance('Buds',bud,buds,xx,.204,zz,.17,.141,.161,r(),r(),0,tint(r()));
    flowers(xx,.292,zz,.79+r()*.48,7)
   }
  }
  // A broken edge of groundcover hides the flat centre of the garden bed.
  if(z>6&&abs(x)<10){
   const seed=C.seeded(811+(x<0?1:0));
   for(let i=0;i<23;i++){
    const xx=x+(seed()-.5)*(w-.38),zz=z+(seed()-.5)*(d-.46),b=.144+seed()*.184;
    instance('Buds',bud,buds,xx,.213,zz,b,b*.621,b,seed(),seed(),seed(),tint(seed()));
    for(let k=-1;k<=1;k++){
     const u=.105+seed()*.16;
     instance('Leaves',short,leaves,xx,.234,zz,.1,u,.139,1.233+seed(),k*1.34,-.3+seed()*.48,tint(seed()))
    }
   }
  }
  const seaGarden=abs(x)>11.2;
  if(seaGarden){
   const leaf=C.seeded(8742+Math.round(x*28));
   // Near the seawall, low sprays grow towards the light in loose bands.
   for(let i=0;i<Math.round(3.6*w*d);i++){
    const xx=x+(leaf()-.5)*(w-.47),zz=z+(leaf()-.5)*(d-.5),a=leaf()*tau;
    const size=.158+.123*leaf(),count=5+(i%3);
    for(let k=0;k<count;k++){
     const b=a+k*2.39,l=size*(.65+leaf()*.946);
     instance('Leaves',short,leaves,xx+.065*cos(b),.176,zz+.065*sin(b),.536*l,l,l*.847,
      .487+leaf()*1.176,PI/2-b,leaf()*.89-.5,tint(leaf()))
    }
    if(i%3===0){
     const c=i%2?'#fff6cd':'#ffaf3b',cy=.181+size*.728;
     for(let k=0;k<5;k++){
      const b=k*tau/5;
      instance('Petals',daub,petal,xx+cos(b)*.037,cy+sin(b)*.019,zz+.025*sin(b),.031,.023,.028,0,a,b,c)
     }
     instance('Petals',daub,petal,xx,cy+.013,zz-.002,.019,.021,.018,0,0,a,'#fb8b3e')
    }
    if(i%2)C.ao(beds,xx,.16,zz,.817,.792,.381)
   }
  }
  for(let n=0;n<min(70,w*d*5);n++){
   const xx=x+(r()-.5)*(w-.39),zz=z+(r()-.5)*(d-.39),size=.17+r()*.19;
   instance('Buds',bud,buds,xx,.192,zz,size,size*(seaGarden?.569:.657),size*.96,r(),r(),0,tint(r()));
   if(n%2===0)C.ao(beds,xx,.1597,zz,size*3.43,size*3.16,.629)
   if(n%2&&abs(x)<10)flowers(xx,.175+size*.48,zz,.99)
  }
 }
 function planter(x,z){
  const pot=group('Potted_boxwood',beds,x,0,z);
  C.turn(pot,0,0,0,[[0,.01],[.148,.01],[.157,.024],[.205,.355],[.216,.356],
   [.222,.38],[.222,.416],[.216,.426],[.193,.426],[.183,.379],[0,.379]],C.plaster('#d07548',false),24);
  C.ring(pot,0,.409,0,.211,.016,C.plaster('#ffe4ae',false),18);
  cyl(pot,0,.385,0,.184,.176,.027,'#54361a',18);cyl(pot,0,.466,0,.031,.048,.178,bark,9);
  C.ao(pot,0,.005,0,.835,.714,.47);
  for(let i=0;i<15;i++){
   const a=i*2.4,h=.45+r()*.165,v=(.617-h)*.935;
   const xx=x+v*cos(a),zz=z+v*sin(a),w=.079+r()*.096;
   instance('Buds',bud,buds,xx,h,zz,w,w*.735,w*.86,.42,r(),-.16,tint(r()));
   for(let k=-1;k<=1;k++){
    const s=.157+r()*.117;
    instance('Leaves',short,leaves,xx,h-.01,zz,s*.643,s,s*.59,1.04+r()*.83,PI/2-a,k*.81,tint(r()))
   }
  }
  rect(x,z,.481,.464)
 }
 function basket(x,y,z,w){
  for(let i=0;i<25;i++){
   const xx=x+((i+.25+r()*.49)/25-.5)*w,b=y+.032+r()*.077;
   instance('Buds',bud,buds,xx,b,z,.109,.103,.147,.135,r()*.91,0,tint(r()));
   flowers(xx,b+.034,z+.042,.82+r()*.42,6)
  }
 }
 function finish(){
  for(const stems of woodCells.values())batchStatic(T,stems,'x');
  batchStatic(T,beds,'x');
  for(const [key,{g,m,cast,items,sector,name}] of pool){
   const batch=new T.InstancedMesh(g,m,items.length);batch.name=key;
   items.forEach(([a,c],i)=>{batch.setMatrixAt(i,a);batch.setColorAt(i,c)});
   batch.castShadow=cast;batch.receiveShadow=cast;
   batch.computeBoundingSphere();batch.boundingSphere.radius+=.17;
   batch.computeBoundingBox();batch.boundingBox.expandByScalar(.142);
   batch.renderOrder=2;
   trees.add(batch);
   // Wind-padded tiles share one draw. Only compact the instance buffers when
   // a tile crosses the frustum. Never recompute geometry or touch a shadow caster.
   const cell={batch,sector,name,center:batch.boundingSphere.center,rad:batch.boundingSphere.radius};
   if((items.length>18||name==='Crown')&&!cast){
    const size=name==='Crown'?2:name==='Spray'?6:12;
    const parts=[],tmp=new T.Box3();
    if(!g.boundingBox)g.computeBoundingBox();
    for(let i=0;i<items.length;){
     const start=i,box=new T.Box3();
     for(;i<Math.min(start+size,items.length);i++){
      tmp.copy(g.boundingBox).applyMatrix4(items[i][0]);box.union(tmp)
     }
     parts.push({start,end:i,box:box.expandByScalar(.146),visible:true})
    }
    cell.tiles=parts;
    cell.pose=batch.instanceMatrix.array.slice();cell.ink=batch.instanceColor.array.slice();
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);batch.instanceColor.setUsage(T.DynamicDrawUsage)
   }
   clusters.push(cell)
  }
  pool.clear()
 }
 function update(time,x,z,visible,moved){
  wind.value=time;
  if(!moved)return;
  for(const cell of clusters){
   const {batch,name,center,rad,tiles}=cell;
   const dx=center.x-x,dz=center.z-z,limit=(name==='Crown'?55:name==='Spray'||name==='Leaves'?17:24)+rad;
   batch.visible=dx*dx+dz*dz<limit*limit&&visible(batch.boundingBox);
   if(!batch.visible||!tiles)continue;
   let changed=false;
   for(const tile of tiles){
    const next=visible(tile.box);
    if(next!==tile.visible){changed=true;tile.visible=next}
   }
   if(changed){
    let first=0;
    for(const {visible,start,end} of tiles){
     if(!visible)continue;
     batch.instanceMatrix.array.set(cell.pose.subarray(16*start,16*end),16*first);
     batch.instanceColor.array.set(cell.ink.subarray(3*start,3*end),3*first);
     first+=end-start
    }
    batch.count=first;
    batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true
   }
   batch.visible=batch.count>0
  }
 }
 return {tree,lawn,basket,planter,flowers,finish,update}
};
