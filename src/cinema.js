// Entry -> page turn -> single playback clock -> handoff. Animation is sampled by
// the existing studio director, including under resize and during WebGL recovery.
window.createCinema=function(api,hooks){
 const $=id=>document.getElementById(id),cfg=ORBI_CINEMA;
 const title=$('launch'),stage=$('prologue'),caption=$('filmLine'),bar=$('seekFilm');
 const next=$('continueStart'),slate=$('slate'),body=document.body;
 const pause=$('pauseFilm'),subs=$('subSwitch');
 const reels=entryGate.take()||createReels(ORBI_FILES,cfg,$('reels'),api.wake),listeners=new AbortController();
 const listen=(el,k,fn,capture=false)=>el.addEventListener(k,fn,{capture,signal:listeners.signal});
 // Ownership transfers once. Replays allocate fresh transient resources.
 let tide=api.firstTide||null;delete api.firstTide;
 let where='off',spent=0,prior=0,u=.5,v=.5,showText=true;
 let transfers=0,was=0,disposed=false,blocked=false,frost=false;
 const reduced=()=>api.reduced();
 function slateAt(t){
  const line=cfg.lines.find(x=>x[0]<=t&&t<x[1]);
  if(!line){slate.hidden=true;caption.textContent='';return}
  const [, ,time,location,sub]=line;
  slate.hidden=!time||!!reels.visible;
  if(slate.firstElementChild.textContent!==time)slate.firstElementChild.textContent=time;
  if(slate.lastElementChild.textContent!==location)slate.lastElementChild.textContent=location;
  const text=showText?sub:'';
  if(caption.textContent!==text)caption.textContent=text;
  const position='00:'+String(Math.floor(t)).padStart(2,'0');
  if($('reelTime').value!==position)$('reelTime').value=position;
  if(document.activeElement!==bar||!bar.matches(':active'))bar.value=String(t);
  bar.setAttribute('aria-valuetext',position+' / 00:42')
 }
 function menu(){
  where='title';prior=spent=was=0;
  const label=hooks.progress();
  next.hidden=!label;next.querySelector('span').textContent=label;
  $('playNow').title=label?'回看序章，保留练习记录':'播放序章，进入湾畔街区';
  title.hidden=false;stage.hidden=true;
  body.classList.remove('showingFilm','landing');orbi.entrance(null);
  api.walk('harbor',0,1.58,10.35,0,.105,true);
  reels.title(reduced());$('entryPoster').hidden=!reels.covered;api.wake();
  // A queued first click may precede the first title frame. Compile on the
  // current GL context, not behind a second loading screen or a hidden player.
  if(!reduced()&&entryGate.wantsStory){
   tide??=createTide(api,cfg);tide.warm()
  }
 }
 function finish(kind){
  if(disposed||where==='off')return;
  const landed=where==='story'&&reels.time>=cfg.events.seed;
  // Change state first. Escape, final frame and skip may all coincide.
  where='off';transfers++;reels.leave();
  $('entryPoster').hidden=stage.hidden=title.hidden=true;body.classList.remove('showingFilm','landing');
  orbi.entrance(null);caption.textContent='';
  const resources=tide;tide=null;
  if(resources)resources.release();
  hooks.leave(kind,landed);api.wake()
 }
 function begin(p){
  if(disposed||where!=='title')return;
  chime(624);
  if(p.kind!=='play'||reduced()){finish(p.kind);return}
  u=p.x/innerWidth;v=1-p.y/innerHeight;prior=performance.now();spent=0;
  // Clear any previous walk frame before revealing the transparent canvas.
  // Keep the title poster below the video until the first story draw.
  if(!tide){tide=createTide(api,cfg);tide.warm()}
  if(reels.covered)tide.clear();
  where='entry';title.hidden=true;stage.hidden=false;body.classList.add('showingFilm');
  pause.textContent='暂停';pause.setAttribute('aria-label','暂停序章');
  $('skipFilm').focus({preventScroll:true});slateAt(0);slate.hidden=true;caption.textContent='';
  // All requested fonts are local; a missing CJK face cannot block Start.
  document.fonts?.load('bold 90px KaiTi',cfg.question+cfg.gold).catch(()=>{});
  api.wake()
 }
 function startStory(){
  where='story';$('entryPoster').hidden=true;prior=was=0;reels.start();
  tide.build();slateAt(0)
 }
 function toggle(){
  if(where==='entry')startStory();
  if(where!=='story')return;
  reels.pause(!reels.paused);
  pause.textContent=reels.paused?'继续':'暂停';pause.setAttribute('aria-label',pause.textContent+'序章')
 }
 function seek(value){
  if(where==='entry')startStory();
  if(where!=='story')return;
  was=value;reels.seek(value);api.wake()
 }
 function render(current,mode,now){
  if(disposed||current!==api||where==='off'||mode!=='harbor')return false;
  if(frost||document.hidden||blocked)return true;
  if(where==='title'){
   if(reduced()&&!reels.paused)reels.title(true);
   if(!reduced()&&reels.paused)reels.title(false);
   reels.tick(now);
   const poster=$('entryPoster');
   if(poster.hidden===reels.covered)poster.hidden=!reels.covered;
   // The browser composites the native movie directly above its matched
   // poster. Avoid a continuous full-screen WebGL clear behind the menu.
   return reels.covered
  }
  if(reduced()){
   finish('play');return false
  }
  if(where==='entry'){
   if(prior&&!document.hidden)spent+=Math.min(.125,(now-prior)*.001);
   prior=now;
   if(spent<.748){
    reels.tick(now);tide.click(u,v,spent,reels);return true
   }
   startStory()
  }
  reels.tick(now);
  const t=reels.time;
  if(t>=cfg.duration){finish('play');return false}
  if(!reels.paused&&!document.hidden){
   for(const [event,freq] of [[cfg.events.wake,832],[14.72,587],[15.13,659],[15.57,784],[15.97,988],[cfg.events.impact,392],[cfg.events.seed,740]])
    if(was<event&&t>=event)chime(freq)
  }
  was=t;slateAt(t);
  const landing=t>=cfg.events.seed;
  body.classList.toggle('landing',landing);
  orbi.entrance(landing?t-cfg.events.seed:null);
  tide.draw(t,reels);
  return true
 }
 function suspend(){
  prior=0;reels.suspend(frost||blocked||document.hidden);
  if(!frost&&!blocked&&!document.hidden)api.wake()
 }
 listen(document,'visibilitychange',suspend);
 // Chromium may freeze a visible page without first marking it hidden (CDP / BFCache).
 const freeze=()=>{frost=true;suspend()},thaw=()=>{frost=false;suspend()};
 listen(document,'freeze',freeze);listen(document,'resume',thaw);
 listen(window,'pagehide',freeze);listen(window,'pageshow',thaw);
 listen(api.renderer.domElement,'webglcontextlost',()=>{blocked=true;suspend()});
 listen(api.renderer.domElement,'webglcontextrestored',()=>{blocked=false;suspend()});
 listen(pause,'click',toggle);
 listen($('skipFilm'),'click',e=>{
  // Start and Skip overlap at the bottom edge of some desktop windows.
  // Swallow just a repeated click on the same spot, never delay a real skip.
  if(where==='entry'&&e.detail>1&&Math.hypot(e.clientX-u*innerWidth,e.clientY-(1-v)*innerHeight)<12)return;
  if(where==='entry'||where==='story')finish('play')
 });
 listen(bar,'input',()=>seek(+bar.value));
 listen(subs,'click',()=>{
  showText=!showText;subs.setAttribute('aria-pressed',String(!showText));
  subs.textContent=showText?'关字幕':'开字幕';api.wake()
 });
 listen(document,'keydown',e=>{
  if(where!=='entry'&&where!=='story'||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
  // Enter on the title transfers focus to Skip. A key auto-repeat still
  // belongs to that original press, not to the newly focused control.
  if(e.repeat&&(e.code==='Enter'||e.code==='NumpadEnter')){e.preventDefault();return}
  if(e.code==='Escape'||e.code==='Space'&&e.target!==pause){
   e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
   if(e.code==='Escape')finish('play');else toggle()
  }
 },true);
 // Optional in-memory preview of independent local takes. File objects never leave this tab.
 listen(title,'dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()});
 listen(title,'drop',e=>{
  e.preventDefault();
  const files=reels.accept(Array.from(e.dataTransfer?.files||[]));
  window.feedback?.(files.length?'本次预览：'+files.join(' · '):'请使用分镜清单中的 MP4 文件名。')
 });
 function dispose(){
  if(disposed)return;disposed=true;
  listeners.abort();reels.dispose();tide?.release();tide=null
 }
 return {render,menu,begin,dispose,mute:on=>reels.mute(on),
  get resting(){return where==='title'&&(reels.idleTitle||document.hidden||frost)},
  get animating(){return !frost&&!document.hidden&&!blocked&&(where==='entry'||where==='story'&&!reels.paused)},
  get frozen(){return where==='story'&&(reels.paused||reels.waiting)},
  get status(){return {where,time:reels.time,id:reels.shot?.id,visible:reels.visible,waiting:reels.waiting,
   paused:reels.paused,failed:reels.failed,causes:reels.causes,transfers,letters:tide?.letters||0,origin:[u,v]}}
 }
};
