// One full-screen pass for the title click and final punctuation. No blur pass.
// Away from the compact support of either crest, refraction is identically zero.
window.createTide=function(api,cfg){
 const {scene,camera,renderer:r}=api,T=THREE;
 const stage=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const origin=new T.Vector2(),dims=new T.Vector2(),center=new T.Vector2(.5,.5),prev=new T.Color();
 const un={
  plate:{value:null},crop:{value:new T.Vector2(1,1)},anchor:{value:new T.Vector2(.5,.5)},aspect:{value:1},clock:{value:0},center:{value:center},
  crest:{value:-2},mode:{value:0},usePlate:{value:1},coverage:{value:1}
 };
 const m=new T.ShaderMaterial({
  uniforms:un,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 st;
   uniform vec2 center,crop,anchor;
   uniform float aspect,clock,crest,mode,coverage,usePlate;
   uniform sampler2D plate;
   // The default framebuffer and a decoded canvas both contain display RGB.
   // Interpolate the small offsets there, then light in the same linear space.
   vec3 samplePlate(vec2 p){
    vec3 c=texture2D(plate,p).rgb;
    return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));
   }
   float wave(float distance,float width){
    return 1.-smoothstep(0.,width,abs(distance));
   }
   float seed(vec2 p){
    vec3 k=fract(p.xyx*vec3(.1031,.103,.0973));
    k+=dot(k,k.yzx+33.33);return fract((k.x+k.y)*k.z);
   }
   void main(){
    vec2 uv=st,p=vec2(aspect*(st.x-.5),st.y-.5);
    vec2 delta=(st-center)*vec2(aspect,mode<.5?1.:1.93);
    float d=length(delta),local=crest;
    float width=mode<.5?.048:.026;
    float radius=local*(mode<.5?2.25:.667);
    float fade=smoothstep(0.,.061,local)*(1.-smoothstep(mode<.5?.406:1.44,mode<.5?.756:2.36,local));
    float peak=(wave(d-radius,width)+.673*wave(d-radius+.104,width*.74))*fade;
    float trough=(wave(d-radius-.029,width*.71)+.46*wave(d-radius+.086,width*.87))*fade;
    vec2 offset=delta/max(.001,d)*vec2(1./aspect,1.)*(peak-trough)*.0213;
    vec3 outRGB=vec3(0.);
    if(mode<.5){
     // file:// cannot be copied into a texture. Draw only the luminous
     // crests on transparent glass, leaving the original video underneath.
     if(usePlate<.5){
      float alpha=.72*peak+.25*trough;
      gl_FragColor=vec4(vec3(1.,.98,.76)*alpha,alpha);
      return;
     }
     outRGB=samplePlate((uv+offset-anchor)*crop+anchor);
    }else if(mode<1.5){
     // Dual colour pools in the actual home: cool window, small amber desk lamp.
     vec3 raw=samplePlate(uv);
     float move=smoothstep(.52,8.6,clock);
     float lamp=1.-smoothstep(.035,.76,length((p-vec2(.223+.371*move,-.264+.115*move))*vec2(.93,1.15)));
     float light=1.-smoothstep(.039,.543,length((p-vec2(-.54+.19*move,-.287+.175*move))*vec2(.87,1.)));
     vec3 cool=vec3(.063,.15,.304)*raw+vec3(.005,.014,.034);
     vec3 warm=vec3(1.1,.679,.285)*raw+vec3(.041,.009,0.);
     outRGB=mix(cool,warm,lamp*.984);
     float emit=smoothstep(.57,.935,raw.g)*smoothstep(.017,.141,p.y)*(1.-move);
     outRGB+=raw*emit*vec3(.98,.822,.469);
     outRGB+=vec3(.188,.074,.013)*max(0.,1.-length((p-vec2(.527,.053))*vec2(3.6,5.2)))*(1.-move);
     outRGB+=smoothstep(5.52,5.81,clock)*light*vec3(.036,.159,.162)*(.65+raw);
     outRGB*=.73+.27*(1.-smoothstep(.45,1.,length(p)));
     outRGB+=vec3(.04,.06,.104)*(1.-smoothstep(.0,.145,length(p-vec2(-.384,.22))));
    }
    if(mode>1.5||(mode>.5&&clock>16.04)){
     float day=smoothstep(18.,32.7,clock),floorY=.418-.065*smoothstep(30.,35.,clock);
     float height=uv.y-floorY;
     float rise=smoothstep(37.81,40.074,clock);
     float tide=floorY-.44*rise+.013*sin(19.*p.x+clock)*sin(rise*3.141593);
     float view=smoothstep(tide-.016,tide+.019,uv.y);
     // Behind the last wave: one display-RGB sample, without an EOTF
     // round trip, reverse sample or procedural water behind solid land.
     if(mode>1.5&&usePlate>.5&&clock>=35.73&&view>=1.&&peak+trough<=0.){
      gl_FragColor=vec4(texture2D(plate,uv).rgb,1.)*coverage;
      return;
     }
     float tint=1.-smoothstep(0.,.52,abs(height));
     vec3 zenith=mix(vec3(.006,.038,.102),vec3(.089,.448,.849),day);
     vec3 line=mix(vec3(.065,.34,.38),vec3(1.,.69,.355),day);
     vec3 air=mix(zenith,line,pow(tint,2.));
     vec3 sea=mix(mix(vec3(.003,.06,.094),vec3(.016,.284,.363),day),line,.48*pow(tint,6.));
     float glint=sin(384.*height+2.71*sin(uv.x*25.+clock+217.*height)+clock*2.);
     float fleck=seed(floor(vec2(uv.x*72.-clock*1.95,uv.y*261.)));
     sea+=vec3(.259,.321,.296)*pow(max(0.,glint),6.)*fleck*(.35+.55*day);
     float sun=length((p-vec2(.186,.029))*vec2(1.,1.));
     air+=vec3(.56,.33,.135)*day*pow(1.-smoothstep(.01,.59,sun),4.);
     outRGB=mix(outRGB,mix(sea,air,smoothstep(-.001,.002,height)),mode>1.5?1.:smoothstep(16.04,16.77,clock));
     if(usePlate>.5&&mode>1.5){
      vec2 mirror=vec2(uv.x,2.*floorY-uv.y);
      vec3 above=view>0.?samplePlate(uv+offset):vec3(0.);
      vec3 below=view<1.?samplePlate(mirror+offset)*vec3(.41,.67,.75)+sea*.49:vec3(0.);
      float land=smoothstep(28.44,35.73,clock);
      vec3 bay=mix(below,above,view);
      outRGB=mix(outRGB,bay,land);
     }
    }
    outRGB+=peak*vec3(.317,.398,.219)+trough*vec3(.028,.126,.141);
    gl_FragColor=vec4(outRGB,coverage);
    #include <colorspace_fragment>
    gl_FragColor.rgb*=coverage;
   }`
 });
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),m);quad.frustumCulled=false;stage.add(quad);
 let rt=null,desk=null,letters=null,cover=null;
 function build(){
  if(desk)return;
  desk=api.lateDesk(cfg);letters=createLetterRiver(T,cfg,desk)
 }
 // Keep all 3D draws on the same antialiased framebuffer. Rendering the
 // whole district to a texture would compile another output-space variant
 // of every street and home material on the frame of the first ripple.
 function capture(){
  r.getDrawingBufferSize(dims);
  if(!rt||rt.image.width!==dims.x||rt.image.height!==dims.y){
   rt?.dispose();rt=new T.FramebufferTexture(dims.x,dims.y);
   rt.minFilter=rt.magFilter=T.LinearFilter
  }
  r.copyFramebufferToTexture(origin,rt);un.plate.value=rt
 }
 function prepare(){
  build();r.compile(stage,lens);desk.prepare(r);letters.prepare(r)
 }
 function warm(){
  if(!desk)prepare();
  // Three resolves uniform locations on first draw, not on compile().
  // Warm each distinct procedural pass without replacing a single visible pixel.
  const box=r.getScissor(new T.Vector4()),was=r.getScissorTest();
  try{
   r.setScissorTest(true);r.setScissor(0,0,0,0);desk.warm(r);letters.warm(r,innerWidth,innerHeight)
  }finally{r.setScissor(box);r.setScissorTest(was)}
 }
 function compose(mode,t,age,x,y,hasBackground=true,coverage=1){
  r.setRenderTarget(null);un.aspect.value=innerWidth/innerHeight;
  un.mode.value=mode;un.clock.value=t;un.crest.value=age;center.set(x,y);
  un.coverage.value=coverage;un.usePlate.value=Number(hasBackground);
  r.render(stage,lens)
 }
 function clear(){
  const alpha=r.getClearAlpha();r.getClearColor(prev);
  r.setClearColor(0,0);r.clear(true,true,true);r.setClearColor(prev,alpha)
 }
 function click(u,v,age,reels){
  // Same-origin and dropped clips can be refracted directly. A local file: video
  // is opaque to WebGL. Never substitute a different view during the click.
  const video=reels.titlePlate;
  if(video){
   if(!cover){
    // A raw Texture(video) reports zero CSS-pixel width on some WebGL paths.
    // Copy decoded pixels only during the 748 ms transition. No orphan rVFC.
    const c=document.createElement('canvas');
    c.width=Math.min(1920,video.videoWidth);
    c.height=Math.max(1,Math.round(c.width*video.videoHeight/video.videoWidth));
    const [x,y]=getComputedStyle(video).objectPosition.split(' ').map(parseFloat);
    un.anchor.value.set(x*.01,1-y*.01);
    cover=new T.CanvasTexture(c);
    cover.minFilter=T.LinearFilter;cover.generateMipmaps=false
   }
   const frame=video.getVideoPlaybackQuality?.().totalVideoFrames||video.currentTime;
   if(cover.userData.frame!==frame){
    const c=cover.image;
    c.getContext('2d',{alpha:false}).drawImage(video,0,0,c.width,c.height);
    cover.userData.frame=frame;cover.needsUpdate=true
   }
   un.plate.value=cover;
   const scale=innerWidth*video.videoHeight/(innerHeight*video.videoWidth);
   un.crop.value.set(Math.min(1,scale),Math.min(1,1/scale));
   compose(0,0,age,u,v);
   return
  }
  if(reels.covered){compose(0,0,age,u,v,false);return}
  un.crop.value.set(1,1);r.render(scene,camera);capture();
  compose(0,0,age,u,v)
 }
 function draw(time,reels){
  build();
  if(cover){cover.dispose();cover=null;un.plate.value=null}
  const W=innerWidth,h=innerHeight,t=time,id=reels.visible,film=!!id;
  const night=t<17.96,final=t>=34.78,source=reels.frameSize;
  if(night)desk.pose(t,W,h);
  if(film&&!final)clear();
  else if(t>=40.16)r.render(scene,camera);
  else{
   const live=t>28.44;
   if(night||live){
    if(night)desk.renderNight(r);else r.render(scene,camera);
    capture()
   }
   const opacity=film?T.MathUtils.smoothstep(t,34.78,35.994):1;
   compose(night?1:2,t,t-cfg.events.impact,.5,.353,live||night,opacity)
  }
  if(t>40.38)return;
  const old=r.autoClear;r.autoClear=false;
  try{
   r.clearDepth();
   if(night)desk.renderPhone(r,t,film,reels.gold,source,W,h);
   if(t>=14){r.clearDepth();letters.draw(r,t,W,h,reels.gold,source,film)}
  }finally{r.autoClear=old}
 }
 function release(){
  un.plate.value=null;cover?.dispose();rt?.dispose();desk?.release();letters?.release();
  desk=letters=rt=null;m.dispose();quad.geometry.dispose()
 }
 return {click,draw,clear,build,prepare,warm,release,get letters(){return letters?.letters||0}}
};
