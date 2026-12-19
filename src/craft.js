// Shared millwork. Geometry is in metres, colour inputs in sRGB; no remote environment assets.
window.makeCraft=function({T,tex,mesh,group,link,surface,box,PI}){
 const {min,max,abs,cos,sin,sqrt,round}=Math;
 function seeded(seed){let s=seed>>>0;return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
 const rand=seeded(31078),geos=new Map(),mats=new Map(),dusk={value:0},night={value:0},dawn={value:0};
 function repeat(t){t.wrapS=t.wrapT=T.RepeatWrapping;return t}
 function pixels(ctx,w,h,fn){
  const image=ctx.createImageData(w,h),d=image.data;
  for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i+=4){const a=fn(k,j);d[i]=a[0];d[i+1]=a[1];d[i+2]=a[2];d[i+3]=a[3]??255}
  ctx.putImageData(image,0,0)
 }
 const grain=repeat(tex(1024,512,(c,w,h)=>{
  const arcs=new Float32Array(w),fibre=new Float32Array(h);
  for(let i=0;i<w;i++)arcs[i]=sin(i*2*PI/w)*3.4+sin(i*6*PI/w+.7)*2.5+cos(i*14*PI/w)*.75;
  for(let i=0;i<h;i++)fibre[i]=(rand()-.5)*16;
  pixels(c,w,h,(x,y)=>{
   const q=y+arcs[x]*(.39+cos(y*PI/64)*.41)+1.5*sin(2*PI*(x/w+y/256));
   const b=209+fibre[round(q)&511]+(rand()-.5)*18+4*sin(q*PI/16)+2.9*cos(q*PI/3.2)+5*cos(q*PI/64);
   return [b+15,b+8,b]
  });
  c.lineCap='round';
  for(let j=0;j<1300;j++){
   const y=rand()*h,x=rand()*w,l=rand()**2*410+9,s=rand()*4;
   c.lineWidth=.27+rand()*.92;c.strokeStyle=rand()>.44?'#fff1de49':'#632d1831';
   for(let b=x;b+l>=0;b-=w){c.beginPath();c.moveTo(b,y);c.bezierCurveTo(b+l*.3,y+s,b+.65*l,y-s,b+l,y+s*.38);c.stroke()}
  }
  for(let i=0;i<9;i++){
   const x=55+rand()*914,y=48+rand()*416;
   c.strokeStyle='#76361119';c.lineWidth=.85;
   for(let j=1;j<=6;j++){c.beginPath();c.ellipse(x,y,j*7.1,j*.91,.01,0,PI*2);c.stroke()}
  }
 }));
 function speckle(size,dark=220,amplitude=27,warp=0){
  return repeat(tex(size,size,(p,w,h)=>pixels(p,w,h,(x,y)=>{
   const m=dark+(rand()-.5)*amplitude+warp*((x%4<2?1:-1)+(y%4<2?1:-1));
   return [m,m,m]
  })))
 }
 const pore=speckle(384,239,18),flax=speckle(384,221,40,5),stucco=speckle(384,247,12);
 stucco.repeat.set(3.5,3.5);
 // Directional window, blind transmission, room-edge bounce and horizon highlights.
 // In world space so neither the sun beam nor the brass glints follow the orbit camera.
 const roomLight=`
  vec3 localP = cameraPosition-vViewPosition*mat3(viewMatrix)-vec3(6.84,0.,-2.5);
  vec3 nWorld = normal * mat3(viewMatrix);
  float sillX=localP.x+2.79;
  float enterY=localP.y+mix(.594,.374,bayDusk)*sillX;
  float enterZ=localP.z-.447*sillX;
  float aperture=smoothstep(.60,.68,enterY)*(1.-smoothstep(2.59,2.76,enterY))*
                  smoothstep(-2.85,-2.71,enterZ)*(1.-smoothstep(2.44,2.64,enterZ));
  float pane=abs(fract(enterZ/.97+.5)-.5);
  float jamb=smoothstep(.006,.078,pane);
  float stripe=.5+.5*cos(27.*(enterY+.078*enterZ));
  float shade=mix(.40,1.,smoothstep(.19,.81,stripe));
  float sunlit=aperture*jamb*shade*max(dot(nWorld,normalize(vec3(-1.,.594,-.447))),0.);
  float edge=min(min(2.81-abs(localP.x),localP.z+2.72),2.58-abs(localP.y-1.385)*1.91);
  float join=1.-.16*(1.-smoothstep(-.035,.25,edge));
  float floorOcclusion=(1.-smoothstep(.03,.68,localP.y))*(1.-smoothstep(.50,1.34,length(localP.xz*vec2(.80,1.40))));
  // Soft penumbra from the second, slatted rear light. Its stripes wrap the legs.
  float travel=localP.z+2.645, top=localP.y+mix(.62,.462,bayDusk)*travel+.101*(localP.x+2.);
  float west=localP.x-.143*travel;
  float bayWindow=smoothstep(-2.81,-2.57,west)*(1.-smoothstep(-1.31,-1.04,west))*
       smoothstep(.91,1.12,top)*(1.-smoothstep(2.51,2.74,top));
  float lightBands=.5+.5*cos(49.*(top-.005*travel));
  float daylight=bayWindow*mix(.075,1.,smoothstep(.21,.73,lightBands))*
     max(dot(nWorld,normalize(vec3(-.25,.85,-.96))),0.);
  float cabinet=(1.-smoothstep(-2.21,-1.88,localP.z))*smoothstep(-2.89,-2.61,localP.x);
  float underShelf=1.-smoothstep(.04,.187,abs(localP.y-.853));
  float shelves=1.-smoothstep(-2.327,-2.198,localP.z);
  float fileY=fract((localP.y-.906)/.431);
  float topShadow=.34*pow(fileY,3.)+.33*(1.-smoothstep(.0,.16,fileY));
  float racks=smoothstep(.924,.995,localP.y)*smoothstep(1.05,1.14,localP.x);
  outgoingLight*=1.-cabinet*(.38*underShelf*(1.-step(.86,localP.y))+.25*(1.-smoothstep(.04,.32,localP.y)));
  outgoingLight*=1.-racks*shelves*topShadow;
  outgoingLight*=1.-.32*(1.-smoothstep(.02,.31,abs(localP.z+2.136)))*(1.-smoothstep(.02,.21,localP.y));
  float apron=(1.-smoothstep(.918,1.13,abs(localP.x)))*(1.-smoothstep(.509,.62,abs(localP.z)));
  outgoingLight*=1.-apron*.46*(1.-smoothstep(.015,.136,abs(localP.y-.661)))*(1.-step(.663,localP.y));
  // Indirect warmth beneath the ceiling spots and the two bands of
  // wall panelling. Inset edges, unlike a colour filter, respond to position.
  float ceiling=smoothstep(2.566,2.726,localP.y);
  vec2 fromLamp=vec2(abs(localP.x)-.871,abs(mod(localP.z+.831,1.62)-.81));
  float warmSpot=ceiling*(1.-smoothstep(.05,.827,length(fromLamp)));
  float sideWall=smoothstep(2.66,2.796,abs(localP.x));
  float sideJoin=sideWall*((1.-smoothstep(.00,.153,abs(localP.y-.644)))+
                   (1.-smoothstep(.0,.259,abs(localP.y-2.61))));
  // Wall bounce dies in the pilasters next to the cabinets; the top
  // window softly lights the files but not the ceiling of each cubby.
  float tallEdge=(1.-smoothstep(.035,.45,abs(localP.z+2.151)))*sideWall;
  float frameAO=(1.-smoothstep(.061,.34,abs(localP.z+2.65)))*
     (1.-smoothstep(.0,.285,min(abs(localP.x-1.031),abs(localP.x+1.132))));
  float fileLight=racks*shelves*(1.-smoothstep(.382,1.04,fileY));
  outgoingLight*=1.-.32*sideJoin-.28*tallEdge-.27*frameAO;
  outgoingLight+=diffuseColor.rgb*vec3(.21,.124,.061)*fileLight;
  outgoingLight*=join*(1.-.28*floorOcclusion);
  outgoingLight+=diffuseColor.rgb*(vec3(.48,.301,.121)*warmSpot+vec3(.175,.103,.081)*sideWall+
     vec3(.068,.031,.015)*(1.-smoothstep(.02,.906,abs(localP.x))));

  outgoingLight+=diffuseColor.rgb*(1.-bayNight)*(mix(vec3(1.18,.92,.56),vec3(1.35,.596,.27),bayDusk)*sunlit*(1.-floorOcclusion)+mix(vec3(2.76,2.13,1.16),vec3(3.71,1.67,.84),bayDusk)*daylight+vec3(.134,.103,.072)*(1.-smoothstep(.0,3.,sillX))+vec3(.095,.063,.034)*smoothstep(.84,2.65,sillX));
 `;
 // Recesses under sills, projecting panels and cornices retain a cool reflected sky.
 // Diffuse morning light at home. Two sources: the open bay window and
 // a softer strip from the porch. Project the casement bars onto the floor
 // in metres, never screen space, and attenuate underneath the writing desk.
 const homeLight=`
  vec3 hPos=cameraPosition-vViewPosition*mat3(viewMatrix)-vec3(-6.84,0.,-3.82);
  vec3 hNorm=normal*mat3(viewMatrix);
  float span=hPos.z+.725;
  vec2 entry=hPos.xy+vec2(-.466,mix(.635,.436,bayDusk))*span;
  float jamb=(1.-smoothstep(.91,1.18,abs(entry.x)))*smoothstep(.73,.87,entry.y)*
              (1.-smoothstep(2.216,2.52,entry.y))*smoothstep(.008,.174,span);
  float mullion=smoothstep(.008,.082,abs(entry.x-.66))*
                smoothstep(.013,.073,abs(entry.y-1.96));
  float under=(1.-smoothstep(1.08,1.41,abs(hPos.x)))*(1.-smoothstep(.542,.795,abs(hPos.z)))*
               (1.-smoothstep(.601,.705,hPos.y));
  float along=min(min(2.988-abs(hPos.x),hPos.z+.706),min(3.855-hPos.z,2.70-hPos.y));
  float corner=.65+.35*smoothstep(-.12,.271,along);
  float skirt=1.-smoothstep(.0,.36,hPos.y);
  float edges=(1.-smoothstep(.01,.29,2.988-abs(hPos.x)))*skirt;
  float sunKey=max(0.,dot(hNorm,normalize(vec3(-.466,.635,-1.))));
  float stream=jamb*(.13+.87*mullion)*(1.-under)*sunKey;
  float wallGlow=(1.-smoothstep(.01,2.49,span))*.285;
  float porch=smoothstep(2.,3.24,hPos.z)*.196;
  float shadeGlow=1.-smoothstep(.05,.894,distance(hPos,vec3(-2.518,1.657,3.118)));
  outgoingLight*=corner*(1.-.31*edges)*(1.-.327*under);
  outgoingLight+=diffuseColor.rgb*(mix(vec3(1.95,1.34,.78),vec3(2.205,1.06,.53),bayDusk)*stream*(1.-bayNight)+mix(vec3(1.,.73,.45),vec3(.21,.31,.73),bayNight)*(wallGlow+porch)+vec3(.59,.34,.13)*shadeGlow*(1.+bayNight)+vec3(.063,.051,.038));
 `;
 const arcadeLight=`
  vec3 streetPos=cameraPosition-vViewPosition*mat3(viewMatrix);
  float dx=abs(abs(streetPos.x)-6.84);
  float edgeZ=streetPos.z-.57;
  float level=streetPos.y;
  float band=(1.-smoothstep(0.,.265,abs(level-4.822)))*(1.-step(4.825,level));
  float drip=(1.-smoothstep(0.,.33,abs(level-2.881)))*(1.-step(2.88,level));
  float sill=(1.-smoothstep(0.,.241,abs(level-.625)))*(1.-step(.624,level))*smoothstep(1.22,1.38,dx);
  float facade=smoothstep(.176,.348,streetPos.z)*(1.-smoothstep(.788,.998,streetPos.z))*
      (1.-smoothstep(3.09,3.43,dx));
  float coffer=(1.-smoothstep(0.,.127,abs(dx-1.05)))*smoothstep(.41,.57,edgeZ+.50);
  float grounded=1.-smoothstep(.02,.32,level);
  float damp=facade*(.37*band+.26*drip+.47*sill+.23*coffer+.44*grounded);
  outgoingLight*=1.-damp*vec3(1.,1.04,1.06);
  outgoingLight+=vec3(.125,.072,.026)*diffuseColor.rgb*smoothstep(.01,.6,level);
 `;
 const enamel=`
  vec3 eyeW = normalize(vViewPosition);
  vec3 nRefl = reflect(-eyeW,normal)*mat3(viewMatrix);
  float facing = pow(1.-max(dot(eyeW,normal),0.),3.);
  float tBand = .5+.5*nRefl.y;
  float windowSpec = smoothstep(.33,.81,-nRefl.x)*smoothstep(.37,.53,tBand)*(1.-smoothstep(.82,.96,tBand));
  float bars = .43+.57*smoothstep(.08,.18,abs(fract(nRefl.z*3.5)-.5));
  float softbox = smoothstep(.79,.963,dot(nRefl,normalize(vec3(.45,.68,.41))));
  float strip = smoothstep(.934,.999,1.-abs(tBand-.79))*.59;
  vec3 sunSpec = vec3(.95,.95,.88)*(windowSpec*bars*1.85+softbox*1.2+strip);
  vec3 env = mix(vec3(.11,.059,.038),vec3(.43,.31,.15),tBand)
           + sunSpec + vec3(.09,.1,.08)*smoothstep(.35,.55,tBand);
  float glint = clamp(1.-roughness*1.26,0.,1.);
  // A warm reflected wood rail below the cooler window. A rough surface
  // smooths it to an amber lobe; polished brass keeps a distinct dark horizon.
  float rail=1.-smoothstep(.012,.092,abs(tBand-.402));
  float bevelLight=1.-smoothstep(.004,.042,abs(tBand-.485));
  outgoingLight*=1.-metalness*glint*(.19+.62*rail);
  env*=1.-rail*.7;
  env+=vec3(.62,.426,.194)*bevelLight;
  outgoingLight+=glint*mix((.102+.29*facing)*(sunSpec+vec3(.08)),env*diffuseColor.rgb*1.34,metalness);
 `;
 function finish(m,recipe){
  if(!recipe)return m;
  m.userData.recipe=recipe;
  m.customProgramCacheKey=()=> 'bay-material-v3-'+recipe;
  m.onBeforeCompile=s=>{
   const pin='#include <opaque_fragment>';
   if(recipe.includes('i')||recipe.includes('h')){
    s.uniforms.bayDusk=dusk;s.uniforms.bayNight=night;
    s.fragmentShader='uniform float bayDusk,bayNight;\n'+s.fragmentShader
   }
   s.fragmentShader=s.fragmentShader.replace(pin,(recipe.includes('i')?roomLight:recipe.includes('a')?arcadeLight:recipe.includes('h')?homeLight:'')+
    (recipe.includes('p')?enamel:'')+`
      vec3 excess=max(outgoingLight-.81,vec3(0.));
      outgoingLight=min(outgoingLight,vec3(.81))+.235*excess/(excess+.235);
    `+pin)
  };
  return m
 }
 function paint(color,roughness=.69,metalness=0,map=null,recipe='i'){
  if(typeof color!=='string')return color;
  // Matte plaster, linen and uncoated board share a diffuse lobe. Keep the
  // same light/shadow code; reserve the full specular BRDF for wood, glazes
  // and metals. A diffuse surface never reads the enamel shader's uniforms.
  const matte=roughness>=.58&&!metalness&&!recipe.includes('p');
  const key=[color,matte?'matte':roughness,metalness,map?.id,recipe].join('_');
  if(!mats.has(key)){
   const m=matte?new T.MeshLambertMaterial({color,map}):new T.MeshStandardMaterial({color,roughness,metalness,map});
   mats.set(key,finish(m,recipe))
  }
  return mats.get(key)
 }
 const wood=(color='#e59861',indoor=true)=>paint(color,.47,.025,grain,indoor?'ip':'p');
 const glaze=(color,inside=true)=>paint(color,.24,.1,null,inside?'ip':'p');
 const bronze=(color='#f5b54c',inside=true)=>paint(color,.245,.78,null,inside?'ip':'p');
 const fabric=c=>paint(c,.91,0,flax);
 const plaster=(c,inside=true)=>paint(c,.87,0,stucco,inside?'i':'o');
 // A spherically rounded cuboid, with separate fillet resolution and X/Y/Z grain directions.
 // No scaling of the normals after rounding, even for the thinnest moulding.
 // One-segment fillet: six broad quads, twelve edge strips and eight corner
 // triangles = 44 rather than a 108-triangle subdivided cube. Interpolate
 // the two neighbouring face normals across each bevel, not across the board.
 function chamfer(d,r,axis){
  const xyz=[],normal=[],uv=[],ix=[],g=new T.BufferGeometry();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  function tri(i,j,k){
   a.fromArray(xyz,i*3);b.fromArray(xyz,j*3).sub(a);c.fromArray(xyz,k*3).sub(a);
   if(b.cross(c).dot(a)>0)ix.push(i,j,k);else ix.push(i,k,j)
  }
  const quad=(i,j,k,l)=>{tri(i,j,k);tri(i,k,l)};
  for(let f=0;f<3;f++){
   const u=axis===f?(axis+1)%3:axis,v=3-f-u;
   for(let m=0;m<8;m++){
    const offset=xyz.length;
    for(let j=0;j<3;j++){
     const s=(m>>j)&1?1:-1;
     xyz.push(s*(d[j]-(j===f?0:r)));normal.push(j===f?s:0)
    }
    uv.push(xyz[offset+u]*.73+.5,xyz[offset+v]*1.71+.5)
   }
   const offs=f*8,bit=1<<f,A=1<<u,B=1<<v;
   for(const i of [offs,offs+bit])quad(i,i+A,i+A+B,i+B)
  }
  for(let f=0;f<3;f++){
   const n=(f+1)%3,other=1<<(3-f-n);
   for(let m=0;m<8;m++)if(!(m&other))quad(f*8+m,n*8+m,n*8+m+other,f*8+m+other)
  }
  for(let i=0;i<8;i++)tri(i,i+8,i+16);
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
  return g
 }
 function bevel(w,h,d,r,along='x',n=1){
  const key=[w,h,d,r,along,n].join('/');
  if(geos.has(key))return geos.get(key);
  r=min(r,.493*min(w,h,d));
  if(n===1&&r>0){
   const b=chamfer([w/2,h/2,d/2],r,'xyz'.indexOf(along));
   geos.set(key,b);return b
  }
  const k=r>0?2*n+1:1,g=new T.BoxGeometry(2,2,2,k,k,k),a=g.attributes;
  const dims=[w/2,h/2,d/2],axis='xyz'.indexOf(along);
  const v=new T.Vector3(),nv=new T.Vector3(),q=[0,0,0],sig=[0,0,0];
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i);
   for(let j=0;j<3;j++){
    const p=v.getComponent(j);sig[j]=Math.sign(p);
    nv.setComponent(j,sig[j]*max(0,(abs(p)*k-1)/max(1,k-1)))
   }
   if(r>0){
    nv.normalize();
    for(let j=0;j<3;j++)q[j]=sig[j]*(dims[j]-r)+nv.getComponent(j)*r;
    a.normal.setXYZ(i,nv.x,nv.y,nv.z)
   }else for(let j=0;j<3;j++)q[j]=sig[j]*dims[j];
   a.position.setXYZ(i,...q);
   const face=Math.floor(i/((k+1)*(k+1)*2));
   const u=axis===face?(axis+1)%3:axis,b=3-face-u;
   a.uv.setXY(i,q[u]*.73+.5,q[b]*1.71+.5)
  }
  geos.set(key,g);return g
 }
 function block(parent,x,y,z,w,h,d,r,m,along='x',n=1,name='Joinery'){
  const o=mesh(parent,bevel(w,h,d,r,along,n),m,x,y,z,1,1,1,name);
  return o
 }
 // Horizontal board with independent plan radius and edge roll. Continuous UVs over the lip.
 function board(parent,x,y,z,w,h,d,corner,roll,m,name='Solid_board'){
  const xyz=[],uv=[],indices=[],sides=10,segments=(sides+1)*4;
  const rings=[],push=(y,r)=>rings.push([y,r]);
  const b=min(roll,h*.48,corner*.9);
  for(let j=0;j<=5;j++){const a=PI*.5*j/5;push(-h/2+b-b*cos(a),b-b*sin(a))}
  for(let j=0;j<=5;j++){const a=PI*.5*j/5;push(h/2-b+b*sin(a),b-b*cos(a))}
  rings.forEach(([yy,inset],l)=>{
   for(let i=0;i<4;i++)for(let j=0;j<=sides;j++){
    const angle=(i+j/sides)*PI/2,xx=(w/2-corner)*(i===1||i===2?-1:1)+(corner-inset)*cos(angle);
    const zz=(d/2-corner)*(i>=2?-1:1)+(corner-inset)*sin(angle);
    xyz.push(xx,yy,zz);uv.push(xx/w+.5,.5-zz/d);
    if(l){
     const ix=i*(sides+1)+j,a=(l-1)*segments+ix,c=(l-1)*segments+(ix+1)%segments;
     indices.push(a,a+segments,c,c,a+segments,c+segments)
    }
   }
  });
  // Duplicate the cap rings so the centre triangles do not distort grazing highlights.
  for(let end=0;end<2;end++){
   const start=end?(rings.length-1)*segments:0,base=xyz.length/3;
   xyz.push(0,end?h/2:-h/2,0);uv.push(.5,.5);
   for(let j=0;j<segments;j++){
    const a=start+j;xyz.push(...xyz.slice(3*a,3*a+3));uv.push(...uv.slice(2*a,2*a+2));
    const n=base+1+j,k=base+1+(j+1)%segments;
    indices.push(base,end?k:n,end?n:k)
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  return mesh(parent,geo,m,x,y,z,1,1,1,name)
 }
 // Optional third profile value: authored contact occlusion.
 // Bake it into the same vertex-colour stream as the joinery; don't put
 // translucent shadow cards through a curved rim or add another texture.
 const fired=new Map();
 function turn(parent,x,y,z,profile,m,n=32,name='Turned'){
  const points=profile.map(([radius,height])=>new T.Vector2(radius,height));
  const g=new T.LatheGeometry(points,n);
  if(profile.some(row=>row.length>2)){
   const col=[];
   for(let i=0;i<=n;i++)for(const [,,light=1] of profile){
    col.push(light,light*(.935+light*.065),light*(.858+light*.142))
   }
   g.setAttribute('color',new T.Float32BufferAttribute(col,3));
   if(!fired.has(m)){
    const clay=finish(m.clone(),m.userData.recipe);clay.vertexColors=true;fired.set(m,clay)
   }
   m=fired.get(m)
  }
  return mesh(parent,g,m,x,y,z,1,1,1,name)
 }
 function tube(parent,points,r,m,steps=16,ring=8,name='Bend'){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return mesh(parent,new T.TubeGeometry(curve,steps,r,ring),m,0,0,0,1,1,1,name)
 }
 function ring(parent,x,y,z,r,t,m,n=28,orient='flat'){
  const o=mesh(parent,new T.TorusGeometry(r,t,6,n),m,x,y,z);
  if(orient==='flat')o.rotation.x=PI/2;
  if(orient==='side')o.rotation.y=PI/2;
  return o
 }
 const fades=new Map();
 function smudge(kind='oval'){
  if(!fades.has(kind))fades.set(kind,tex(192,192,(p,w,h)=>{
   if(kind==='oval'){
    const c=p.createRadialGradient(96,96,3,96,96,95);
    for(const [t,a] of [[0,.98],[.32,.77],[.64,.31],[.84,.08],[1,0]])c.addColorStop(t,'rgba(56,22,10,'+a+')');
    p.fillStyle=c;p.fillRect(0,0,w,h)
   }else{
    const tight=kind==='sharp',pad=tight?14:39;
    p.fillStyle='#341409';p.filter='blur('+(tight?6:16)+'px)';
    p.beginPath();p.roundRect(pad,pad,192-pad*2,192-pad*2,tight?9:20);p.fill()
   }
  }));
  return fades.get(kind)
 }
 function ao(parent,x,y,z,w,d,opacity,kind='oval',flat=true){
  const o=surface(parent,x,y,z,w,d,smudge(kind),flat,true,true);
  o.material.opacity=opacity;o.material.side=T.FrontSide;o.renderOrder=1;o.name='Soft_join';
  o.castShadow=o.receiveShadow=false;return o
 }
 // A real folded blade. Each half has a different normal; edges and tip catch the light.
 function blade(steps=6,curved=false){
  const key=(curved?'curved-leaf':'leaf')+steps;if(geos.has(key))return geos.get(key);
  const geo=new T.BufferGeometry(),p=[],uv=[],ix=[],c=[];
  const half=curved?2:1,stride=2*half+1;
  for(let j=0;j<=steps;j++){
   const t=j/steps,arc=sin(PI*t);
   const wide=.004+.47*arc**(curved?.66:.74)*(curved?1.046-.19*t:.7+.6*t);
   for(let col=-half;col<=half;col++){
    const i=col/half,edge=curved?i*i:abs(i);
    const rib=curved?.116*(1-edge)+.019*(1-abs(i)):.105*(1-edge);
    p.push(i*wide,t,(.21+rib)*arc-.18*t*t);
    uv.push(i*.5+.5,t);const h=.40+.55*t+(1-edge)*.18;c.push(h*1.13,h,h*.87)
   }
   if(j)for(let i=0;i<stride-1;i++){
    const k=(j-1)*stride+i;ix.push(k,k+1,k+stride,k+1,k+stride+1,k+stride)
   }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);geo.computeVertexNormals();geos.set(key,geo);return geo
 }
 return {seeded,dusk,night,dawn,repeat,grain,pore,flax,speckle,paint,wood,glaze,bronze,fabric,plaster,finish,bevel,
         block,board,turn,tube,ring,smudge,ao,blade}
};
