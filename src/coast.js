// Real geometry all the way to the far bank. The tide is a single plane, not 850 strips.
window.buildShore=function(J){
 const {T,C,scene,root,sky,far,details,town,group,mesh,box,cyl,surface,link,tex,PI}=J;
 const {sin,cos,abs,max,min,sqrt}=Math,r=C.seeded(1904);
 const flat=color=>new T.MeshBasicMaterial({color});
 const skyMap=tex(8,1024,(p,w,h)=>{
  const g=p.createLinearGradient(0,0,0,h);
  for(const [pos,c] of [[0,'#286dc9'],[.28,'#3794e9'],[.394,'#53b1fa'],[.442,'#77ccff'],
    [.473,'#a4dffc'],[.503,'#ffe7b8'],[1,'#94d5d5']])g.addColorStop(pos,c);
  p.fillStyle=g;p.fillRect(0,0,w,h)
 });
 const dome=mesh(sky,new T.SphereGeometry(78,40,32),new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,depthWrite:false}),0,0,0);
 // Only the sky dome mixes to a lower sunset horizon. Do not grade the
 // frame: paper, skin, enamel and UI remain lit by their actual sources.
 dome.material.onBeforeCompile=s=>{
  s.uniforms.dusk=C.dusk;s.uniforms.midnight=C.night;s.uniforms.morning=C.dawn;
  s.fragmentShader='uniform float dusk,midnight,morning;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float h=vMapUv.y;
   vec3 apricot=mix(vec3(1.,.529,.187),vec3(.932,.404,.392),smoothstep(.498,.557,h));
   vec3 night=mix(vec3(.164,.234,.469),vec3(.022,.066,.21),smoothstep(.61,.85,h));
   outgoingLight=mix(outgoingLight,mix(apricot,night,smoothstep(.523,.677,h)),dusk);
   outgoingLight=mix(outgoingLight,vec3(1.,.672,.412),morning*.69*(1.-smoothstep(.49,.623,h)));
   vec3 darkSky=mix(vec3(.075,.128,.296),vec3(.006,.012,.055),smoothstep(.48,.72,h));
   vec2 glint=vMapUv*vec2(444.,222.);
   float seed=fract(sin(dot(floor(glint),vec2(42.195,11.347)))*4375.22);
   float star=step(.925,seed)*(1.-smoothstep(.01,.095,length(fract(glint)-vec2(.5))))*smoothstep(.5,.57,h);
   float radius=length((vMapUv-vec2(.776,.582))*vec2(1.94,1.));
   darkSky+=vec3(.81,.91,1.)*(.79*star+.207*exp(-radius*43.));
   darkSky=mix(darkSky,vec3(1.,.879,.69),1.-smoothstep(.0127,.0133,radius));
   outgoingLight=mix(outgoingLight,darkSky,midnight);
   #include <opaque_fragment>
  `)
 };
 dome.castShadow=dome.receiveShadow=false;dome.renderOrder=1000;
 function gradGeo(segments,light,shade,amp=.0){
  const geo=new T.SphereGeometry(1,segments,Math.max(5,Math.round(segments*.58)));
  const a=geo.attributes.position,colors=[];
  const low=new T.Color(shade),high=new T.Color(light);
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
   const k=1+amp*sin(6.3*x+3*z)*cos(8*y+x)+amp*.58*cos(z*12+2*x-2*y);
   a.setXYZ(i,x*k,y*k,z*k);
   const c=low.clone().lerp(high,min(1,max(0,.526+y*.69-.14*x+.12*z)));
   colors.push(c.r,c.g,c.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo
 }
 const fluffy=gradGeo(14,'#fffef7','#b4d4f5',.06),tuft=gradGeo(8,'#fffdf4','#b7d6f6',.055);
 const quadrants=Array.from({length:8},(_,i)=>group('Weather_'+i,sky));
 const billow=new T.MeshBasicMaterial({vertexColors:true});
 function cloud(a,y,w){
  const px=47*sin(a),pz=-47*cos(a),sector=Math.floor((a+PI*2+.33)/(PI*.25))%8,p=group('Trade_cloud',quadrants[sector],px,y,pz,-a);
  for(let i=-3;i<=3;i++){
   const h=w*(.1+(.2-.049*abs(i))*r()+.064*(3-abs(i)));
   mesh(p,abs(i)>=2?tuft:fluffy,billow,i*.346*w,h*.4,r()*1.7,h*1.5,h*.81,h)
  }
  mesh(p,fluffy,billow,0,0,0,w*.935,w*.121,w*.413);
  const puff=C.seeded(912+Math.round(a*413));
  for(let j=-5;j<=5;j++){
   const q=(.072+.044*puff()+.021*(5-abs(j)))*w;
   mesh(p,tuft,billow,j*.194*w,(.105+puff()*.428)*q,w*(.26-.007*j*j),1.43*q,q*.771,q*.954)
  }
  for(let j=0;j<4;j++)mesh(p,tuft,billow,(j%2?1:-1)*(.66+.19*j)*w,w*(.011+j*.064),-.67,w*.29,w*(.064+.012*j),w*.255)
 }
 cloud(-.249,14.351,6.27);cloud(-.042,10.53,4.39);cloud(.46,15.362,6.544);
 for(let i=0;i<13;i++)cloud(.673+i*.403,4.1+r()*11.2,4+r()*5);
 for(const view of quadrants)batchStatic(T,view);
 // The skyline has separate faces, spandrels, occasional setbacks and a mountain silhouette.
 const hill=gradGeo(13,'#a4d3db','#85bac5',.055);
 for(let j=-6;j<=6;j++){
  const x=j*9.98,z=-49-r()*6;
  mesh(far,hill,billow,x,.1,z,14+j%3,3.4+abs(j)*1.15+r()*1.3,6)
 }
 const skyline=group('Estuary',far);
 for(let j=-18;j<=18;j++){
  const x=j*2.54,z=-42-r()*5,w=1.412+r()*1.53,h=2.35+r()**2*7.17;
  const primary=['#c7dbe5','#b5d5e5','#bad5e6','#e8e8d7','#d6e2e3'][Math.floor(r()*5)];
  box(skyline,x,h/2-.56,z,w,h,2.243,flat(primary));
  box(skyline,x+w*.452,h/2-.59,z+.028,.134*w,h,2.301,flat('#8ab9d1'));
  box(skyline,x-w*.414,h/2-.693,z+1.132,.116*w,h,.052,flat('#fff3d0'));
  if(j%3===1)box(skyline,x,h-.361,z,w*.69,.461,1.569,flat(primary));
  for(let i=1;i<h-1;i+=.689)box(skyline,x-.053,i,z+1.138,w*.67,.236,.044,flat('#9fbfd6'))
 }
 const tower=group('Lantern_tower',far,5.24,0,-39.6);
 const profile=[];
 for(let i=0;i<=22;i++){
  const u=i/22;
  profile.push([.688+2.364*(u-.665)**2,u*16.74])
 }
 C.turn(tower,0,0,0,profile,flat('#90b4cf'),24);
 for(let i=0;i<17;i++){
  const a=2*PI*i/17;
  const pts=[0,.25,.5,.75,1].map(u=>[(.721+2.364*(u-.665)**2)*cos(a+u),u*16.77,(.721+2.364*(u-.665)**2)*sin(a+u)]);
  C.tube(tower,pts,.025,flat('#dbe3e7'),12,3)
 }
 for(const [y,a,b,h,col] of [[16.543,1.009,.825,.573,'#c8d9e0'],[16.895,1.11,1.16,.193,'#fff0d4'],
   [17.263,.93,.872,.581,'#8cafca'],[17.652,1.159,1.228,.29,'#f4e6bf'],[17.91,.331,.743,.29,'#cbdbe2'],
   [19.172,.026,.14,2.39,'#6e9cb7']])cyl(tower,0,y,0,a,b,h,flat(col),24);
 const island=gradGeo(8,'#c7de70','#609b91',.108),cedar=gradGeo(7,'#9ccc80','#539387',.105);
 for(let j=-39;j<=39;j++){
  const x=j*1.058,z=-35.4-r()*2.7,h=.81+r()*1.45;
  mesh(far,j%3?cedar:island,billow,x,h*.29,z,1.924,h,1.436);
  mesh(far,j%2?island:cedar,billow,x+.351,.143,z+2.39,1.35,h*.648,1.291)
 }
 box(far,0,-.126,-32.742,89,.442,.77,flat('#83adb1'));
 // The two shorelines carry overlapping slopes, a band of houses and
 // smaller green foothills. Colour is baked into the distant vertex stream.
 const crags=gradGeo(15,'#99c5c1','#779fb2',.08),ridge=C.seeded(9876);
 const fir=gradGeo(7,'#95bc62','#52877f',.164);
 for(const side of [-1,1]){
  const banks=group('Side_headlands',town);
  const hamlet=C.seeded(611+side*521);
  const sprites=new T.MeshBasicMaterial({vertexColors:true});
  for(let j=-4;j<=5;j++){
   const span=3.86+ridge()*3.116;
   mesh(banks,crags,sprites,side*(38.7+ridge()*4.46),-.33,j*5.77-6.1,7,span+.846*cos(j*1.273)+1.98*sin(.86*j+.82),7.6);
   mesh(banks,hill,sprites,side*(42.1+ridge()*6.18),-.506,j*6.17-5,9.5,5.39+ridge()*5.76,8.34)
  }
  for(let j=-13;j<=18;j++){
   const z=j*1.503-6.99,xx=30.45+ridge()*1.94,h=.992+ridge()*1.116;
   if(j%4===0||j===-5||j===6||j===14){
    const a=side*(xx+.55*hamlet()),eave=1.85+hamlet()*1.411,span=1.64+hamlet()*.782;
    const roof=hamlet()<.61?'#bc8062':'#669599',body=j%3?'#f2dfbc':'#f3c399';
    const cottage=group('Seaside_house',banks,a,0,z,hamlet()*.285-.132);
    box(cottage,0,eave/2,0,1.544,eave,span,flat(body));
    box(cottage,0,eave-.071,0,1.72,.121,span+.124,flat('#986d5c'));
    for(const dir of [-1,1]){
     box(cottage,dir*.432,eave+.225,0,1.105,.128,span+.186,flat(dir<0?'#cd9274':roof)).rotation.z=-dir*.525;
     const face=new T.BufferGeometry();
     face.setAttribute('position',new T.Float32BufferAttribute([-.857*dir,eave-.049,0,.857*dir,eave-.049,0,0,eave+.496,0],3));
     face.computeVertexNormals();mesh(cottage,face,flat(body),0,0,dir*span*.497)
    }
    box(cottage,.241,eave+.474,.214*span,.311,.88,.292,flat('#d59c79'));
    box(cottage,.241,eave+.871,.214*span,.358,.126,.346,flat('#956858'));
    for(let k=-1;k<=1;k++){
     box(cottage,-side*.785,eave-.529,k*span*.309,.044,.43,.365,flat('#6c9ba2'));
     box(cottage,-side*.817,eave-.807,k*span*.309,.17,.098,.451,flat('#cfb488'))
    }
   }
   if(j%5!==0){
    const p=side*(27.71+.83*hamlet()),k=j%3===0,rad=k?.34+.23*hamlet():.71+.245*hamlet(),y=k?1.84+hamlet():1.415+.5*hamlet();
    cyl(banks,p,y*.58,z-.31,.073,.134,y*.96,flat('#688879'),6);
    mesh(banks,fir,sprites,p,y,z-.31,rad,k?1.22:rad*.942,rad);
    for(const s of [-1,1])mesh(banks,s>0?cedar:fir,sprites,p-side*rad*.252,y-.203,z-.31+rad*s*.657,rad*.72,k?.782:rad*.66,rad*.663)
   }
   mesh(banks,cedar,sprites,side*(xx+1.61),.43,z,3.355,h*.971,2.743);
   mesh(banks,j%3?island:cedar,sprites,side*(xx-1.376),.012,z+.624,2.131,h*.728,2.076);
   mesh(banks,j%2?cedar:island,sprites,side*26.755,.12,z+.387,1.305,.438+ridge()*.604,1.567)
  }
  box(banks,side*26.73,-.296,-3.26,1.353,.333,49.884,flat('#84afb1'));
  banks.traverse(o=>{o.castShadow=o.receiveShadow=false;o.renderOrder=5});
  batchStatic(T,banks,'z')
 }
 // Suspension bridge, double faces, piers and hangers at world scale.
 const bridge=group('Suspension_bridge',far,0,0,-27.41);
 const seaBlue=flat('#6795b3'),sideBlue=flat('#94b7ce'),white=flat('#dfe8e4');
 box(bridge,0,1.928,0,83,.435,1.195,seaBlue);
 for(const y of [1.829,2.158,2.36])box(bridge,0,y,.613,83,.071,.044,y<2?sideBlue:white);
 for(let j=-41;j<41;j+=.703)box(bridge,j,2.25,.6,.039,.234,.057,sideBlue);
 for(const x of [-33,-23,-13,-1.071,10.92,23,34]){
  box(bridge,x,.505,0,.458,2.546,.897,seaBlue);
  box(bridge,x-.165,.583,.468,.125,2.508,.042,sideBlue);
  box(bridge,x,1.541,0,1.009,.422,1.099,sideBlue);
  box(bridge,x,.199,0,.793,.383,1.201,seaBlue)
 }
 for(const x of [-13.062,-1.071,10.92]){
  for(const s of [-1,1]){
   const post=box(bridge,x,4.584,s*.569,.241,5.089,.264,sideBlue);
   post.rotation.x=-s*.032;
   box(bridge,x-.092,4.589,s*.569+.146,.049,5.096,.018,white).rotation.x=-s*.032;
   box(bridge,x,7.132,s*.501,.256,.121,.275,seaBlue)
  }
  box(bridge,x,6.76,0,.239,.245,1.087,sideBlue);
  const H=u=>2.458+4.25*(1-abs(u)/5.994)**2;
  for(let i=-12;i<12;i++){
   const a=.49962*i,b=(i+1)*.49962;
   link(bridge,[x+a,H(a),.551],[x+b,H(b),.551],.045,seaBlue);
   link(bridge,[x+a,2.181,.553],[x+a,H(a),.553],.019,sideBlue)
  }
 }
 // Tide: view-distance colour, wind-sheared glints, pilings and broken reflected piers.
 const time={value:0},noise=C.speckle(128,159,218,6);
 noise.colorSpace=T.NoColorSpace;
 const waterMaterial=new T.ShaderMaterial({
  uniforms:{phase:time,dusk:C.dusk,midnight:C.night,morning:C.dawn,waves:{value:noise}},
  vertexShader:`varying vec3 shoreP;
   void main(){
    shoreP=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(shoreP,1.);
   }`,
  fragmentShader:`varying vec3 shoreP;
  uniform float phase,dusk,midnight,morning;
  uniform sampler2D waves;
  void main(){
    vec2 p=shoreP.xz;
    float t=phase;
    float d=length(cameraPosition-shoreP);
    // Broad crests and their short capillary ripples stay in world space.
    // At glancing angles the cross-sea dominates: never stretch a white line
    // along the camera direction as the walker turns east or west.
    vec2 eye=(cameraPosition.xz-p)/max(d,.01);
    float broadside=smoothstep(.32,.876,abs(eye.x));
    vec2 drift=vec2(t*.0014,t*.0043);
    float swell=texture2D(waves,p*vec2(.017,.023)+drift).x;
    float forward=texture2D(waves,p*vec2(.009,.073)+vec2(.004*t,.033*swell)).x;
    float crosswind=texture2D(waves,p.yx*vec2(.009,.076)-vec2(t*.003,.037*swell)).x;
    float chop=mix(forward,crosswind,broadside);
    float lane=sin(4.*p.y+sin(.53*p.x+t)+t*1.57+.67*sin(.74*p.x-t*1.04));
    float crossLane=sin(4.6*p.x+1.9*cos(p.y*1.07+t)-1.57*t);
    float wave=mix(lane,crossLane,broadside)*.65+.165*(crossLane+lane);
    float fine=sin(17.16*p.y+2.17*cos(p.x*3.72+t*1.57)+1.58*t+swell*2.19);
    float jitter=wave*.072+swell*.19+chop*.167;
    float rough=texture2D(waves,p*vec2(.045,.07)-drift).x;
    float glimmer=smoothstep(.801,.943,chop*.721+swell*.184+rough*.095+.049*wave);
    glimmer*=smoothstep(.371,.644,rough);
    float lace=smoothstep(.862,.991,.5+.473*wave+.118*fine)*smoothstep(.571,.899,chop)*smoothstep(.305,.703,rough);
    vec3 deep=vec3(.032,.328,.626),jade=vec3(.049,.602,.675);
    vec3 col=mix(deep,jade,smoothstep(.299,.861,chop*.52+swell*.384+wave*.091));
    col+=vec3(.052,.142,.175)*smoothstep(8.,36.,d);
    float ridge=abs(fract((p.x+1.07+jitter*2.)/11.997+.5)-.5);
    col*=1.-.33*(1.-smoothstep(.0,.062,ridge))*smoothstep(17.,27.,-p.y);
    // Broken shadows from the shore, jetty and boat rather than a second render.
    vec2 jetty=abs(p-vec2(.14,-11.054))-vec2(2.,3.36);
    float shade=1.-smoothstep(.0,.89,max(jetty.x,jetty.y)+jitter*.46);
    float hull=length((p-vec2(15.*sin(t*.097-.38),-20.45)+vec2(.0,jitter-.51))*vec2(.41,1.07));
    float nearPier=1.-smoothstep(.0,.636,length(max(abs(p-vec2(0.,2.))-vec2(16.,10.),0.)));
    float island=smoothstep(23.61,26.4,abs(p.x)+wave*.35);
    float reflected=max(island,smoothstep(28.05,32.25,-p.y+jitter));
    col=mix(col,vec3(.093,.371,.311),.614*reflected);
    col*=1.-.389*max(max(shade,nearPier),1.-smoothstep(.42,1.24,hull));
    col+=vec3(.99,.98,.841)*(glimmer*1.02+lace*.824+.056*smoothstep(.78,.954,fine)*smoothstep(.51,.78,chop))*(1.-.51*shade);
    col=mix(col,vec3(.4,.725,.869),smoothstep(29.,57.,d));
    float west=1.-smoothstep(.064,.97,abs(eye.x-.469+.135*wave));
    vec3 orange=mix(vec3(.078,.162,.287),vec3(1.,.433,.196),
                     clamp((.357*west+.071)+west*glimmer*.78+.09*wave,0.,1.));
    col=mix(col,orange+.272*col,dusk);
    col=mix(col,vec3(.66,.49,.27),morning*.26*(.8+.3*wave));
    float silver=1.-smoothstep(.035,.26,abs(eye.x-.16+.11*wave));
    vec3 city=vec3(.014,.043,.125)+vec3(.013,.045,.055)*wave+vec3(.41,.47,.64)*(glimmer*.61+lace*.42);
    city+=vec3(.83,.74,.455)*silver*(.043+.41*glimmer+.25*max(.0,wave));
    city+=vec3(.71,.324,.105)*smoothstep(.86,.99,sin(p.x*2.41+wave*.92))*(.06+glimmer*.65+.16*max(0.,wave));
    col=mix(col,city,midnight);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`});
 const water=mesh(root,new T.PlaneGeometry(116,120),waterMaterial,0,-.423,-11);
 water.renderOrder=7;water.name='Bay_water';water.rotation.x=-PI/2;water.castShadow=water.receiveShadow=false;
 far.traverse(o=>{o.castShadow=o.receiveShadow=false;o.renderOrder=5});
 sky.traverse(o=>{o.castShadow=o.receiveShadow=false;if(o!==dome)o.renderOrder=10});

 // The tiles share a repeat; the much slower-changing dapple and contact pass does not.
 // Fill the visible pavers before the 32 m foundation, not the reverse.
 // Preserve the side wall seen from the pier, without shading the street twice.
 box(town,0,-.29,2,32,.55,20,'#d4a178').renderOrder=4;
 const paving=tex(1024,1024,(p,w,h)=>{
  p.fillStyle='#d7a47d';p.fillRect(0,0,w,h);
  for(let j=0;j<8;j++)for(let i=-1;i<5;i++){
   const x=256*i+128*(j%2),y=j*128;
   p.fillStyle=['#f2ca9d','#efcfab','#f4cfab','#f3d2ae','#edc699'][Math.floor(r()*5)];
   p.beginPath();p.roundRect(x+.74,y+.8,254.64,126.54,3.6);p.fill();
   p.fillStyle='#fff0d3a6';p.fillRect(x+3,y+1.52,250,1.28);
   p.fillStyle='#fff0d367';p.fillRect(x+1.1,y+4,1.2,119);
   p.fillStyle='#b069412d';p.fillRect(x+3,y+126,250,1.6)
  }
  for(let k=0;k<3200;k++){
   p.fillStyle=r()>.5?'#aa6a350b':'#fffaea20';
   p.beginPath();p.ellipse(r()*w,r()*h,r()*8+.6,r()*5+.6,r(),0,PI*2);p.fill()
  }
  const a=p.getImageData(0,0,w,h),b=a.data;
  for(let i=0;i<b.length;i+=4){
   const n=(r()+r()-1)*13;
   b[i]+=n;b[i+1]+=n;b[i+2]+=n
  }
  p.putImageData(a,0,0)
 });
 C.repeat(paving).repeat.set(4.5,2.8125);
 const ground=surface(town,0,0,2,32,20,paving);ground.renderOrder=3;
 ground.geometry=ground.geometry.clone();ground.geometry.setAttribute('uv1',ground.geometry.attributes.uv.clone());
 const shade=tex(1536,960,(p,w,h)=>{
  p.fillStyle='white';p.fillRect(0,0,w,h);
  p.setTransform(48,0,0,48,16*48,8*48);
  function shadow(x,z,a,b,opacity){
   p.save();p.translate(x,z);p.scale(a,b);
   const g=p.createRadialGradient(0,0,.025,0,0,1);
   g.addColorStop(0,'rgba(0,0,0,'+opacity+')');
   g.addColorStop(.46,'rgba(0,0,0,'+opacity*.61+')');g.addColorStop(1,'rgba(0,0,0,0)');
   p.fillStyle=g;p.fillRect(-1,-1,2,2);p.restore()
  }
  function dapple(x,z,a,s){
   shadow(x,z,a*1.34,a,.165*s);
   for(let j=0;j<28;j++){
    const ang=j*2.399,b=a*(.105+r()*.82),X=x+cos(ang)*b,Z=z+sin(ang)*b*.84;
    const w=a*(.163+r()*.186);
    shadow(X,Z,w,w*.76,.156*s);
    for(let k=0;k<8;k++){
     const t=k*.785,b=w*(.44+r()*.54);
     shadow(X+b*cos(t),Z+b*sin(t),w*(.3+r()*.37),w*(.18+r()*.15),.163*s)
    }
   }
  }
  for(const s of [-1,1]){
   shadow(s*6.84,.44,5.62,1.042,.38);shadow(s*6.84,.53,3.69,.421,.36);
   shadow(s*3.56,-2.11,.657,5.01,.31);
   shadow(s*6.84,-5.21,5.539,.725,.36);
   shadow(s*4.44,5.15,2.39,1.172,.31);
   for(const x of [-.94,.94])for(const z of [4.94,5.38])shadow(s*4.44+x,z,.41,.29,.39);
   shadow(s*2.77,4.01,.509,.463,.73);
   shadow(s*7.85,6.82,5.865,2.328,.37);
   for(const x of [5.88,10])dapple(s*x+1.38,5.18,2.23,.88);
   for(const z of [-4.3,.515,5.43])dapple(s*13+.72,z,2.72,.83);
   for(const x of [1.45,4.57,7.69,10.81,12.42,13.93])dapple(s*x+.743,7.745,2.219,1.24);
   dapple(s*2.39+.63,-5.62,1.455,1.08);
   dapple(s*2.785+.19,5.445,1.666,1.18);
   dapple(s*1.849+.27,8.157,1.02,1.57);
   dapple(s*1.39+.28,9.41,1.381,1.18);dapple(s*3.514+.349,8.773,1.629,1.05)
  }
 });
 shade.colorSpace=T.NoColorSpace;shade.channel=1;shade.anisotropy=2;
 ground.material.aoMap=shade;ground.material.aoMapIntensity=.82;
 ground.material.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\n reflectedLight.directDiffuse*=mix(vec3(.626,.645,.793),vec3(1.),smoothstep(.42,1.,ambientOcclusion));')
 };
 const teak=C.wood('#d58e58',false),honey=C.wood('#e09a62',false),tobacco=C.wood('#9d5636',false);
 const rope=C.paint('#e9c28e',.9,0,C.flax,'o'),iron=C.paint('#235153',.425,.24,null,'o'),bronze=C.bronze('#e9ac57',false);
 const pier=group('Mooring',root),quay=group('Harbour_rail',root);
 for(const s of [-1,1]){
  for(let j=-7;j<12;j++){
   const k=box(town,s*2.35,.001,j,.185,.006,.99,j%3?'#c06b45':'#ad6342');k.castShadow=false
  }
  for(let i=0;i<7;i++){
   const x=s*(2.1+i*2.18);
   cyl(quay,x,.406,-7.83,.074,.093,.881,iron,10);
   cyl(quay,x,.091,-7.83,.13,.14,.184,iron,10);
   cyl(quay,x,.781,-7.83,.107,.107,.082,iron,10);
   cyl(quay,x,.883,-7.83,.098,.124,.115,bronze,12);
   if(i<6)for(let h of [.33,.76])box(quay,x+s*1.09,h,-7.83,2.19,.061,.061,iron)
  }
  C.block(pier,s*1.66,-.191,-11.09,.23,.258,6.53,.031,tobacco,'z')
 }
 box(pier,0,-.188,-11.09,4.069,.235,6.495,tobacco);
 for(let i=0;i<18;i++){
  const z=-8.18-i*.362;
  C.block(pier,0,-.039,z,4.087,.097,.355,.009,i%5===1?tobacco:i%3===1?honey:teak);
  for(const s of [-1,1])for(const a of [-1,1])cyl(pier,s*1.666,.009,z+a*.092,.019,.019,.005,iron,7).castShadow=false
 }
 for(const s of [-1,1])for(let i=0;i<4;i++){
  const z=-8-i*2.02,x=s*1.98;
  C.block(pier,x,.129,z,.219,1.454,.219,.022,tobacco,'y');
  C.block(pier,x,.845,z,.261,.097,.265,.021,honey);
  C.block(pier,x,.786,z,.241,.059,.244,.012,bronze);
  for(let k=0;k<3;k++)C.ring(pier,x,.611+k*.037,z,.147,.022,rope,12);
  C.block(pier,x,.097,z,.241,.141,.241,.013,iron);
  if(i<3)for(const h of [.326,.684])C.tube(pier,[[x,h,z],[x-s*.055,h-.132,z-1.01],[x,h,z-2.02]],.032,rope,10,6)
 }
 for(const s of [-1,1])for(const z of [-9.11,-13.15]){
  const x=s*1.882;
  C.block(pier,x,.035,z,.152,.049,.355,.014,iron);
  for(const a of [-1,1])cyl(pier,x,.089,z+a*.076,.032,.037,.094,bronze,10);
  C.block(pier,x,.152,z,.088,.071,.395,.026,iron,'z')
 }
 batchStatic(T,quay);batchStatic(T,pier);
 return {update(t,hidden){time.value=t;water.visible=pier.visible=quay.visible=!hidden},
  dispose(){noise.dispose()}}
};
