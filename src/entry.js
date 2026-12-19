// Install the menu before parsing the optional embedded MP4 and Three.js.
window.entryGate=(()=>{
 const $=id=>document.getElementById(id);
 let pending=null,dispatch=null,preview=null;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const reduced=()=>document.body.classList.contains('still');
 function setMotion(quiet){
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
   if(dispatch)dispatch(p);
   else{
    pending=p;
    for(const el of document.querySelectorAll('#launch [data-entry]'))el.toggleAttribute('data-chosen',el===button)
   }
  })
 }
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
 // PLAY embeds the exact local clip as inert text. Decode once; don't leave a
 // 33 MB URL in the video element, and don't retain an extra in-memory string.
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
  preview.title(reduced());preview.suspend(document.hidden)
 }
 function prepare(){
  const film=ORBI_CINEMA.title.id;
  if(!ORBI_FILES.present.includes(film))return;
  try{ORBI_FILES.standby=unpack()}catch{ORBI_FILES.present=ORBI_FILES.present.filter(id=>id!==film);return}
  // Activate the same reel manager the story will use. The video's first
  // play needn't wait for model generation or WebGL shader compilation.
  preview=createReels(ORBI_FILES,ORBI_CINEMA,$('reels'),()=>{
   if(preview)preview.tick(performance.now());else window.studio?.wake()
  });
  document.addEventListener('visibilitychange',synchronize);
  synchronize()
 }
 function take(){
  document.removeEventListener('visibilitychange',synchronize);
  const reels=preview;preview=null;return reels
 }
 return {
  prepare,take,setLabel,reduced,setMotion,
  get wantsStory(){return !pending||pending.kind==='play'},
  bind(fn){
   document.querySelector('#launch [data-chosen]')?.removeAttribute('data-chosen');
   dispatch=input=>{
    fn(input);
    if(input.kind==='play'||input.kind==='resume')window.entryVoice.begin()
   };
   const p=pending;pending=null;
   if(p)dispatch(p)
  },
  unavailable(){
   window.entryVoice.cancel();
   take()?.dispose();
   $('entryPoster').hidden=false;$('startupError').hidden=false;
   document.body.classList.add('unavailable')
  }
 }
})();
