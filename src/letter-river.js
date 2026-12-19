// One curve, one Chinese type atlas and one stable time domain across V04a, V04b and V05.
window.createLetterRiver=function(T,cfg,desk){
 const {PI,sin,cos,pow,max,min,abs}=Math,ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
 const mix=T.MathUtils.lerp,river=new T.Scene(),cam=new T.PerspectiveCamera(43,1,4,18000);
 const H=941,focus=H/(2*Math.tan(43*PI/360));cam.position.z=focus;
 const serif='KaiTi, "STKaiti", "Songti SC", "SimSun", serif';
 const approved=cfg.approved.filter(s=>typeof s==='string'&&s.trim());
 const words=(approved.length?approved:[cfg.question]).flatMap(s=>s.match(/.{1,10}?[，。！？；、]|.{1,10}/gu)||[]);
 const alphabet=Array.from(new Set(Array.from(cfg.gold+words.join(''))));
 const atlasSize=168,cols=8,rows=Math.ceil(alphabet.length/cols);
 let seed=26147;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function picture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m
 }
 const atlas=picture(atlasSize*cols,atlasSize*rows,(p,w,h)=>{
  p.textAlign='center';p.textBaseline='middle';p.lineJoin='round';p.font='bold 126px '+serif;
  for(const [i,ch] of alphabet.entries()){
   p.save();p.translate((i%cols+.5)*atlasSize,(Math.floor(i/cols)+.5)*atlasSize);
   p.shadowBlur=11;p.shadowColor='#ffbd358c';p.shadowOffsetY=4;
   p.lineWidth=5;p.strokeStyle='#864111';p.strokeText(ch,1,7);p.shadowBlur=0;
   p.strokeStyle='#ffcb6f';p.lineWidth=2.5;p.strokeText(ch,0,2);
   const g=p.createLinearGradient(0,-62,12,64);
   for(const [t,c] of [[0,'#ffe283'],[.24,'#fffce4'],[.506,'#f5aa2e'],[.75,'#ffed92'],[1,'#e68220']])g.addColorStop(t,c);
   p.fillStyle=g;p.fillText(ch,0,2);p.restore()
  }
 });
 // A batch of camera-relative quads. Vary their actual z, retaining a readable
 // middle lane and two distinct side lanes which sweep across the lens.
 const letters=new T.BufferGeometry(),limit=400;
 const xy=new T.BufferAttribute(new Float32Array(limit*12),3).setUsage(T.DynamicDrawUsage);
 const uv=new T.BufferAttribute(new Float32Array(limit*8),2).setUsage(T.DynamicDrawUsage);
 const alpha=new T.BufferAttribute(new Float32Array(limit*4),1).setUsage(T.DynamicDrawUsage);
 const index=[];
 for(let j=0;j<limit*4;j+=4)index.push(j,j+1,j+2,j,j+2,j+3);
 letters.setAttribute('position',xy);letters.setAttribute('uv',uv);letters.setAttribute('coverage',alpha);letters.setIndex(index);
 const textMat=new T.ShaderMaterial({
  uniforms:{atlas:{value:atlas}},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`attribute float coverage;varying vec2 st;varying float a;
   void main(){st=uv;a=coverage;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D atlas;varying vec2 st;varying float a;
   void main(){
    vec4 g=texture2D(atlas,st);
    if(g.a<.012)discard;
    gl_FragColor=vec4(g.rgb,g.a*a);
    #include <colorspace_fragment>
   }`
 });
 textMat.forceSinglePass=true;
 const textBatch=new T.Mesh(letters,textMat);textBatch.name='Continuous_text';textBatch.frustumCulled=false;
 textBatch.renderOrder=4;river.add(textBatch);
 let count=0;
 function glyph(ch,x,y,z,size,angle,opacity,bank=0){
  if(count>=limit||opacity<.005)return;
  const cell=alphabet.indexOf(ch);
  if(cell<0)return;
  const left=(cell%cols)/cols,base=1-(Math.floor(cell/cols)+1)/rows;
  const q=count++*4,s=sin(angle),c=cos(angle);
  for(let j=0;j<4;j++){
   const u=j===1||j===2?1:0,v=j>1?1:0;
   const dx=(u-.5)*size*cos(bank),dy=(v-.5)*size;
   xy.setXYZ(q+j,x+dx*c-dy*s,y+dy*c+dx*s,z+(u-.5)*size*sin(bank));
   uv.setXY(q+j,left+(.014+u*.972)/cols,base+(.014+v*.972)/rows);
   alpha.setX(q+j,opacity)
  }
 }
 const rowsOfType=picture(512,704,(p,w,h)=>{
  const gradient=p.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,'#ffedba');gradient.addColorStop(.49,'#fffbea');gradient.addColorStop(1,'#edc892');
  p.fillStyle=gradient;p.fillRect(0,0,w,h);
  p.strokeStyle='#cb9a4e';p.lineWidth=2;p.strokeRect(17,17,w-34,h-34);
  p.font='bold 44px '+serif;p.fillStyle='#305a51';p.fillText('初访手记',55,97);
  p.font='21px Georgia';p.fillStyle='#875f35';p.fillText('ORBIT',394,92);
  p.fillRect(55,125,405,2);
  for(let j=0;j<15;j++){
   const y=180+29*j;let x=j%5===0?86:55;
   while(x<(j%5===4?262:417)){
    const span=8+rnd()*44;p.fillStyle='#5b654878';p.fillRect(x,y,span,4);x+=span+3+rnd()*7
   }
  }
  p.fillStyle='#ca783e';p.fillRect(53,625,146,14)
 });
 const paper=new T.PlaneGeometry(316,419,6,8),v=paper.attributes.position;
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),y=v.getY(i);
  v.setZ(i,.00091*x*x+31*sin(.015*y+.003*x)+.00041*y*y)
 }
 paper.computeVertexNormals();
 const stock=new T.MeshLambertMaterial({map:rowsOfType,side:T.DoubleSide});
 const leaves=new T.InstancedMesh(paper,stock,42),dummy=new T.Object3D();
 leaves.name='Paper_current';leaves.frustumCulled=false;leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);river.add(leaves);
 river.add(new T.HemisphereLight(0xfffff7,0x849ccb,1.48));
 const sun=new T.DirectionalLight(0xffe4bc,2.17);sun.position.set(-3,4,3);river.add(sun);
 const dustG=new T.BufferGeometry(),stars=[];
 for(let j=0;j<466;j++)stars.push((rnd()-.5)*8900,(rnd()-.5)*4760,(rnd()-.5)*5300-1470);
 dustG.setAttribute('position',new T.Float32BufferAttribute(stars,3));
 const specks=new T.Points(dustG,new T.PointsMaterial({color:'#fff0b5',transparent:true,depthWrite:false,size:6}));
 river.add(specks);
 function stream(t,film){
  specks.visible=t>14&&t<38;
  specks.material.opacity=ease(14,18,t)*(1-ease(34.81,38,t))*(film?.232:.718);
  specks.rotation.z=.039*t;specks.position.z=237*(t-19);
  leaves.visible=!film&&t>=16.3&&t<35.75;
  if(!leaves.visible)return;
  const age=t-16.3,amp=ease(16.3,20.4,t)*(1-ease(30.16,35.75,t));
  // Every sheet has its own bend and tilt, sharing the same document stock.
  for(let j=0;j<42;j++){
   const a=j*.62+1.79*t;
   const depth=1-((j*379.63+age*752)%9050)/9050;
   const fade=ease(0,.112,depth)*(1-ease(.956,1,depth));
   const side=j%2?1:-1,center=sin(depth*6.1+t*.421)*627;
   const open=ease(22.62,24.3,t)*(1-ease(28.95,30.4,t));
   const x=(1-.78*open)*center+(493+166*cos(j*1.54)+407*depth+211*open)*side;
   const y=105+cos(depth*4.9-t*.193)*499+sin(j*.7+t*.62)*171-1591*depth**3;
   dummy.position.set(x,mix(y,y*.285-536+78*sin(j*1.3+t),open),1044-9140*depth);
   const pageBend=.149*sin(1.42*t+j*.6);
   dummy.rotation.set(-.71+pageBend-.29*sin(a*.546),.43*sin(a*.21),-.66*side+.272*cos(a*.24));
   dummy.scale.setScalar((.86+j%5*.199)*amp*fade);
   dummy.updateMatrix();leaves.setMatrixAt(j,dummy.matrix)
  }
  leaves.instanceMatrix.needsUpdate=true
 }
 const point=new T.Mesh(new T.TorusGeometry(1,.208,12,48),
   new T.MeshStandardMaterial({color:'#f6b63a',emissive:'#753900',roughness:.29,metalness:.22,transparent:true}));
 const sesame=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshBasicMaterial({color:'#ffedb8'}));
 const shadow=new T.Mesh(new T.TorusGeometry(1,.183,8,32),new T.MeshBasicMaterial({color:'#ae7731',transparent:true,depthWrite:false}));
 for(const o of [point,shadow,sesame]){o.frustumCulled=false;river.add(o)}
 function period(t,w){
  const start=cfg.events.period,end=cfg.events.impact,seed=cfg.events.seed;
  const u=min(1,max(0,(t-start)/(end-start))),jump=ease(end+.08,seed,t),away=1-ease(seed-.14,seed+.02,t);
  const salt=ease(end-.114,end+.209,t),stop=1-ease(end-.02,end+.17,t);
  point.visible=t>=start-.25&&stop>.001;
  shadow.visible=point.visible;sesame.visible=t>end-.098&&away>0;
  const x=(1-u)*-.061*w,y=H*(.337-.484*u*u);
  const radius=16.3+10.2*(1-u);
  point.position.set(x,y,0);point.scale.set(radius,radius*(1-.76*salt),radius);
  point.rotation.set(.32*sin(u*PI)+salt*.84,.61*sin(u*PI),-.18+u);
  point.material.opacity=ease(start-.25,start,t)*stop;
  shadow.position.set(x,-.294*H-y,0);shadow.scale.set(radius,radius*.47,4);
  shadow.material.opacity=point.material.opacity*ease(.375,.89,u)*.59;
  const high=sin(PI*pow(jump,.773));
  sesame.position.set(jump*w*.142,H*(-.147+.348*high-.052*jump),0);
  sesame.rotation.z=PI*(jump*2.7-.55);
  const f=(.46+.54*salt)*away;sesame.scale.set(14.7*f,6.53*f,5.9*f)
 }
 function flow(t,W,height,gold,source,film){
  count=0;
  const w=H*W/height;
  if(t<14||t>36.14){textBatch.visible=false;return}
  textBatch.visible=true;
  const end=ease(33.46,36.14,t);
  const bright=film?.793:1,hold=ease(22.58,24.05,t)*(1-ease(29,30.53,t));
  // A continuous helix of tiny, real characters, not texture noise.
  for(let j=167;j>=0;j--){
   const age=t-16.08-j*.049;
   if(age<=0)continue;
   const u=age*.426+j*.116;
   const wave=min(1,age*.47),dist=-785-239*age-j*20;
   const word=Array.from(words[Math.floor(j/10)%words.length]);
   const x=(sin(u)+.36*cos(1.5*u))*min(1.312*w,81+age*181);
   const y=281*cos(u*1.26)+sin(u*.66)*(119+age*49)-age*36+120;
   glyph(word[j%word.length],wave*x,wave*y,dist,51+22*sin(j*1.743),.446*sin(u),wave*.63*(1-end)*bright*(1-.73*hold))
  }
  // A legible question stays in the middle distance while the outer sheets pass.
  for(let row=0;row<2;row++){
   const a=Array.from(words[row%words.length]);
   for(let j=0;j<a.length;j++){
    const delay=j*.091+row*.773;
    const u=ease(18.472+delay,23.572+delay,t),s=ease(28.73+delay,34.67+delay,t);
    const bend=sin((t-18)*.793-j*.22+row*.747);
    const advance=(j-(a.length-1)*.5)*min(88,w*.081);
    const x=mix(-.344*w+125*sin(t*.74)+advance*.757,advance,u)+53*cos(.561*t+row*.9)+s*313*sin(t*.41+j*.17);
    const y=149-row*129+17*bend+(1-u)*(251-191*row)+s*(168*cos(j*.394-t*.93)-523);
    glyph(a[j],x,y,-927*(1-u)-106+64*bend-2282*s,94+9*bend,(1-u)*.87+.085*bend,
     ease(.058,.397,u)*(1-s)*(1-end)*bright*(1-ease(30.32,31.41,t)),.36*(1-u))
   }
  }
  // The source and displaced positions are driven by the very same glyph records.
  if(!gold)for(const [i,ch] of desk.layout.entries()){
   const elapsed=t-ch.depart;
   if(elapsed<0||elapsed>11.52)continue;
   const src=desk.departure(ch,source,W,height);
   if(!src)continue;
   const sx=(src[0]-.5)*w,sy=(.5-src[1])*H;
   const u=ease(0,3.608,elapsed),v=ease(3.608,9.81,elapsed);
   const theta=PI*u*1.186+i*.739,side=i<2?-1:1;
   const x=mix(sx,(i-1.5)*min(216,w*.167),u)+sin(theta)*73*sin(u*PI)+v*side*384;
   const y=mix(sy,157-29*(i-1.5)**2,u)+87*sin(PI*u)-v*93+79*v*sin(.868*t+i*.626);
   const z=u*(139+872*v)+59*sin(theta)*u;
   const opacity=(1-ease(7.56,9.127,elapsed))*bright;
   glyph(ch.c,x,y,z,mix(ch.h*H,174,u),.211*u*cos(theta+1.123*v),opacity,.427*sin(u*PI*1.475))
  }
  for(const side of [-1,1]){
   const a=Array.from(words[side<0?0:words.length-1]);
   for(let i=0;i<a.length;i++){
    const age=(t-23.21-(side<0?0:2.166)-i*.301)*.137;
    if(age<=0||age>=1)continue;
    const z=-1650+2796*age;
    const dx=351+71*sin(age*8+i*.2)+(1-age)*143*cos(t*.75)*side;
    const margin=min(.443*w,562)+62*sin(5*age+.26*i)+28*i;
    const lane=side*mix(dx,max(dx,margin*(1-z/focus)),hold);
    glyph(a[i],lane,
     (1-age)*130+131*sin(age*5+side),z,117,.38*cos(age*6),ease(0,.22,age)*(1-ease(.822,.98,age))*.776*bright*(1-.26*hold),.667*sin(age*4))
   }
  }
  letters.setDrawRange(0,count*6);xy.needsUpdate=uv.needsUpdate=alpha.needsUpdate=true
 }
 // Exercise all first-use programs together. The next draw computes the
 // actual shot from its own timestamp; nothing here advances the timeline.
 function warm(r,w,h){
  cam.aspect=w/h;cam.updateProjectionMatrix();
  stream(25,false);flow(25,w,h,false,null,false);period(cfg.events.impact,H*w/h);
  r.render(river,cam);count=0
 }
 function draw(r,t,w,h,gold,source,film){
  if(t<14||t>40.37)return;
  cam.aspect=w/h;cam.updateProjectionMatrix();
  stream(t,film);flow(t,w,h,gold,source,film);period(t,H*w/h);
  r.render(river,cam)
 }
 function release(){
  const own=new Set([atlas,rowsOfType,leaves]);
  river.traverse(o=>{if(o.isMesh||o.isPoints){own.add(o.geometry);own.add(o.material)}});
  for(const a of own)a.dispose()
 }
 return {prepare:r=>r.compile(river,cam),warm,draw,release,get letters(){return count}}
};
