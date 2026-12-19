// The film is never decoded at the title. Keep the actual final frame, fade in
// paper above it on 'ended' (not a guessed timeout), then release on close.
window.createFinale=function({voiceOff,saved}){
 const $=id=>document.getElementById(id),dialog=$('post'),film=$('finale'),sheet=$('postSheet');
 const controls=$('movieBar'),play=$('moviePlay'),sound=$('movieSound'),hint=$('filmMessage');
 let url='',letter=null,seq=0,pausedByTab=false,stage='closed',bookmark=null;
 function state(value){
  dialog.dataset.view=value;stage=value;saved(value)
 }
 function status(text=''){hint.textContent=text;hint.hidden=!text}
 function sync(){
  play.textContent=film.paused?'播放':'暂停';
  play.setAttribute('aria-label',play.textContent+'片尾');
  sound.textContent=film.muted?'打开声音':'静音';sound.setAttribute('aria-pressed',String(film.muted))
 }
 function load(){
  if(url)return;
  const bytes=$('finaleBytes')?.textContent.trim();
  if(bytes){
   const raw=atob(bytes),buffer=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)buffer[i]=raw.charCodeAt(i);
   url=URL.createObjectURL(new Blob([buffer],{type:'video/mp4'}))
  }else url='art/orbi/cinema/finale.mp4';
  film.src=url
 }
 function enter(){
  if(dialog.open)return;
  voiceOff();
  film.muted=$('mute').getAttribute('aria-pressed')==='true';
  dialog.showModal();dialog.setAttribute('aria-label','湾畔短片 · 小饼给你留座');
  document.body.classList.add('watching')
 }
 function reveal(){
  if(!dialog.open||stage==='letter')return;
  seq++;film.pause();controls.hidden=true;status();state('letter');
  dialog.setAttribute('aria-label','小饼的职业来信');
  sheet.innerHTML=Stationery.envelope('小饼的来信')+Stationery.report(letter);
  sheet.classList.toggle('continued',!!bookmark);
  sheet.hidden=false;
  const page=sheet.querySelector('.sheetScroll');
  if(bookmark){
   sheet.querySelectorAll('details').forEach((d,i)=>d.open=!!bookmark.folds[i]);
   page.scrollTop=bookmark.top;bookmark=null
  }else if(!film.muted)foley('paper');
  page.focus({preventScroll:true})
 }
 function fail(){
  if(!dialog.open||stage!=='movie')return;
  status('暂时放不出短片。可以重试，或直接读来信。');sync()
 }
 async function resume(){
  if(!dialog.open||stage!=='movie')return;
  const id=++seq;pausedByTab=false;
  try{
   load();
   if(film.error)film.load();
   await film.play();
   if(id===seq&&stage==='movie'){status();sync()}
  }catch(error){
   if(seq!==id||stage!=='movie')return;
   if(error.name==='NotAllowedError')status('点下方播放，或直接读来信。');else fail()
  }
 }
 function movie(){
  enter();state('movie');sheet.replaceChildren();sheet.hidden=true;
  controls.hidden=false;controls.querySelector('button').focus({preventScroll:true});
  dialog.setAttribute('aria-label','湾畔短片 · 小饼给你留座');
  if(url&&!film.error)film.currentTime=0;
  sync();status('');resume()
 }
 function close(restore=true){
  seq++;pausedByTab=false;film.pause();controls.hidden=sheet.hidden=true;status();
  if(url){film.removeAttribute('src');film.load();if(url.startsWith('blob:'))URL.revokeObjectURL(url);url=''}
  sheet.replaceChildren();
  if(dialog.open)dialog.close();
  document.body.classList.remove('watching');
  letter=null;
  if(restore){state('closed');document.querySelector('[data-action="letter"]')?.focus({preventScroll:true})}
 }
 function save(){
  const a=document.createElement('a'),text=CareerLetter.plain(letter);
  a.download='小饼的来信-职业探索手记.txt';
  a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 function request(kind,s,profile){
  letter=CareerLetter.build(s,profile);
  if(kind==='movie')movie();
  else{enter();reveal()}
 }
 dialog.addEventListener('cancel',event=>{
  event.preventDefault();if(stage==='movie')reveal();else close()
 });
 dialog.addEventListener('click',event=>{
  const action=event.target.closest('[data-post]')?.dataset.post;
  if(action==='skip')reveal();
  else if(action==='sound'){film.muted=!film.muted;sync()}
  else if(action==='play'){
   if(film.paused)resume();else{seq++;film.pause()}
  }
 });
 function dispatch(a){
  if(!dialog.open)return false;
  if(a==='post-replay')movie();
  else if(a==='post-talk'&&stage==='letter'){
   bookmark={top:sheet.querySelector('.sheetScroll').scrollTop,folds:[...sheet.querySelectorAll('details')].map(d=>d.open)};
   close();dialog.dispatchEvent(new Event('ask-guide'))
  }
  else if(a==='post-download')save();
  else if(a==='post-close')close();
  return true
 }
 film.addEventListener('ended',()=>{if(stage==='movie')reveal()});
 dialog.addEventListener('keydown',event=>{
  if(stage==='letter'&&event.code==='KeyC'&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.repeat&&!event.isComposing){
   event.preventDefault();event.stopPropagation();dispatch('post-talk')
  }
 });
 film.addEventListener('error',fail);
 for(const event of ['play','pause','volumechange'])film.addEventListener(event,sync);
 document.addEventListener('visibilitychange',()=>{
  if(!dialog.open||stage!=='movie')return;
  if(document.hidden){pausedByTab=!film.paused;if(pausedByTab)film.pause()}
  else if(pausedByTab)resume()
 });
 // No dangling blob, focus trap or orphaned audio when the tab goes away.
 window.addEventListener('pagehide',event=>{if(dialog.open&&!event.persisted)close(false)});
 return {request,dispatch,get active(){return dialog.open}}
};
