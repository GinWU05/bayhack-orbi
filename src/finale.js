// The film is never decoded at the title. Keep the actual final frame, fade in
// paper above it on 'ended' (not a guessed timeout), then release on close.
window.createFinale=function({voiceOff,saved,reduced,depart,settle}){
 const $=id=>document.getElementById(id),dialog=$('post'),film=$('finale'),sheet=$('postSheet');
 const controls=$('movieBar'),play=$('moviePlay'),sound=$('movieSound'),hint=$('filmMessage');
 let url='',letter=null,activeShift=null,activeProfile=null,seq=0,pausedByTab=false,stage='closed',bookmark=null;
 function state(value){
  dialog.removeAttribute('data-dusk');
  dialog.dataset.view=value;stage=value;saved(value)
 }
 function status(text=''){hint.textContent=text;hint.hidden=!text}
 function sync(){
  if(film.paused)dialog.removeAttribute('data-dusk');
  play.textContent=film.paused?'播放':'暂停';
  play.setAttribute('aria-label',play.textContent+'片尾');
  sound.textContent=film.muted?'打开声音':'静音';sound.setAttribute('aria-pressed',String(film.muted))
 }
 function load(){
  if(url)return;
  const bytes=$('finaleBytes')?.textContent.trim();
  if(bytes){
   let buffer;
   if(Uint8Array.fromBase64)buffer=Uint8Array.fromBase64(bytes);
   else{const raw=atob(bytes);buffer=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)buffer[i]=raw.charCodeAt(i)}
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
 let current=0;
 function turn(index,reset=true){
  const panels=sheet.querySelectorAll('.atlasPanel'),tabs=sheet.querySelectorAll('[data-sheet]');
  if(index<0||index>=panels.length)return;
  current=index;
  panels.forEach((panel,i)=>{
   panel.hidden=i!==index;
   tabs[i].setAttribute('aria-pressed',String(i===index))
  });
  sheet.querySelector('.atlasNav').style.setProperty('--tab',index);
  sheet.querySelector('[data-flip="-1"]').disabled=index===0;
  sheet.querySelector('[data-flip="1"]').textContent=index===panels.length-1?'读完了':'下一页　→';
  if(reset)sheet.querySelector('.sheetScroll').scrollTop=0
 }
 function showPower(id,focus=false){
  const row=sheet.querySelector('[data-power="'+id+'"]');
  if(!row)return;
  sheet.querySelectorAll('[data-power]').forEach(el=>el.setAttribute('aria-pressed',String(el===row)));
  sheet.querySelectorAll('.powerNote').forEach(el=>el.hidden=el.id!=='power-'+id);
  if(focus)row.focus({preventScroll:true})
 }
 // The real report sits between the back and front folds. All tracks use the
 // same clock and measured paper size; there is no swap to a second modal.
 let folding=null;
 function unfold(paper,ready){
  const back=sheet.querySelector('.sleeveBack'),lid=sheet.querySelector('.sleeveLid');
  const face=sheet.querySelector('.sleeveFace'),head=paper.querySelector('.letterHead');
  const sx=.93*back.offsetWidth/paper.offsetWidth,sy=.91*back.offsetHeight/paper.offsetHeight;
  const center=(paper.offsetWidth-head.offsetWidth)/2-head.offsetLeft;
  const tracks=[],duration=2740;
  const ease='cubic-bezier(.22,.67,.22,1)',lift='cubic-bezier(.42,0,.3,1)';
  function animate(node,frames){
   const motion=node.animate(frames,{duration,fill:'both'});
   tracks.push(motion);return motion
  }
  function pose(y,r,x=1,h=x){return 'translateY('+y+'vh) rotate('+r+'deg) scale('+x+','+h+')'}
  const arrive=(x=1,h=x)=>[
   {offset:0,opacity:0,transform:pose(13,-6,x*.9,h*.9),easing:ease},
   {offset:.07,opacity:0,transform:pose(11,-5,x*.92,h*.92),easing:ease},
   {offset:.25,opacity:1,transform:pose(4,-2,x,h)},
   {offset:.4,opacity:1,transform:pose(4,-2,x,h),easing:lift}
  ];
  const drift=[...arrive(),{offset:.66,transform:pose(25,1),opacity:1,easing:'ease-in'},
   {offset:.85,transform:pose(63,4),opacity:0},{opacity:0,transform:pose(68,5)}];
  for(const layer of [back,face])animate(layer,drift);
  // At the hinge's edge-on pose the lid passes behind the page.
  animate(lid,drift);
  animate(lid,[{zIndex:6},{offset:.34,zIndex:6},{offset:.35,zIndex:2},{zIndex:2}]);
  animate(lid.firstElementChild,[
   {offset:0,transform:'rotateX(0)'},{offset:.255,transform:'rotateX(0)',easing:lift},
   {offset:.46,transform:'rotateX(180deg)'},{transform:'rotateX(180deg)'}
  ]);
  animate(lid.lastElementChild,[{opacity:1,scale:1},{offset:.19,opacity:1,scale:1,easing:'ease-in'},
   {offset:.28,opacity:0,scale:.45},{opacity:0,scale:.45}]);
  const inside=arrive(sx,sy);
  inside[2].opacity=0;
  inside.splice(3,0,{offset:.286,opacity:1,transform:pose(4,-2,sx,sy)});
  const flight=animate(paper,[...inside,
   {offset:.65,transform:pose(-11,0,sx*1.1,sy*1.1),opacity:1,easing:'cubic-bezier(.34,.06,.18,1)'},
   {opacity:1,transform:pose(0,0)}]);
  const mark='translate('+center+'px,2.2em) scale(1.9)';
  animate(head,[{transform:mark},{offset:.65,transform:mark,easing:lift},{transform:'none'}]);
  for(const node of paper.querySelectorAll('.atlasNav,.backNote,.sheetScroll,footer')){
   animate(node,[{opacity:0},{offset:.72,opacity:0,easing:'ease-out'},{opacity:1}])
  }
  paper.inert=true;sheet.classList.add('unsealing');
  const finish=complete=>{
   if(folding!==finish)return;
   folding=null;flight.onfinish=null;
   tracks.forEach(q=>q.cancel());
   back.remove();lid.remove();face.remove();
   paper.inert=false;sheet.classList.remove('unsealing');
   if(complete)ready()
  };
  folding=finish;flight.onfinish=()=>finish(true)
 }
 function reveal(fromMovie=false){
  if(!dialog.open||stage==='letter')return;
  const animate=fromMovie&&!reduced();
  const visible=dialog.dataset.flow==='playing'&&film.readyState>=2;
  seq++;pausedByTab=false;film.pause();controls.hidden=true;status();state('letter');
  dialog.dataset.flow=visible?'frame':'paper';
  dialog.setAttribute('aria-label','小饼的职业来信');
  const sleeve='<div class="sleeve sleeveBack" aria-hidden="true"></div>'+
   '<div class="sleeve sleeveLid" aria-hidden="true"><div class="flap"></div><div class="wax">湾</div></div>'+
   '<div class="sleeve sleeveFace" aria-hidden="true"><div class="fold"></div></div>';
  sheet.innerHTML=(animate?sleeve:'')+Stationery.report(letter);
  sheet.classList.toggle('continued',!animate);
  sheet.hidden=false;
  sheet.querySelector('[data-avatar]').src=OrbiLooks.src;
  PairVisit.refresh();
  const page=sheet.querySelector('.sheetScroll');
  turn(bookmark?.index||0);
  if(bookmark){
   sheet.querySelectorAll('details').forEach((d,i)=>d.open=!!bookmark.folds[i]);
   showPower(bookmark.power);page.scrollTop=bookmark.top;bookmark=null
  }else if(fromMovie&&!film.muted)foley('paper');
  const focus=()=>page.focus({preventScroll:true});
  if(animate)unfold(sheet.querySelector('.reportPage'),focus);
  else focus()
 }
 function fail(){
  if(!dialog.open||stage!=='movie')return;
  if(dialog.dataset.flow==='glide')return;
  status('点播放重试，或直接读来信。');sync()
 }
 async function resume(){
  if(!dialog.open||stage!=='movie')return;
  const id=++seq;pausedByTab=false;
  try{
   load();
   if(film.error)film.load();
   await film.play();
   if(id!==seq||stage!=='movie')return;
   // play() resolves when a decoded frame is ready. Keep the bay visible until then.
   dialog.dataset.flow='playing';status();sync()
  }catch(error){
   if(seq!==id||stage!=='movie')return;
   if(error.name==='NotAllowedError')status('点播放开始短片。');else fail()
  }
 }
 function movie(glide=false){
  folding?.(false);
  const id=++seq;
  enter();state('movie');sheet.replaceChildren();sheet.hidden=true;
  dialog.setAttribute('aria-label','湾畔短片 · 小饼给你留座');
  dialog.dataset.flow=glide?'glide':'waiting';controls.hidden=glide;
  if(url&&!film.error)film.currentTime=0;
  sync();status();
  function start(){
   if(id!==seq||stage!=='movie'||!dialog.open)return;
   dialog.dataset.flow='waiting';controls.hidden=false;
   play.focus({preventScroll:true});
   if(document.hidden){pausedByTab=true;return}
   resume()
  }
  if(glide){
   depart(start);
   // Prepare the film under the camera move without advancing its first frame.
   try{load();film.load()}catch{ /* resume handles the visible retry state */ }
  }else start()
 }
 function close(restore=true){
  seq++;pausedByTab=false;folding?.(false);film.pause();controls.hidden=sheet.hidden=true;status();
  if(url){film.removeAttribute('src');film.load();if(url.startsWith('blob:'))URL.revokeObjectURL(url);url=''}
  PairVisit.close();sheet.replaceChildren();settle();
  if(dialog.open)dialog.close();
  document.body.classList.remove('watching');
  letter=null;activeShift=null;activeProfile=null;
  if(restore){state('closed');document.querySelector('[data-action="letter"]')?.focus({preventScroll:true})}
 }
 function save(){
  const a=document.createElement('a'),text=CareerLetter.plain(letter);
  a.download='小饼的来信-职业探索手记.txt';
  a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 function request(kind,s,profile,glide=false,archive=false){
  activeShift=s;activeProfile=profile;
  PairVisit.start(s,profile,archive);
  letter=CareerLetter.build(s,profile);letter.archive=archive;
  if(kind==='movie')movie(glide);
  else{enter();reveal()}
 }
 dialog.addEventListener('cancel',event=>{
  event.preventDefault();if(stage==='movie')reveal(true);else close()
 });
 dialog.addEventListener('click',event=>{
  if(stage==='letter'){
   const moreMenu=sheet.querySelector('.letterMore');
   if(moreMenu?.open&&(!moreMenu.contains(event.target)||event.target.closest('.moreItem')))moreMenu.open=false;
   const to=event.target.closest('[data-sheet]'),by=event.target.closest('[data-flip]');
   const trait=event.target.closest('[data-trait]'),row=event.target.closest('[data-power]');
   if(trait){turn(2);showPower(trait.dataset.trait,true)}
   if(row)showPower(row.dataset.power);
   if(to)turn(+to.dataset.sheet);
   if(by){const n=current+Number(by.dataset.flip);if(n===4)close();else turn(n)}
   return
  }
  const action=event.target.closest('[data-post]')?.dataset.post;
  if(action==='skip')reveal(true);
  else if(action==='sound'){film.muted=!film.muted;sync()}
  else if(action==='play'){
   if(film.paused)resume();else{seq++;film.pause()}
  }
 });
 function dispatch(a){
  if(!dialog.open)return false;
  if(a==='post-visit'||a==='post-talk'&&letter?.archive){if(stage==='letter'){folding?.(true);PairVisit.open()}}
  else if(a==='post-replay')movie();
  else if(a==='post-talk'&&stage==='letter'){
   bookmark={index:current,power:sheet.querySelector('[data-power][aria-pressed=true]').dataset.power,top:sheet.querySelector('.sheetScroll').scrollTop,folds:[...sheet.querySelectorAll('details')].map(d=>d.open)};
   close();dialog.dispatchEvent(new Event('ask-guide'))
  }
  else if(a==='post-download')save();
  else if((a==='post-job-intel'||a==='post-eigenflux')&&stage==='letter'&&activeShift){
   const chosen=(key,axis)=>{
    const anchor=activeShift.survey?.[key];
    const row=activeShift.path.find(r=>activeShift.track==='L'?anchor==='S'+Number(r.id.slice(1)):r.answer.feel?.[axis]===2);
    return row?ROTATION.scenes[row.id].short:''
   };
   const againText=chosen('anchor_favorite',4),tiringText=chosen('anchor_drain',1);
   const trackLabel=activeShift.track==='M'?'并购律师线（非诉讼方向体验）':'诉讼律师线（争议解决方向体验）';
   const searchPrompt=[activeProfile?.goal,activeProfile?.interest].filter(Boolean).join(' / ');
   if(a==='post-job-intel'){
    const careerContext=[trackLabel,againText?'再试意愿：'+againText:''].filter(Boolean).join(' · ');
    window.orbiJobIntel?.open({track:activeShift.track,careerContext})
   }else window.orbiEigenFlux?.open({track:activeShift.track,againText,tiringText,supportText:'',searchPrompt});
  }
  else if(a==='post-close')close();
  return true
 }
 film.addEventListener('timeupdate',()=>{
  if(stage==='movie')dialog.toggleAttribute('data-dusk',!film.paused&&film.duration-film.currentTime<.95)
 });
 film.addEventListener('ended',()=>{if(stage==='movie')reveal(true)});
 dialog.addEventListener('keydown',event=>{
  if(stage==='letter'&&['ArrowUp','ArrowDown'].includes(event.key)&&event.target.matches('[data-power]')){
   const rows=[...sheet.querySelectorAll('[data-power]')],delta=event.key==='ArrowUp'?-1:1;
   event.preventDefault();showPower(rows[(rows.indexOf(event.target)+delta+rows.length)%rows.length].dataset.power,true);return
  }
  if(stage==='letter'&&['ArrowLeft','ArrowRight'].includes(event.key)&&!event.altKey&&!event.ctrlKey&&!event.metaKey){
   event.preventDefault();event.stopPropagation();folding?.(true);turn(current+(event.key==='ArrowRight'?1:-1));
   sheet.querySelector('[data-sheet="'+current+'"]').focus({preventScroll:true});return
  }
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
 function update(s,profile,archive){
  if(!dialog.open||stage!=='letter')return;
  activeShift=s;activeProfile=profile;
  letter=CareerLetter.build(s,profile);letter.archive=archive;
  sheet.innerHTML=Stationery.report(letter);
  sheet.querySelector('[data-avatar]').src=OrbiLooks.src;
  turn(0);sheet.querySelector('.sheetScroll').focus({preventScroll:true})
 }
 return {request,dispatch,update,leave(){bookmark=null;if(dialog.open)close()},get active(){return dialog.open},
  get covered(){return dialog.open&&(stage==='letter'||dialog.dataset.flow==='playing'&&film.currentTime>1)}}
};
