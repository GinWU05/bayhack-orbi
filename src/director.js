// One camera clock. A cut always starts at the current pose, never at a stale destination.
window.directStudio = async function(J,pause) {
  const {T, camera, renderer, scene, home, room, lights, outside, futurePhone, targets, hits, anchors, presets, mark} = J;
  const el=renderer.domElement,v=a=>new T.Vector3(...a),ray=new T.Raycaster(),cursor=new T.Vector2();
  // Keep the full 1080p buffer on the target desktops; bound supersampling on HiDPI.
  const ratio=()=>Math.min(1.6,devicePixelRatio||1,Math.sqrt(2138400/Math.max(1,innerWidth*innerHeight)));
  const media=matchMedia('(prefers-reduced-motion:reduce)');
  const reduced=window.entryGate?.reduced||(()=>media.matches||document.body.classList.contains('still'));
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b)), smooth=t=>t*t*(3-2*t);
  let life=false,pinsDirty=true;
  const pinRects=new Map(),pins=document.getElementById('pins');
  let crossing=null;
  const modes=new Set(['dawn','answer','calling','outlook','pet','outfit','jobs','journal']);
  const pos=v(presets.dawn[0]), aim=v(presets.dawn[1]);
  let fov=presets.dawn[2], shift=0, mode='dawn', config={}, enabled=false, drag, hovered='', ts=0;
  let yaw=0,pitch=0,zoom=1,readZoom=1,dirty=true,raf=0,initialized=false,disposed=false,lost=false;
  const active=new Map(), disposers=[];
  function listen(target,event,fn,opt) {
    target.addEventListener(event,fn,opt); disposers.push(()=>target.removeEventListener(event,fn,opt));
  }
  // Read-only overlays show the existing frame. No hidden water, actors
  // or camera work. Direct interaction and camera moves stay at full speed.
  let lastDraw=0,ambient=false;
  const overlays=['dayLine','openingRoom','logbook','wardrobe','pairVisit'].map(id=>document.getElementById(id)).filter(Boolean);
  const conversation=document.getElementById('conversation');
  const obscured=()=>document.hidden||conversation&&!conversation.hidden||overlays.some(n=>n.open)||window.cinema?.resting;
  const watch=new MutationObserver(()=>wake());
  overlays.forEach(n=>watch.observe(n,{attributes:true,attributeFilter:['open']}));
  if(conversation)watch.observe(conversation,{attributes:true,attributeFilter:['hidden']});
  const endPanel=document.getElementById('post');
  if(endPanel)watch.observe(endPanel,{attributes:true,attributeFilter:['open','data-view','data-flow']});
  disposers.push(()=>watch.disconnect());
  listen(document,'visibilitychange',()=>{if(!document.hidden)wake()});
  function wake() {
    ambient=false;
    dirty=true;
    // A quick skip or live transcript can change an overlay during async
    // compilation. Record that it needs a draw; project only after binding.
    if(initialized&&!raf&&!disposed&&!lost) raf=requestAnimationFrame(tick);
  }
  function cancel(id,finish=false) {
    const prev=active.get(id);
    if(!prev)return;
    active.delete(id);
    if(finish)prev.step(1,1);
    prev.end?.(finish);
  }
  function animate(id,ms,step,end) {
    cancel(id);
    if(reduced()||!ms) {step(1,1);end?.(true);wake();return}
    active.set(id,{ms,step,end,start:performance.now()});wake();
  }
  let clockNow=0;
  function advance(a,id){
    const t=reduced()?1:clamp((clockNow-a.start)/a.ms);
    a.step(smooth(t),t,clockNow);
    if(id==='camera')pinsDirty=true;
    if(t===1&&a===active.get(id)){active.delete(id);a.end?.(true)}
  }
  function tick(now) {
    raf=0;if(disposed||lost)return;
    if(active.size){
      clockNow=now;
      active.forEach(advance)
    }
    if(obscured()){if(active.size)wake();return}
    if(ambient&&now-lastDraw<31){raf=requestAnimationFrame(tick);return}
    lastDraw=now;
    if(dirty||active.size)render();
    if(active.size)wake();
    else if(life&&!raf&&!obscured()){
      // Idle NPC blinks and the water don't need a full-rate 3D pass.
      // Any real input / movement bypasses this cap via wake().
      ambient=dirty=true;raf=requestAnimationFrame(tick)
    }
  }
  function point(o) {
    const a=o.localAnchor?o.g.localToWorld(o.localAnchor.clone()):o.anchor.clone().add(room.position);
    return a.project(camera);
  }
  function project() {
    if(enabled&&mode==='work'&&pinsDirty){
      pinsDirty=false;
      const rects=[];pinRects.clear();crossing=null;
      for(const [k,o] of Object.entries(targets)){
        const b=document.getElementById('pin-'+k);
        if(!b)continue;
        const a=point(o),x=(a.x+1)*innerWidth*.5,y=(1-a.y)*innerHeight*.5;
        const clearance=k==='client'?-.078:k==='chat'?.132:.165;
        const by=y+clearance*innerHeight/zoom;
        const h=b.offsetHeight||30, w=b.offsetWidth||88;
        const rect={l:x-w/2,r:x+w/2,t:by-h/2,b:by+h/2};
        const on=a.z>=-1&&a.z<=1&&rect.l>7&&rect.r<innerWidth-7&&rect.t>58&&rect.b<innerHeight-72
          && Math.abs(a.x)<.99&&Math.abs(a.y)<.99
          && !rects.some(r=>rect.l<r.r+3&&rect.r>r.l-3&&rect.b>r.t&&rect.t<r.b)
          && !active.has('camera')&&pick(x,y)===k;
        if(on){rects.push(rect);pinRects.set(k,rect)}
        b.style.left=x+'px';b.style.top=by+'px';b.style.visibility=on?'visible':'hidden';
        b.classList.toggle('above',k==='client');
      }
    }
    J.project?.(mode,camera);
    window.orbi?.project?.(mode,camera,active.has('camera'));
  }
  function render() {
    if(disposed||lost)return; dirty=false;
    if(window.cinema?.resting&&!active.size){
      window.cinema.render(api,mode,performance.now());life=false;project();return
    }
    camera.position.copy(pos);camera.fov=fov;camera.aspect=innerWidth/innerHeight;camera.lookAt(aim);
    camera.setViewOffset(innerWidth,innerHeight,Math.round(shift*innerWidth),0,innerWidth,innerHeight);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    const still=reduced(),stroll=walking(mode);
    const now=performance.now(),changing=J.harbor.update(now,camera,still,stroll);
    J.offer.update(now,mode,still);
    const gestures=J.gestures.update(now,camera,still);
    const seated=J.visitor.update(now,camera,mode,still);
    life=!still&&(stroll||home.visible||changing||seated||gestures);
    J.beforeRender?.(mode);
    const film=window.cinema;
    if(!film||!film.render(api,mode,now))renderer.render(scene,camera);
    if(film?.resting)life=false;
    project();
  }
  function goal(id) {
    const a=J.pose?.(id,config)||presets[id], p=v(a[0]),l=v(a[1]);
    const narrow=Math.max(0,1.49-innerWidth/innerHeight);
    const drawer=document.getElementById('drawer'), width=drawer.offsetWidth||Math.min(440,innerWidth*.34);
    const side=['work','dawn','overview','calling','evening'].includes(id)?0:(width+innerWidth*.03)/innerWidth/2;
    let f=a[2]+narrow*(id==='work'?35:19);
    if(id==='postcard'){
      f=clamp(2*Math.atan(1.059*innerHeight/innerWidth)*180/Math.PI,64,84);
      return {p,l,f,shift:0}
    }
    // The unfolded folder is 53 cm wide. Fit both leaves inside the
    // unobstructed part of a narrow desktop, before deliberate wheel zoom.
    if(id==='report'){
      const free=Math.max(290,innerWidth*.943-width);
      f=Math.max(f,2*Math.atan2(.56*innerHeight,1.422*free)*180/Math.PI)
    }
    if(id==='compare'){
      const free=Math.max(290,innerWidth*.936-width);
      f=Math.max(f,2*Math.atan2(.67*innerHeight,1.626*free)*180/Math.PI)
    }
    if(id==='project'){
      // Keep the demo arm and the second interviewee inside the clear area.
      const free=Math.max(360,innerWidth*.947-width);
      f=Math.max(f,2*Math.atan2(1.28*innerHeight,2.54*free)*180/Math.PI)
    }
    if(id==='journal'){
      const squeeze=clamp((1.56-innerWidth/innerHeight)*2.8);
      l.x+=.028*squeeze;f+=6*squeeze
    }
    if(id==='work'){
      const sp=new T.Spherical().setFromVector3(p.sub(l));
      sp.radius*=zoom;sp.theta+=yaw;sp.phi+=pitch;
      p.setFromSpherical(sp).add(l);
    }
    if(targets[id]||id==='compare')f*=readZoom;
    const mount=modes.has(id)?home:room;
    p.add(mount.position);l.add(mount.position);
    const mailShift=.224+.148*Math.max(0,1.52-innerWidth/innerHeight);
    if(id==='jobs'){
      // Frame the whole case, not just its lit glass. On a short desktop
      // the header and the chat control can project over its rounded ends.
      const depth=p.distanceTo(l)-.022;
      const left=innerWidth*(.5-mailShift)-.084*innerHeight/(2*depth*Math.tan(f*Math.PI/360));
      const top=document.getElementById('clockBand').getBoundingClientRect().bottom;
      const edge=Math.max(top,innerHeight*.079)+9;
      const clear=Math.max(220,innerHeight-2*edge);
      f=Math.max(f,2*Math.atan2(.156*innerHeight,depth*clear)*180/Math.PI)
    }
    return {p,l,f,shift:id==='jobs'?mailShift:a[3]??side};
  }
  // Position the same camera in world coordinates. Crossing an entrance never changes scenes.
  const walking=id=>id==='harbor'||id==='study'||id==='lobby';
  const walkTarget=new T.Vector3();
  function angles(p,l){
    const x=l.x-p.x,y=l.y-p.y,z=l.z-p.z;
    return {yaw:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z))}
  }
  function face(a,yaw,pitch){
    aim.set(a.x+Math.sin(yaw)*Math.cos(pitch),a.y+Math.sin(pitch),a.z-Math.cos(yaw)*Math.cos(pitch))
  }
  const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  let walkYaw=0,walkPitch=0;
  function walk(area,x,y,z,direction,look,instant=false){
    const from=mode;
    walkTarget.set(x,y,z);walkYaw=direction;walkPitch=look;
    mode=area;
    if(!walking(from)&&!instant){
      cancel('page');enable(false);
      const p=pos.clone(),r=angles(pos,aim),oldF=fov,oldShift=shift,prop=J.stage?.('stroll',from,{});
      animate('camera',540,(s,t)=>{
        pos.lerpVectors(p,walkTarget,s);
        face(pos,turn(r.yaw,walkYaw,s),T.MathUtils.lerp(r.pitch,walkPitch,s));
        fov=T.MathUtils.lerp(oldF,68,s);shift=oldShift*(1-s);prop?.(s,t)
      })
    }else if(!active.has('camera')||instant){
      if(instant)cancel('camera');
      pos.copy(walkTarget);face(pos,direction,look);shift=0;fov=68;
    }
    wake()
  }
  function trackItem(x,y){
    const key=pick(x,y);
    // The floating label sits a few cm away from the mesh. Keep it visible
    // across the gap without making that gap clickable or hiding new hits.
    const q=crossing;
    if(!key&&q&&x>=q.l&&x<=q.r&&y>=q.t&&y<=q.b){el.style.cursor='grab';return}
    setHover(key);
    const r=enabled&&mode==='work'&&pinRects.get(key);
    if(r)crossing={l:Math.min(r.l,x)-5,r:Math.max(r.r,x)+5,t:Math.min(r.t,y)-5,b:Math.max(r.b,y)+5}
  }
  function setHover(key) {
    crossing=null;
    if(key!==hovered) {
      if(hovered)document.getElementById('pin-'+hovered)?.classList.remove('touch');
      hovered=key;
      if(key)document.getElementById('pin-'+key)?.classList.add('touch');
      J.hover?.(key,mode);
    }
    const cursor=key?'pointer':enabled&&mode==='work'?'grab':'default',label=key==='lamp'?J.gestures.label('lobby')+' · F':key==='journal'?'翻开见习手记':key==='offer'?'查看手机消息':key==='offer:details'?'继续':key==='keys'?'带上钥匙去律所':window.paperName?.(key)||'';
    if(el.style.cursor!==cursor)el.style.cursor=cursor;
    if(el.title!==label)el.title=label;
  }
  function go(id='work',instant=false,opts={}) {
    if(!presets[id]&&!J.pose?.(id,opts))return;
    const prev=mode;
    mode=id;config=opts;pinsDirty=true;setHover('');
    if(prev!==id)readZoom=1;
    const a=pos.clone(),b=aim.clone(),f=fov,off=shift,g=goal(id);
    const distant=(targets[prev]||prev==='compare')&&(targets[id]||id==='compare')&&Math.abs(a.x-g.p.x)>.22;
    const rise=distant?clamp(1.826-Math.max(a.y,g.p.y),0,.18):0;
    const prop=J.stage?.(id,prev,opts,instant);
    const ra=angles(a,b),rb=angles(g.p,g.l);
    const ms=instant?0:opts.ms??(distant?760:610);
    animate('camera',ms,(s,t)=>{
      pos.lerpVectors(a,g.p,s);face(pos,turn(ra.yaw,rb.yaw,s),T.MathUtils.lerp(ra.pitch,rb.pitch,s));
      if(rise)pos.y+=Math.sin(Math.PI*t)*rise;
      fov=T.MathUtils.lerp(f,g.f,s);shift=T.MathUtils.lerp(off,g.shift,s);
      prop?.(s,t);
    },ok=>{
      if(ok){J.arrive?.(id,opts);opts.onArrive?.()}
    });
    if(!ms||reduced())render();
  }
  function resize() {
    pinsDirty=true;setHover('');
    renderer.setPixelRatio(ratio()); renderer.setSize(innerWidth,innerHeight);
    cancel('camera',true);
    if(walking(mode)){render();return}
    const g=goal(mode);pos.copy(g.p);aim.copy(g.l);fov=g.f;shift=g.shift;render();
  }
  function pick(x,y) {
    if(walking(mode))return '';
    ray.setFromCamera(cursor.set(x/innerWidth*2-1,1-y/innerHeight*2),camera);
    if(mode==='dawn'||mode==='calling'||mode==='jobs'){
      const hit=ray.intersectObject(futurePhone,true).some(a=>a.object.name!=='Contact'&&a.object.visible);
      if(!hit&&mode==='dawn'&&document.body.dataset.keys==='ready'&&api.keys?.visible&&ray.intersectObject(api.keys,true).length)return 'keys';
      if(!hit&&mode==='dawn'&&document.body.dataset.diary==='ready'&&
          ray.intersectObject(J.journal.lid,true).length)return 'journal';
      return hit?(mode==='jobs'?'offer:details':'offer'):''
    }
    if(!enabled||active.has('camera'))return '';
    const first=ray.intersectObjects(hits,false).find(a=>{
      let o=a.object;
      while(o){if(!o.visible)return false;o=o.parent}
      return true;
    });
    const k=first?.object.userData.pick;
    if(!k)return J.hotspot?.(ray,mode)||'';
    return mode==='compare'&&!config.keys?.includes(k)?'':k||'';
  }
  function stopDrag() {if(drag&&el.hasPointerCapture(drag.id))el.releasePointerCapture(drag.id);drag=null}
  function down(e) {
    if(e.button!==0||!e.isPrimary)return;
    if(walking(mode)||!enabled&&!['dawn','calling','jobs','compare'].includes(mode))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false,key:pick(e.clientX,e.clientY)};
    el.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if(drag&&drag.id===e.pointerId){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)>5)drag.moved=true;
      if(drag.moved&&enabled&&mode==='work'){
        yaw=clamp(drag.yaw-dx*.0019,-.36,.36);pitch=clamp(drag.pitch-dy*.0011,-.21,.14);
        go('work',true);el.style.cursor='grabbing';
      }
    }else if(!active.has('camera'))trackItem(e.clientX,e.clientY);
  }
  function upEvent(e) {
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;stopDrag();
    const key=pick(e.clientX,e.clientY);setHover(key);
    if(d.moved||!key||d.key!==key||Math.hypot(e.clientX-d.x,e.clientY-d.y)>6)return;
    if(key==='lamp')J.gestures.trigger('lobby');
    else if(key==='keys')window.takeKeys?.();
    else if(key==='journal')window.openJournal?.();
    else if(key==='offer')window.chooseJob?.(0);
    else if(key==='offer:details')window.offerDetails?.();
    else window.legalPick?.(key);
  }
  function magnify(delta) {
    pinsDirty=true;
    if(mode==='compare')return;
    if(mode==='work'&&enabled)zoom=clamp(zoom+delta,.84,1.19);
    else if(targets[mode]||mode==='compare')readZoom=delta===0?1:clamp(readZoom+delta,.64,1.16);
    else return;
    cancel('camera',true);
    const g=goal(mode);pos.copy(g.p);aim.copy(g.l);fov=g.f;shift=g.shift;wake();
  }
  function enable(v) {pinsDirty=true;enabled=!!v;if(!v)stopDrag();setHover('')}
  function reset() {yaw=pitch=0;zoom=1;go('work')}
  function dispose() {
    window.cinema?.dispose();disposed=true;stopDrag();disposers.forEach(f=>f());cancelAnimationFrame(raf);for(const id of [...active.keys()])cancel(id);
    const used=new Set();
    scene.traverse(o=>{
      if(o.geometry)used.add(o.geometry);
      if(o.isInstancedMesh)used.add(o);
      if(o.isLight)o.shadow?.dispose();
      if(o.material)for(const m of [].concat(o.material)){
        used.add(m);for(const x of Object.values(m))if(x?.isTexture)used.add(x);
      }
    });
    used.forEach(o=>o.dispose());J.harbor.dispose?.();J.destroy?.();renderer.dispose();renderer.forceContextLoss();el.remove();
  }
  const api={scene,room,home,futurePhone,renderer,camera,targets,presets,anchors,walk,gestures:J.gestures,shiftTime:J.harbor.shiftTime,barriers:J.harbor.blocks,doors:J.harbor.doors,route:J.harbor.path,nod:()=>{J.visitor.nod();wake()},mark,dispose,go,enable,reset,render,
    magnify,animate,cancel,wake,project,reduced,hit:pick,get mode(){return mode},get moving(){return active.size>0}};
  J.bind?.(api);
  renderer.setPixelRatio(ratio());renderer.setSize(innerWidth,innerHeight);
  if(pause)await pause();
  // Queue shader links *before* texture transfers. Chrome can compile in
  // parallel; never synchronously query every link on the first colour pass.
  // Don't expose a half-initialized scene to input, resize or external hosts.
  const compilation=pause?renderer.compileAsync(scene,camera):null;
  if(pause)await pause();
  const warm=new Set();
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const t=o.material?.map;
    if(t)warm.add(t)
  });
  let start=performance.now();
  for(const t of warm){
    renderer.initTexture(t);
    if(pause&&performance.now()-start>9){await pause();start=performance.now()}
  }
  warm.clear();
  if(compilation){
    await compilation;
    // First use of the depth shader can still block behind every pending
    // texture upload. Hand input back to the menu while the GPU catches up.
    const gl=renderer.getContext();
    if(gl.fenceSync&&!gl.isContextLost()){
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(sync){
        const limit=performance.now()+1200;
        gl.flush();
        try{
          while(performance.now()<limit&&!gl.isContextLost()&&!document.hidden&&
                gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)
            await new Promise(requestAnimationFrame)
        }finally{gl.deleteSync(sync)}
      }
    }
  }else renderer.compile(scene,camera);
  listen(el,'pointerdown',down);listen(el,'pointermove',move);listen(el,'pointerup',upEvent);
  listen(el,'pointerleave',e=>{
    if(!hovered||e.relatedTarget?.id!=='pin-'+hovered)setHover('')
  });
  listen(pins,'pointerout',e=>{
    if(e.relatedTarget!==el&&!pins.contains(e.relatedTarget))setHover('')
  });
  listen(el,'pointercancel',stopDrag);
  listen(el,'lostpointercapture',()=>drag=null);listen(window,'blur',stopDrag);
  listen(el,'wheel',e=>{if(!e.ctrlKey){magnify(e.deltaY*.00075);e.preventDefault()}},{passive:false});
  listen(el,'webglcontextlost',e=>{e.preventDefault();lost=true;cancelAnimationFrame(raf);raf=0;window.feedback?.('正在恢复三维画面，笔记仍保留。')});
  // The sun's static map was baked before any room/frustum culling.
  // On a restored context the first visible pass can be a fullscreen
  // ripple or the night desk with the entire street hidden. Neither
  // should get to replace the map with a shadowless one.
  const daylight=new Set();
  scene.traverseVisible(o=>{
    if(o.isMesh&&o.castShadow)
      for(let n=o;n&&n!==scene&&!daylight.has(n);n=n.parent)daylight.add(n)
  });
  listen(el,'webglcontextrestored',()=>{
    const hidden=[],clip=renderer.getScissor(new T.Vector4()),enabled=renderer.getScissorTest();
    try{
      for(const n of daylight)if(!n.visible){hidden.push(n);n.visible=true}
      renderer.setScissorTest(true);renderer.setScissor(0,0,2,2);
      renderer.shadowMap.needsUpdate=true;
      renderer.render(scene,camera)
    }finally{
      for(const n of hidden)n.visible=false;
      renderer.setScissor(clip);renderer.setScissorTest(enabled);
      lost=false;wake()
    }
  });
  listen(window,'resize',resize);listen(media,'change',wake);
  window.studio=api;
  renderer.shadowMap.needsUpdate=true;
  if(renderer.getPixelRatio()!==ratio()||el.clientWidth!==innerWidth||el.clientHeight!==innerHeight){
    renderer.setPixelRatio(ratio());renderer.setSize(innerWidth,innerHeight)
  }
  renderer.setScissorTest(true);renderer.setScissor(0,0,2,2);
  for(const mount of [home,room]){
    camera.position.set(mount.position.x,1.6,mount.position.z+2.32);
    camera.lookAt(mount.position.x,1,mount.position.z-.46);
    renderer.render(scene,camera)
  }
  renderer.setScissorTest(false);
  // The title is the standby reel. Prepare the first playable camera behind it.
  // Returning through the back/forward cache must keep the live context.
  // A real unload, however, can release the large buffers straight away.
  listen(window,'pagehide',e=>{if(!e.persisted)dispose()});
  initialized=true;go('dawn',true);
  return api;
};
