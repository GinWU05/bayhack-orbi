// The timeline has one owner. Media time, not a segment's onended callback, drives the
// moving typography. HTML video sits under WebGL, also on file:// where texture upload is tainted.
window.createReels=function(catalog,config,container,wake){
 const declared=new Set(catalog.present),failed=new Set(),causes=new Map(),clips=new Map(),transient=new Map();
 let queue=[],mode='off',slot=null,active=null,visible=null,story=0,previous=0;
 let paused=false,suspended=false,muted=false,wait=0,gettingFrame=false;
 const cap=(x,a,b)=>Math.max(a,Math.min(x,b));
 const has=id=>(declared.has(id)||transient.has(id))&&!failed.has(id);
 function assemble(){
  const full=!has('V04a')&&!has('V04b')&&has('V04');
  queue=full?config.shots.flatMap(s=>s.id==='V04a'?[config.backup]:s.id==='V04b'?[]:[s]):config.shots.slice()
 }
 assemble();
 function show(c){
  if(c===visible)return;
  if(visible)visible.v.style.opacity='0';
  visible=c;if(c)c.v.style.opacity='1'
 }
 function stop(c){
  if(!c)return;
  c.v.autoplay=false;c.v.pause();
  if(c.frameId!=null)c.v.cancelVideoFrameCallback(c.frameId);
  c.frameId=null
 }
 function release(c){
  if(visible===c)show(null);
  stop(c);clips.delete(c.shot.id);c.retired=true;
  c.v.onloadedmetadata=c.v.onloadeddata=c.v.onerror=c.v.onseeked=c.v.oncanplay=null;
  c.v.removeAttribute('src');c.v.load();c.v.remove();
  if(c.localURL)URL.revokeObjectURL(c.localURL)
 }
 function failedClip(c,why){
  if(c.retired)return;
  failed.add(c.shot.id);causes.set(c.shot.id,why);
  if(active===c){active=null;wait=0;gettingFrame=false;show(null)}
  release(c);wake()
 }
 function ready(c){
  return c&&c.meta&&!c.retired&&c.v.readyState>=2&&!c.v.seeking
 }
 function arm(c){
  if(c.retired||!c.meta)return;
  const v=c.v,target=c.start+Math.max(0,c.offset)*c.rate;
  c.present=null;c.lastDisplayed=-1;c.sought=target;
  if(Math.abs(v.currentTime-target)>.008)try{v.currentTime=target}catch{failedClip(c,'seek')}
 }
 function load(shot){
  if(!shot||!shot.file||!has(shot.id))return null;
  if(clips.has(shot.id))return clips.get(shot.id);
  const v=document.createElement('video'),c={shot,v,offset:0,frameId:null,meta:false,attempt:false};
  v.muted=true;v.defaultMuted=true;v.playsInline=true;v.preload='auto';v.disablePictureInPicture=true;
  v.setAttribute('aria-hidden','true');v.tabIndex=-1;
  const title=shot===config.title;
  if(title){
   v.className='standby';v.loop=true;
   v.autoplay=!paused&&!suspended&&!document.hidden;
  }
  v.onerror=()=>failedClip(c,'decode');
  v.onloadedmetadata=()=>{
   const trim=shot.id==='V04b'&&!shot.in&&!transient.has('V04b')?cap(catalog.seam||0,0,.25):0;
   c.start=shot.in+trim;c.end=Math.min(v.duration,shot.out);
   if(!(c.end>c.start+.03)||!v.videoWidth||!v.videoHeight)return failedClip(c,'range');
   c.rate=title?1:(c.end-c.start)/(shot.to-shot.from);
   if(c.rate<.25||c.rate>4)return failedClip(c,'duration');
   v.playbackRate=c.rate;c.meta=true;
   if(title)v.loop=c.start===0&&c.end===v.duration;
   arm(c);wake()
  };
  v.onloadeddata=()=>{if(title&&active===c){show(c);play(c)}wake()};
  v.onseeked=wake;
  if(title)v.oncanplay=wake;
  clips.set(shot.id,c);container.appendChild(v);
  if(title&&catalog.standby&&!transient.has(shot.id))c.localURL=URL.createObjectURL(catalog.standby);
  v.src=transient.get(shot.id)||c.localURL||config.directory+shot.file;
  return c
 }
 function follow(c){
  const v=c.v;
  if(!v.requestVideoFrameCallback||c.frameId!=null||paused||document.hidden||c.retired)return;
  c.frameId=v.requestVideoFrameCallback((now,meta)=>{
   c.frameId=null;
   if(c.retired||active!==c)return;
   if(!v.seeking&&meta.mediaTime+.06>=c.sought)c.present=meta.mediaTime;
   follow(c)
  })
 }
 function play(c){
  if(!ready(c)||c.retired||paused||suspended||document.hidden)return;
  const v=c.v;
  v.muted=mode==='title'||muted||c.forceMuted;
  if(mode!=='title')follow(c);
  if(!v.paused||v.ended||c.attempt)return;
  c.attempt=true;
  v.play().catch(err=>{
   if(c.retired||active!==c||paused||document.hidden||err.name==='AbortError')return;
   if(err.name==='NotAllowedError'&&!v.muted)c.forceMuted=true;
   else failedClip(c,'play')
  }).finally(()=>{c.attempt=false})
 }
 function change(next,t){
  const old=active;
  if(old)stop(old);
  slot=next;active=load(next);wait=0;gettingFrame=false;
  if(active){
   active.offset=mode==='story'?Math.max(0,t-next.from):0;
   arm(active);
   if(ready(active)){show(active);play(active)}
   else if(visible===active||!old||old.shot===config.title||Math.abs(old.shot.to-t)>.12)show(null)
  }else show(null);
  const upcoming=mode==='story'?queue[queue.indexOf(next)+1]:mode==='title'&&!paused?queue[0]:null;
  if(upcoming)load(upcoming);
  // Keep at most one retiring frame, the current source and one pre-roll.
  for(const c of clips.values())if(c!==active&&c!==visible&&c.shot!==upcoming)release(c)
 }
 const at=t=>queue.find(a=>a.from<=t&&a.to>t)||queue.at(-1);
 function title(reduced,force=false){
  // Adopting the cold-start player must not seek back to its first frame.
  if(!force&&mode==='title'&&(active||paused===!!reduced)){
   // Pause on the actual displayed frame; resuming does not re-read a movie
   // or jump to the first frame. A cold reduced-motion page needs no player.
   if(paused!==!!reduced){
    paused=!!reduced;
    if(paused)stop(active)
   }
   tick(performance.now());return
  }
  mode='title';story=0;previous=0;paused=!!reduced;
  change(reduced?null:config.title,0)
 }
 function start(){
  assemble();mode='story';paused=false;previous=0;story=0;
  change(queue[0],0)
 }
 function seek(t){
  if(mode!=='story')return;
  story=cap(t,0,config.duration);previous=0;
  change(at(story),story);wake()
 }
 function suspend(on){
  suspended=!!on;previous=0;
  if(on)stop(active);else if(!paused){if(active)play(active);wake()}
 }
 function tick(now){
  const dt=previous?cap((now-previous)*.001,0,.25):0;previous=now;
  if(mode==='off'||document.hidden)return;
  const c=active;
  if(c&&ready(c))show(c);
  if(paused)return;
  if(c){
   const v=c.v;
   if(ready(c))play(c);
   if(mode==='title'){
    if(ready(c)&&!v.loop&&(v.currentTime>=c.end-.008||v.ended)){c.offset=0;arm(c)}
    return
   }
   const frame=c.present??v.currentTime;
   const last=story;
   if(ready(c)){
    const playback=slot.from+Math.max(0,frame-c.start)/c.rate;
    story=cap(playback,story,slot.to);
    if(v.ended||(!v.seeking&&v.currentTime>=c.end-.004))story=slot.to
   }
   wait=story>last+.0001?0:wait+dt;
   gettingFrame=wait>.225;
   if(wait>.87){failedClip(c,ready(c)?'stalled':'unavailable');show(null)}
  }else if(mode==='story')story=Math.min(config.duration,story+dt);
  if(mode==='story'&&story>=slot.to&&story<config.duration)change(at(story),story)
 }
 function leave(){
  mode='off';active=slot=null;gettingFrame=paused=suspended=false;
  for(const c of clips.values())release(c)
 }
 function accept(files){
  if(mode!=='title')return [];
  const accepted=[];
  for(const file of files){
   const s=[config.title,...config.shots,config.backup].find(a=>a.file===file.name);
   if(!s||file.size===0)continue;
   if(clips.has(s.id))release(clips.get(s.id));
   if(transient.has(s.id))URL.revokeObjectURL(transient.get(s.id));
   transient.set(s.id,URL.createObjectURL(file));failed.delete(s.id);causes.delete(s.id);accepted.push(s.id)
  }
  assemble();title(paused,true);wake();return accepted
 }
 return {tick,seek,title,start,leave,accept,suspend,
  pause(flag){paused=flag;suspend(flag);wake()},
  mute(flag){muted=flag;if(active)active.v.muted=mode==='title'||muted||!!active.forceMuted},
  get covered(){return mode==='title'&&(paused||!!active||failed.has(config.title.id))},
  get idleTitle(){return mode==='title'&&(paused||!!active?.v.loop||failed.has(config.title.id))},
  get visible(){return visible?.shot.id||''},
  get time(){return story},get shot(){return slot},get waiting(){return gettingFrame},
  get paused(){return paused},get failed(){return [...failed]},get causes(){return Object.fromEntries(causes)},
  get frameSize(){return visible?[visible.v.videoWidth,visible.v.videoHeight]:null},
  get gold(){return !!visible&&visible.shot.id!=='V04'&&config.filmedGold},
  get titlePlate(){
   if(visible?.shot!==config.title||!ready(visible))return null;
   const src=visible.v.currentSrc;
   return src.startsWith('blob:')||(!src.startsWith('file:')&&new URL(src,location.href).origin===location.origin)?visible.v:null
  },
  dispose(){leave();for(const u of transient.values())URL.revokeObjectURL(u);transient.clear()}
 }
};
