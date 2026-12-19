window.ORBI_CINEMA={directory:'art/orbi/cinema/',title:{id:'V01',file:'standby.mp4',in:0,out:12.25},shots:[]};
// Install the menu before parsing the optional embedded MP4 and Three.js.
window.entryGate=(()=>{
 const $=id=>document.getElementById(id);
 let pick=null,pending=null,dispatch=null,preview=null,covered=false,warm,early;
 // The standby movie needs no GL context. Build the city on user intent,
 // after confirmation, in parallel with recording the introduction.
 const onDemand=new Promise(resolve=>{warm=resolve});
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const reduced=()=>document.body.classList.contains('still');
 function setMotion(quiet){
  // Stop the short pre-roll too if Pause is pressed before the first video frame.
  if(quiet)$('entryPreview')?.remove();
  document.body.classList.toggle('still',quiet);
  document.body.classList.toggle('motionOn',!quiet&&motion.matches);
  const b=$('still');b.setAttribute('aria-pressed',String(quiet));setLabel(b,quiet);
  synchronize();window.studio?.wake()
 }
 // Honor the initial desktop preference and later OS changes. An explicit
 // press of the Play icon can still opt into motion for this visit.
 motion.addEventListener('change',()=>setMotion(motion.matches));
 setMotion(motion.matches);
 for(const button of document.querySelectorAll('#launch [data-entry]')){
  button.addEventListener('click',e=>{
   const a=button.getBoundingClientRect();
   const p={kind:button.dataset.entry,x:e.detail?e.clientX:a.left+a.width/2,y:e.detail?e.clientY:a.top+a.height/2};
   const enter=()=>{
    warm();
    if(dispatch){dispatch(p);return}
    if(early?.(p))return;
    pending=p;
    $('sceneWarm').hidden=false;
    for(const el of document.querySelectorAll('#launch [data-entry]'))el.toggleAttribute('data-chosen',el===button)
   };
   if(p.kind==='play'&&!window.OrbiLooks)pick=()=>OrbiLooks.chosen?enter():OrbiLooks.open(enter);
   else if(p.kind==='play'&&!OrbiLooks.chosen)OrbiLooks.open(enter);
   else enter()
  })
 }
 $('looksButton').onclick=()=>{pick=()=>OrbiLooks.open()};
 // The cold and ready menus share their real buttons, not a second overlay.
 function setLabel(b,on){
  const still=b.id==='still';
  b.lastElementChild.textContent=still?(on?'恢复动态':'减少动态'):(on?'开声音':'静音');
  b.title=still?(on?'恢复动态':'暂停首页动画，减少游戏动态'):(on?'开启游戏声音（首页视频静音）':'关闭游戏声音（首页视频静音）')
 }
 for(const id of ['mute','still']){
  const b=$(id);
  b.onclick=()=>{
   const on=b.getAttribute('aria-pressed')!=='true';
   if(id==='still')setMotion(on);
   else{b.setAttribute('aria-pressed',String(on));setLabel(b,on)}
  }
 }
 // The silent fast-start copy is decoded once. Do not leave a
 // long data URL in the video element, and don't retain an extra in-memory string.
 function unpack(){
  const node=$('standbyBytes');if(!node)return;
  const data=node.textContent;node.remove();
  if(Uint8Array.fromBase64)return new Blob([Uint8Array.fromBase64(data)],{type:'video/mp4'});
  const chunks=[];
  for(let offset=0;offset<data.length;offset+=262144){
   const s=atob(data.slice(offset,offset+262144)),part=new Uint8Array(s.length);
   for(let k=0;k<s.length;k++)part[k]=s.charCodeAt(k);
   chunks.push(part)
  }
  return new Blob(chunks,{type:'video/mp4'})
 }
 function synchronize(){
  if(!preview)return;
  preview.title(reduced());preview.suspend(document.hidden||covered)
 }
 function prepare(){
  const film=ORBI_CINEMA.title.id;
  if(!ORBI_FILES.present.includes(film))return;
  try{ORBI_FILES.standby=unpack()}catch{ORBI_FILES.present=ORBI_FILES.present.filter(id=>id!==film);return}
  // Activate the same reel manager the story will use. The video's first
  // play needn't wait for model generation or WebGL shader compilation.
  const intro=$('entryPreview');
  if(intro){
   const release=()=>{intro.remove();$('reels').removeEventListener('playing',release,true)};
   intro.addEventListener('animationend',release,{once:true});
   $('reels').addEventListener('playing',release,{capture:true,once:true})
  }
  preview=createReels(ORBI_FILES,ORBI_CINEMA,$('reels'),()=>{
   if(preview)preview.tick(performance.now());else window.studio?.wake()
  });
  document.addEventListener('visibilitychange',synchronize);
  synchronize()
 }
 function cover(value){
  covered=value;
  if(value)$('entryPreview')?.remove();
  if(preview)synchronize();else window.cinema?.suspend(value||document.hidden)
 }
 function take(){
  document.removeEventListener('visibilitychange',synchronize);
  const reels=preview;preview=null;return reels
 }
 return {
  prepare,take,setLabel,reduced,setMotion,onDemand,cover,
  portraitsReady(){const task=pick;pick=null;task?.()},
  early(fn){early=fn;if(pending&&fn(pending)){pending=null;$('sceneWarm').hidden=true}},
  get wantsStory(){return !pending||pending.kind==='play'},
  bind(fn){
   document.querySelector('#launch [data-chosen]')?.removeAttribute('data-chosen');
   dispatch=fn;early=null;$('sceneWarm').hidden=true;
   const p=pending;pending=null;
   if(p)fn(p)
  },
  unavailable(){
   $('sceneWarm').hidden=true;window.entryVoice.cancel();
   take()?.dispose();
   $('entryPoster').hidden=false;$('startupError').hidden=false;
   document.body.classList.add('unavailable')
  }
 }
})();
