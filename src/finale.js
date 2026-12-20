// The film is never decoded at the title. Keep the actual final frame, fade in
// paper above it on 'ended' (not a guessed timeout), then release on close.
window.createFinale=function({returnToPhone,voiceOff,saved,reduced,depart,settle}){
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
 let current=0,departing=false;
 const easePage='cubic-bezier(.22,.73,.2,1)';
 const turns=new WeakMap();
 // Interrupted turns start from the actual in-flight pixels, not from a fresh opacity of 1.
 function exchange(box,items,next,direction,reset,animate){
  const current=Array.from(items).find(el=>!el.hidden&&!el.inert);
  if(current===next)return;
  const smooth=animate&&current?.offsetWidth&&!reduced();
  const start=reset?0:box.scrollTop;
  function pose(el){
   const css=getComputedStyle(el);
   return {opacity:css.opacity,transform:css.transform}
  }
  function release(el,hide){
   turns.get(el)?.cancel();turns.delete(el);
   el.hidden=hide;el.inert=false;el.removeAttribute('style')
  }
  if(!smooth){
   items.forEach(el=>release(el,el!==next));box.scrollTop=start;return
  }
  const distance=direction*24;
  const from=pose(current);
  const to=next.inert?pose(next):{opacity:0,transform:'translateX('+distance+'px)'};
  const x=current.offsetLeft,y=current.offsetTop-box.scrollTop+start,w=current.offsetWidth,h=current.offsetHeight;
  turns.get(current)?.cancel();
  current.inert=true;
  Object.assign(current.style,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',pointerEvents:'none'});
  release(next,false);
  box.scrollTop=start;
  const exit=current.animate([from,{opacity:0,transform:'translateX('+(-distance)+'px)'}],
   {duration:265,easing:'ease-in-out',fill:'forwards'});
  const enter=next.animate([to,{opacity:1,transform:'none'}],
   {duration:430,delay:55,easing:easePage,fill:'backwards'});
  turns.set(current,exit);turns.set(next,enter);
  exit.onfinish=()=>{if(turns.get(current)===exit)release(current,true)};
  enter.onfinish=()=>{if(turns.get(next)===enter)turns.delete(next)}
 }
 function turn(index,reset=true){
  const panels=sheet.querySelectorAll('.atlasPanel'),tabs=sheet.querySelectorAll('[data-sheet]');
  if(index<0||index>=panels.length)return;
  const paper=sheet.querySelector('.reportPage'),scroll=sheet.querySelector('.sheetScroll');
  const initial=!paper.hasAttribute('data-chapter');
  if(initial)Stationery.drawCharts(paper);
  paper.dataset.chapter=index;
  exchange(scroll,panels,panels[index],index>=current?1:-1,reset,!initial);
  current=index;
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)));
  sheet.querySelector('.atlasNav').style.setProperty('--tab',index);
  sheet.querySelector('[data-flip="-1"]').disabled=index===0;
  sheet.querySelector('[data-flip="1"]').setAttribute('aria-label',index===panels.length-1?'读完了':'下一页')
 }
 function showPower(id,focus=false){
  const row=sheet.querySelector('[data-power="'+id+'"]');
  if(!row)return;
  const choices=[...sheet.querySelectorAll('[data-power]')];
  const direction=choices.indexOf(row)-choices.findIndex(el=>el.getAttribute('aria-pressed')==='true');
  choices.forEach(el=>el.setAttribute('aria-pressed',String(el===row)));
  sheet.querySelectorAll('[data-mark]').forEach(mark=>mark.classList.toggle('selected',mark.dataset.mark===id));
  const box=sheet.querySelector('.powerNotes');
  exchange(box,box.querySelectorAll('.powerNote'),box.querySelector('#power-'+id),Math.sign(direction),true,direction!==0);
  if(focus)row.focus({preventScroll:true})
 }
 // All three envelope layers and the actual readable sheet share one timeline.
 // When the flap is edge-on it moves behind the sheet; the pocket stays in front.
 let folding=null;
 function unfold(paper,ready){
  const back=sheet.querySelector('.sleeveBack'),lid=sheet.querySelector('.sleeveLid');
  const face=sheet.querySelector('.sleeveFace'),head=paper.querySelector('.letterHead');
  const sx=.94*back.offsetWidth/paper.offsetWidth,sy=.91*back.offsetHeight/paper.offsetHeight;
  const dx=(paper.offsetWidth-head.offsetWidth)/2-head.offsetLeft;
  const duration=3020,tracks=[];
  const settle='cubic-bezier(.2,.76,.2,1)',pull='cubic-bezier(.55,.02,.3,1)';
  const pose=(y,a,x=1,h=x)=>'translateY('+y+'vh) rotate('+a+'deg) scale('+x+','+h+')';
  function key(offset,transform,opacity=1,easing='linear'){return {offset,transform,opacity,easing}}
  function run(node,frames){
   const motion=node.animate(frames,{duration,fill:'both'});
   tracks.push(motion);return motion
  }
  const drift=[
   key(0,pose(17,-8,.79),0),key(.04,pose(15,-7,.83),0,settle),
   key(.24,pose(3,-2.3,1.02),1,'ease-in-out'),key(.345,pose(4,-1.6),1,settle),
   key(.46,pose(6,0),1,'cubic-bezier(.58,0,.62,.62)'),
   key(.7,pose(46,1.7,.99)),key(.865,pose(83,3.7,.94),0),key(1,pose(88,4,.94),0)
  ];
  for(const layer of [back,lid,face])run(layer,drift);
  run(lid,[{zIndex:6},{offset:.397,zIndex:6},{offset:.398,zIndex:2},{zIndex:2}]);
  run(lid.firstElementChild,[
   key(0,'rotateX(0deg)'),key(.30,'rotateX(0deg)',1,'ease-in-out'),
   key(.495,'rotateX(179deg)',1,settle),key(.60,'rotateX(168deg)'),key(1,'rotateX(168deg)')
  ]);
  run(lid.lastElementChild,[
   key(0,'scale(1)'),key(.235,'scale(1)',1,'ease-in-out'),
   key(.276,'translateY(-6%) scale(1.13) rotate(-5deg)',1,'ease-in'),
   key(.36,'translateY(61%) scale(.89) rotate(16deg)',0),key(1,'scale(.89)',0)
  ]);
  const flight=run(paper,[
   key(0,pose(4,-1,sx,sy),0),key(.315,pose(4,-1,sx,sy),0,'ease-out'),
   key(.38,pose(4,-.5,sx,sy),1,pull),
   key(.682,pose(-12.2,-.6,sx*1.08,sy*1.08),1,'cubic-bezier(.38,.03,.2,1)'),
   key(1,pose(0,0))
  ]);
  const mark='translate('+dx+'px,2.7em) scale(1.6)';
  run(head,[{transform:mark},{offset:.675,transform:mark,easing:pull},{offset:.97,transform:'none'},{transform:'none'}]);
  for(const node of paper.querySelectorAll('.atlasNav,.backNote,.sheetScroll,footer')){
   run(node,[{opacity:0},{offset:.778,opacity:0,easing:'ease-out'},{offset:.99,opacity:1},{opacity:1}])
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
  finish.hurry=()=>tracks.forEach(q=>q.updatePlaybackRate(3));
  folding=finish;flight.onfinish=()=>finish(true)
 }
 function reveal(fromMovie=false){
  if(!dialog.open||stage==='letter')return;
  const animate=!bookmark&&!reduced();
  const visible=dialog.dataset.flow==='playing'&&film.readyState>=2;
  seq++;pausedByTab=false;film.pause();controls.hidden=true;status();state('letter');
  dialog.dataset.flow=visible?'frame':'paper';
  dialog.setAttribute('aria-label','小饼的职业来信');
  const sleeve='<div class="sleeve sleeveBack" aria-hidden="true"></div>'+
   '<div class="sleeve sleeveLid" aria-hidden="true"><div class="flap"></div><div class="reportSeal"></div></div>'+
   '<div class="sleeve sleeveFace" aria-hidden="true"><b>'+RotationUI.e(letter.salut)+'</b></div>';
  sheet.innerHTML=(animate?sleeve:'')+Stationery.report(letter);
  sheet.classList.toggle('continued',!animate);
  if(!fromMovie&&!reduced())dialog.animate([{opacity:0},{opacity:1}],{duration:430,easing:easePage});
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
 function dismiss(then){
  if(departing)return;
  if(reduced()||stage!=='letter'){close();then?.();return}
  departing=true;
  document.body.classList.remove('watching');
  const hide=dialog.animate([{opacity:1},{opacity:0}],{duration:365,easing:'ease-in-out'});
  sheet.animate([{transform:'none'},{transform:'translateY(13px) scale(.985)'}],{duration:365,easing:easePage});
  hide.onfinish=()=>{if(departing){close();then?.()}}
 }
 function close(restore=true){
  departing=false;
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
  event.preventDefault();if(stage==='movie')reveal(true);else dismiss()
 });
 // Follow the fold as the paper grows. A manual scroll or page turn takes priority.
 function revealFold({currentTarget:fold}){
  if(!fold.open||!fold.isConnected)return;
  const page=fold.closest('.sheetScroll'),start=page.scrollTop;
  let first,previous=start;
  function follow(now){
   if(!fold.isConnected||!fold.open||fold.closest('[inert],[hidden]')||Math.abs(page.scrollTop-previous)>1)return;
   first??=now;
   const t=reduced()?1:Math.min(1,(now-first)/620);
   const frame=page.getBoundingClientRect(),area=fold.getBoundingClientRect();
   const gap=Math.min(area.bottom-frame.bottom+12,area.top-frame.top-12);
   const target=start+(previous-start+gap)*t*t*(3-2*t);
   if(target>previous)page.scrollTop=target;
   previous=page.scrollTop;
   if(t<1)requestAnimationFrame(follow)
  }
  requestAnimationFrame(follow)
 }
 dialog.addEventListener('click',event=>{
  if(stage==='letter'){
   if(folding){folding.hurry();return}
   const summary=event.target.closest('.atlasPanel summary');
   if(summary&&!summary.parentElement.open)summary.parentElement.addEventListener('toggle',revealFold,{once:true});
   const moreMenu=sheet.querySelector('.letterMore');
   if(moreMenu?.open&&(!moreMenu.contains(event.target)||event.target.closest('.moreItem')))moreMenu.open=false;
   const to=event.target.closest('[data-sheet]'),by=event.target.closest('[data-flip]');
   const trait=event.target.closest('[data-trait]'),row=event.target.closest('[data-power]');
   if(trait){turn(2);showPower(trait.dataset.trait,true)}
   if(row)showPower(row.dataset.power);
   if(to)turn(+to.dataset.sheet);
   if(by){const n=current+Number(by.dataset.flip);if(n===4)dismiss();else turn(n)}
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
  if(departing)return true;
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
    window.orbiJobIntel?.open({track:activeShift.track,careerContext,
     onPhone:letter.archive?null:(reopen,count)=>{
      const go=()=>returnToPhone(reopen,count);
      if(dialog.open)dismiss(go);else go()
     }})
   }else window.orbiJobIntel?.open({broadcast:true,track:activeShift.track,againText,tiringText,query:searchPrompt});
  }
  else if(a==='post-close')dismiss();
  return true
 }
 film.addEventListener('timeupdate',()=>{
  if(stage==='movie')dialog.toggleAttribute('data-dusk',!film.paused&&film.duration-film.currentTime<.95)
 });
 film.addEventListener('ended',()=>{if(stage==='movie')reveal(true)});
 dialog.addEventListener('keydown',event=>{
  if(departing)return;
  if(folding&&(event.key==='Enter'||event.key===' ')){
   event.preventDefault();folding.hurry();return
  }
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
  folding?.(false);
  activeShift=s;activeProfile=profile;
  letter=CareerLetter.build(s,profile);letter.archive=archive;
  sheet.innerHTML=Stationery.report(letter);
  sheet.querySelector('[data-avatar]').src=OrbiLooks.src;
  turn(0);sheet.querySelector('.sheetScroll').focus({preventScroll:true})
 }
 return {request,dispatch,update,leave(){bookmark=null;if(dialog.open)close()},get active(){return dialog.open},
  get covered(){return dialog.open&&(stage==='letter'||dialog.dataset.flow==='playing'&&film.currentTime>1)}}
};
