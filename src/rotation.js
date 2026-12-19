// Single live route: title → home → street → firm → street → home.
// Keep navigation, the camera and the paper tray subordinate to the same shift.
(async function(){
 'use strict';
 const $=id=>document.getElementById(id),body=document.body,R=RotationCore,U=RotationUI;
 const {cast,tracks,scenes}=ROTATION,{cases}=ROTATION_TEXT;
 const drawer=$('drawer'),dialog=$('logbook'),action=$('nextAction'),subtitle=$('subtitle');
 const pins=$('pins'),more=$('showMore');
 let agent,browsing=false;
 let s=null,walker,api,menu=true,papers=null,timer=0,activeView='',lastSet='',lastCue='',routeTarget='',currentClock='';
 let pressTime=0,saveTimer=0,readingPlace=null;
 function toast(str,kind=''){
  $('toast').dataset.kind=kind;
  clearTimeout(timer);$('toast').textContent=str;$('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,2950)
 }
 window.feedback=toast;
 const save=RotationSave.open(toast);
 let undoPoint=null,activeDraft=null,at=0,walkPage=null;
 const timePanel=$('dayLine'),travelTools=$('travelTools');
 // Keep the real controls in the active dialog, never behind its backdrop.
 function placeTools(){
  const parent=!menu&&dialog.open?dialog:!menu&&$('post').open?$('post'):$('utilities');
  if(travelTools.parentNode!==parent)parent.prepend(travelTools)
 }
 const modalChange=new MutationObserver(placeTools);
 for(const el of [dialog,$('post')])modalChange.observe(el,{attributes:true,attributeFilter:['open']});
 let bubbleKey='',dismissed='',fromLetter=false;
 const intro=OpeningCard.create({overlay,notify:toast,agent:()=>agent,beforeWork:()=>!!s&&!menu&&!s.track,
  refresh(){if(!menu&&s&&!s.walk){view(true);bubbleKey='';sayTip()}}});
 const recorder=createIntroRecorder({
  agent:()=>agent,profile:intro,atTitle:()=>menu,
  home(){if(!menu)presentTitle()},
  wake(){if(menu)entryGate.cover(recorder.active);api?.wake()},
  prepareLive(data){
   if(menu)begin(false,true);
   if(data)intro.commit(data)
  },
  play(data){
   if(!walker){deferredStart={data};$('sceneWarm').hidden=false;return}
   startAfterIntro(data)
  }
 });
 let deferredStart=null;
 function startAfterIntro(data){
   if(menu)begin(false,true);
   if(data)intro.commit(data);
   $('homeMemo').textContent=recorder.hasAudio?'回听录音':'开场录音';
   hud();api.wake()
 }
 function openRoom(){
  if(dialog.open)dialog.close();
  closeClock();entryVoice.cancel();
  if(menu){
   recorder.clear();
   recorder.open(entryVoice.enabled,true);
   return
  }
  recorder.open()
 }
 const ending=createFinale({
  voiceOff(){entryVoice.cancel();PairVoice.stop();if(browsing)return;futurePort.cancel();roomSound('');api.enable(false);walker.stop()},
  saved(value){
   if(browsing){
    if(value==='closed'){browsing=false;entryGate.cover(false);$('archiveButton').focus({preventScroll:true})}
    return
   }
   s.post=value;remember(true)
  },
  reduced:()=>entryGate.reduced(),
  depart(onArrive){api.go('outlook',false,{ms:2100,onArrive})},
  settle(){if(!browsing&&api?.mode==='outlook')api.go('journal',true)}
 });
 try{body.classList.toggle('noCoach',sessionStorage.getItem('orbi.noCoach')==='1')}catch{}
 // Time spent reading another document, consulting the pet or leaving the tab
 // must not be confused with the first decision's active thinking time.
 function dwell(stop=false){
  const now=performance.now();
  if(activeDraft)activeDraft.elapsed=Math.min(3600000,activeDraft.elapsed+Math.max(0,Math.round(now-at)));
  at=now;activeDraft=null;
  if(!stop&&!menu&&s?.stage==='play'&&s.mode==='task'&&!s.view&&!s.walk&&!s.first&&
    !document.hidden&&!dialog.open&&timePanel.hidden&&!agent?.open&&!ending.active)activeDraft=s.draft
 }
 document.addEventListener('visibilitychange',()=>{dwell();if(document.hidden)remember(true)});
 window.addEventListener('pagehide',()=>{dwell(true);remember(true)});
 function remember(flush=false){
  if(!s||menu)return;
  if(s.walk&&walker)s.pose={...walker.pose};
  save.mark(s,flush)
 }
 function overlay(html){
  PairVoice.stop();closeClock();dwell(true);
  if(dialog.contains(travelTools))$('utilities').prepend(travelTools);
  dialog.innerHTML='<button class="x" aria-label="关闭" data-action="close">×</button>'+html;
  if(!dialog.open){
   if(s?.walk)walker?.stop();
   dialog.showModal()
  }
  placeTools();dialog.scrollTop=0
 }
 dialog.addEventListener('close',()=>{
  placeTools();
  if(!dialog.open&&!menu&&s?.walk&&!agent?.open)walker?.resume();
  if(!menu){api?.wake();$('homeMemo').textContent=recorder.hasAudio?'回听录音':'开场录音'}
  dwell();scrolling()
 });
 function closeClock(){
  if(timePanel.hidden)return;
  timePanel.close();timePanel.hidden=true;$('clockBand').setAttribute('aria-expanded','false');
  if(!menu&&s?.walk&&!dialog.open&&!agent?.open)walker.resume();
  dwell()
 }
 function toggleClock(){
  if(!timePanel.hidden){closeClock();return}
  if(dialog.open||ending.active||agent?.open||menu)return;
  PairVoice.stop();dwell(true);walker.stop();$('toast').hidden=true;
  timePanel.innerHTML=Stationery.timeline(s);
  timePanel.hidden=false;timePanel.showModal();$('clockBand').setAttribute('aria-expanded','true');
 }
 timePanel.addEventListener('cancel',ev=>{ev.preventDefault();closeClock()});
 timePanel.addEventListener('click',ev=>{
  if(!ev.target.closest('button'))closeClock()
 });
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()
 });
 function download(){
  if(!s?.track)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',R.report(s)],{type:'text/plain;charset=utf-8'}));
  a.download='湾畔律所-'+tracks[s.track].title+'-见习手记.txt';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 function confirmation(record=false){
  overlay('<h2 id="bookTitle">从早晨重新开始？</h2>'+U.para('重新开始会替换这次进度。'+(s?.track?'想保留这组经历，可以先下载手记。':''))+
   U.bar(s?.track?U.btn('save','下载手记'):'',U.btn('close','先不重开'),U.primary(record?'memo':'new','重新开始')))
 }
 const homePose={x:-6.84,z:-2.375,yaw:0,pitch:-.31},officePose={x:6.84,z:-1.117,yaw:0,pitch:-.328};
 const atHome=()=>['morning','mail','night','reflect','journal','homebound'].includes(s.stage);
 function dismiss(){
  window.PairVoice?.stop();
  fromLetter=false;closeClock();
  if(agent?.open)agent.close();
  ending.leave();
  if(dialog.open)dialog.close()
  placeTools()
 }
 function presentTitle(){
  dismiss();if(!recorder.active)recorder.clear();
  dwell(true);undoPoint=null;walkPage=null;routeTarget='';
  window.entryVoice.cancel();$('guideDock').hidden=$('companion').hidden=true;
  remember(true);menu=true;walker.leave();api.enable(false);api.cast.place(null);
  body.classList.remove('travelling','exploring','introReady');roomSound('');
  futurePort.cancel();clearTimeout(saveTimer);activeView=lastSet=lastCue='';
  body.dataset.phase='launch';body.dataset.stage=body.dataset.node=body.dataset.view=body.dataset.mode=body.dataset.track='';
  body.dataset.diary='closed';$('guideLine').textContent='';$('coachArrow').style.display='none';
  for(const name of ['shiftTop','leave','returnBay','historyButton','tips','deskHint','nextAction','subtitle','drawer','toast','pins','showMore'])$(name).hidden=true;
  $('launch').hidden=false;cinema.menu();
  updateContinue();
  api.go('dawn',true)
 }
 function updateContinue(){
  const c=save.current;
  $('continueStart').hidden=!c;$('continueStart').querySelector('span').textContent=c?((tracks[c.track]?.group||'湾畔')+' · '+U.title(c)):'';
 }
 function begin(restore=false,recorded=false){
  if(dialog.open)dialog.close();
  s=restore&&save.current?save.current:R.fresh();menu=false;readingPlace=null;
  undoPoint=null;intro.reset(restore);walkPage=null;
  if(!restore&&!recorded)recorder.clear();
  if(!restore)agent.startFresh();
  $('launch').hidden=true;cinema.leave();$('guideDock').hidden=$('companion').hidden=false;
  bubbleKey=dismissed='';fromLetter=false;
  for(const name of ['shiftTop','returnBay','tips'])$(name).hidden=false;
  window.LESSON.id=tracks[s.track]?.id||'ORBIT';
  const pose=s.walk&&walker.valid(s.pose)?s.pose:atHome()?homePose:officePose;
  walker.relocate(pose);orbi.expression();api.enable(false);
  api.packKeys(!atHome()&&s.stage!=='homebound');
  if(s.stage!=='morning')chime(645);
  if(s.walk||['outbound','homebound'].includes(s.stage)){
   const travel=['outbound','homebound'].includes(s.stage);
   roam(travel&&!s.stop&&!s.free)
  }else draw(true);
  if(s.post==='movie'||s.post==='letter')ending.request(s.post,s,intro.confirmed);
  else if(!restore&&!recorded)agent.enter()
 }
 function setTime(value){
  if(currentClock===value)return;
  currentClock=value;$('homeTime').textContent=value;
  body.dataset.sky=value>='19:10'?'night':value>='17:00'?'sunset':value<'09:00'?'morning':'day';
  api.offer.setTime(value);api.shiftTime(...value.split(':').map(Number));api.wake()
 }
 function hud(){
  const cue=s.stage==='play'?R.scene(s):null;
  let place=cue?.place||(atHome()?'我的家 · 窗边':'湾畔律所 · 会谈室');
  let day=cue?.day||({morning:'周一 · 出门前',mail:'周一 · 出门前',desk:'周一 · 轮岗报到',
   leave:s.track==='L'?'结案当晚 · 下班':'项目当日 · 下班',night:'回家后 · 小饼来电',reflect:'个人复盘',journal:'见习手记'})[s.stage];
  if(s.walk){
   place=walker.area==='lobby'?'湾畔律所':walker.area==='study'?'我的家':walker.pose.z< -7?'望海栈桥':'湾畔街区';
   day=s.stage==='outbound'?'上班途中':s.stage==='homebound'?'下班途中':'自由走动'
  }
  $('where').textContent=place;$('when').textContent=day||'湾畔';
  $('historyButton').hidden=!s.track;
  $('leave').hidden=false;
  $('leave').textContent=s.free?(s.stage==='play'&&!atHome()?'回到工作':s.stage==='desk'?'回到工位':s.stage==='outbound'?'去报到':s.stage==='homebound'?'回家':'回到现场'):'自由活动';
  $('leave').title=$('leave').textContent+' · G';
  $('undoJump').hidden=!undoPoint;
  $('homeMemo').hidden=s.walk||!['morning','mail'].includes(s.stage)||agent?.inCall===true;
  $('homeMemo').textContent=recorder.hasAudio?'回听录音':'开场录音';
  setTime(U.time(s));intro.updated()
 }
 function updateWalk(){
  if(!s||menu||!s.walk)return;
  s.pose={...walker.pose};remember();
  const area=walker.area==='lobby'?'湾畔律所':walker.area==='study'?'我的家':walker.pose.z< -7?'望海栈桥':'湾畔街区';
  if($('where').textContent!==area)$('where').textContent=area;
  if(s.free||s.stage!=='outbound'&&s.stage!=='homebound')return;
  // Clock advances with the crossing, never with real time spent reading or pausing.
  const going=s.stage==='outbound';
  const f=THREE.MathUtils.clamp((going?walker.pose.x:-walker.pose.x)/13.68+.5,0,1);
  const minutes=(going?526:s.track==='L'?1250:1200)+Math.floor(f*4);
  const value=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  if(value>currentClock)setTime(value)
 }
 function stopWalking(){
  walker.leave();s.walk=false;s.free=false;s.pose=null;s.stop=false;routeTarget='';
  body.classList.remove('travelling','exploring')
 }
 function landed(site,instant=false){
  if(menu||!s.walk||dialog.open)return;
  if(s.free&&site!=='pier'){
   if(site==='home'&&!atHome()){toast('工作已暂停。想继续，点「回到工作」。');return}
   if(site==='sit'&&['morning','mail'].includes(s.stage)){stopWalking();s.view='';s.stage='desk';api.packKeys(true);draw(true);return}
   return resumeScene()
  }
  if(site==='pier'){bayTone(true);orbi.react(false,true);toast('海风刚刚好。');return}
  const home=site==='home';
  if(home!==atHome()&&!(s.stage==='outbound'&&home)){
   toast(atHome()?'先回左边的家，窗边有你的消息。':'工作还在律所。点下方“回到律所”就能继续。');
   return
  }
  stopWalking();
  if(home){
   if(s.stage==='homebound')s.stage='night';
   else if(s.stage==='outbound'||s.stage==='mail')s.stage='morning';
   api.packKeys(false)
  }else if(s.stage==='outbound')s.stage='desk';
  if(!home&&s.stage==='desk')chime(698);
  draw(instant)
 }
 function guide(){
  const home=atHome(),site=home?'home':'sit';
  routeTarget=site;s.stop=false;body.classList.add('travelling');
  walker.guide(home?1:3,()=>{
   if(!menu&&s.walk&&routeTarget===site&&walker.nearby===site)landed(site)
  });
  updateWalk();remember()
 }
 function jump(){
  const home=atHome();walker.relocate(home?homePose:officePose);landed(home?'home':'sit',true)
 }
 function resumeScene(){
  if(!s?.walk)return;
  if(['outbound','homebound'].includes(s.stage)){
   s.free=false;body.classList.remove('exploring');jump();return
  }
  stopWalking();walker.relocate(atHome()?homePose:officePose);draw(true);
  if(walkPage?.draft===s.draft&&walkPage.view===s.view){
   const folds=drawer.querySelectorAll('details');
   for(const i of walkPage.folds)if(folds[i])folds[i].open=true;
   drawer.scrollTop=walkPage.top;scrolling()
  }
  walkPage=null
 }
 function explore(spot){
  dismiss();clearTimeout(saveTimer);
  if(s.free&&!spot)return resumeScene();
  if(!s.walk){
   walkPage={draft:s.draft,view:s.view,top:drawer.scrollTop,folds:[...drawer.querySelectorAll('details')].flatMap((d,i)=>d.open?[i]:[])};
   walker.relocate(atHome()?homePose:officePose)
  }
  s.free=true;routeTarget='';roam(false);
  if(spot)walker.place(spot)
 }
 function roam(auto=false){
  PairVoice.stop();
  dwell(true);$('coachArrow').style.display='none';
  s.walk=true;s.stop=!auto;activeView=lastSet=lastCue='';
  body.classList.toggle('exploring',!!s.free);body.classList.remove('travelling');
  $('zones').querySelector('[data-zone="2"]').lastChild.textContent=s.free?'街道':'街区';
  $('zones').querySelector('[data-zone="3"]').lastChild.textContent=s.free?'办公室':'律所';
  $('zones').setAttribute('aria-label',s.free?'直接前往':'小饼带路');
  body.dataset.phase='roam';body.dataset.stage=s.stage;body.dataset.view='';
  body.dataset.node=cases[s.id]?s.id:'';body.dataset.track=s.track;body.dataset.mode=s.mode;
  subtitle.hidden=drawer.hidden=pins.hidden=more.hidden=$('deskHint').hidden=true;action.hidden=false;
  $('toast').hidden=true;
  const current=s.free?{id:'desk',speaker:'guide',set:'office'}:s.stage==='play'?R.scene(s):s.stage==='desk'?{id:'desk',speaker:'guide',set:'office'}:null;
  api.cast.place(current,'roam');api.enable(false);
  const dest=atHome()?'家':'律所';
  action.hidden=!!s.free;
  action.innerHTML=s.free?'':U.btn('guide',s.stage==='outbound'?'带我去律所':'带我回'+dest,'quiet walkAgain')+U.btn('jump','直接到'+dest+'　›','fast');
  roomSound('street');sayTip();
  walker.show();hud();updateWalk();$('walkHelp').hidden=true;
  if(auto){
   if(api.reduced()){jump();return}
   guide()
  }
  remember(true)
 }
 function controls(){
  const home=atHome();
  pins.hidden=true;
  if(s.stage==='morning'||s.stage==='night'){
   const night=s.stage==='night';
   action.hidden=false;action.innerHTML=U.primary('phone',night?'接听小饼的来电':'拆开实习 Offer');
   if(!night)action.innerHTML+=U.btn('curtain',api.gestures.label('study'),'quiet');
   $('deskHint').hidden=false;
   $('deskHint').querySelector('span').textContent=night?'小饼 · 来电':'叮！收到一封 Offer';
   return
  }
  $('deskHint').hidden=true;
  if(s.stage==='desk'){
   action.hidden=false;
   action.innerHTML=s.view?U.btn('back','回到同事面前','tool'):U.btn('open:work','摊开两份工作夹','tool');
   return
  }
  if(s.view==='work'){
   pins.innerHTML=['client','chat','contract','bank','report'].map((key,i)=>
    '<button id="pin-'+key+'" data-action="open:'+key+'"><kbd>'+(i+1)+'</kbd>'+U.e(papers[key].title)+'</button>').join('');
   pins.hidden=false;action.hidden=false;
   action.innerHTML=U.btn('open:compare','并排看原件','quiet')+U.primary('back','回到工作');
   return
  }
  if(!home&&s.stage==='play'&&!s.view&&s.mode==='task'){
   action.hidden=false;
   action.innerHTML=U.btn('open:work','看桌面','tool')+U.btn('open:report','看底稿','tool');
   return
  }
  action.hidden=true
 }
 function tip(){
  const h=GuideNotes.hints;
  if(s.walk)return s.free?h.walk:'左边是家，右边是律所。';
  if(s.view==='work')return s.stage==='desk'?h.deskView:h.work;
  if(s.view)return s.view==='report'?'把要点记在便签上。':h.original;
  if(s.stage==='play'){
   if(s.mode==='brief')return '先听听今天的委托。';
   if(s.mode==='echo')return s.id.endsWith('08')?'告一段落，收好文件吧。':s.track==='M'?'感受选填，准备好就继续。':h.echo;
   return s.track==='L'?'可以先看完整的对话。':'试试你最想做的那一项。'
  }
  if(s.stage==='desk'&&intro.confirmed?.name)return intro.confirmed.name+'，今天想跟哪个组？';
  return h[s.stage]||U.recommendation(s)
 }
 function fieldGuide(){
  const key=[s.stage,s.id,s.mode,s.view,s.walk].join(':');
  if(s.stage!=='play'||s.walk||s.view||s.mode==='brief'){
   return {key,lead:tip(),ask:'接下来做什么？',detail:U.recommendation(s)}
  }
  const id=s.id,echo=s.mode==='echo';
  return {key,lead:echo?'聊聊这个选择的影响？':scenes[id].ask,
   ask:echo?'后来发生了什么？':'帮我理一下眼前的事？',
   detail:echo?R.feedback(s).text:GuideNotes.coach[id],
   explainChoice:k=>R.option(id,k)?k+'：'+R.option(id,k).label:''}
 }
 function sayTip(){
  if(!s||menu)return;
  const key=[s.stage,s.walk,s.free,s.id,s.view,s.mode].join(':');
  if(key!==bubbleKey){
   dismissed='';bubbleKey=key;
   const line=$('guideLine');line.textContent=tip();
   if(!api.reduced()&&!agent?.open&&!body.classList.contains('noCoach')){
    $('petBalloon').animate([{opacity:0,transform:'translate(7px,4px) scale(.94)'},{opacity:1,transform:'none'}],
      {duration:315,easing:'ease-out'});
    orbi.expression('talk',1280)
   }
  }
  $('petBalloon').hidden=key===dismissed||body.classList.contains('noCoach')
 }
 $('bubbleClose').onclick=()=>{dismissed=bubbleKey;$('petBalloon').hidden=true};
 $('petHint').onclick=()=>{if(!menu&&!dialog.open&&!ending.active)agent?.explain(true)};
 function speak(){
  const c=R.scene(s),hero=s.stage==='play'?c?.speaker:'orbi';
  let actor=hero,words='';
  switch(s.stage){
   case 'desk':actor='guide';words=s.view?'选一份工作夹吧。':'早，你的工位在这儿。';break;
   case 'play':
    words=c.line;
    if(s.view){subtitle.hidden=true;return}
    if(s.mode==='echo'){words=R.answer(s);actor='self'}
    break;
   case 'reflect':words=R.debrief(s);break;
  }
  subtitle.hidden=!words;
  if(!words)return;
  const [name,role]=cast[actor];
  subtitle.innerHTML='<div class="voiceTag"><b>'+U.e(name)+'</b><small>'+U.e(actor==='self'?tracks[s.track].role:role)+'</small></div>'+U.para(words);
  if(actor==='orbi')orbi.expression('talk',1940)
 }
 function environment(){
  if(s.stage==='desk')return {id:'desk',set:'office',speaker:'guide'};
  if(s.stage==='play')return {...R.scene(s),notice:papers.chat};
  if(s.stage==='leave')return {id:'leave',set:'office',speaker:'self'};
  return null
 }
 function shot(){
  if(s.stage==='desk'&&s.view==='work')return 'compare';
  if(s.stage==='play'&&R.scene(s).set==='car')return 'ride';
  if(s.view)return s.view;
  if(['morning','night'].includes(s.stage))return 'dawn';
  if(s.stage==='journal')return 'journal';
  if(s.stage==='reflect')return 'calling';
  if(atHome())return 'jobs';
  if(s.stage==='desk')return 'faceToFace';
  if(s.stage==='leave')return 'paperWork';
  const c=R.scene(s);
  if(s.mode==='task'&&['M05','L05'].includes(s.id))return 'compare';
  if(s.mode==='task'&&['M06','L04'].includes(s.id))return 'report';
  if(c.set==='lab')return 'project';
  if(c.set==='video')return 'conference';
  if(c.set==='phone')return s.mode==='echo'?'faceToFace':'chat';
  if(c.speaker==='self')return 'faceToFace';
  return c.peer?'interview':'faceToFace'
 }
 function sync(){
  const card=s.stage==='leave'?{...s,id:s.path.at(-1)?.id}:s;
  papers=rotationPapers(card);api.sync(papers,{group:tracks[s.track]?.group,code:cases[card.id]?card.id:'',size:s.path.length,seen:s.draft.seen});
  if(s.stage==='journal'){
   const t=tracks[s.track];
   api.journal.journalPage({title:t.title,name:t.group,entries:R.timeline(s)})
  }
 }
 let scrollFrame=0;
 function point(){
  const arrow=$('coachArrow');
  const hide=()=>{arrow.style.display='none'};
  if(menu||!s||s.walk||body.classList.contains('noCoach'))return hide();
  let x=0,y=0,w=Math.min(105,Math.max(67,innerWidth*.066));
  const phone=!$('deskHint').hidden;
  if(phone){
   const box=$('deskHint').getBoundingClientRect();
   x=box.left+box.width*.48-w*.98;y=box.top-w*.7-3
  }else{
   if(drawer.hidden||s.view||s.stage==='journal')return hide();
   const box=drawer.getBoundingClientRect();
   let target=drawer.querySelector('.do .primary');
   if(s.stage==='desk')target=drawer.querySelector('.team');
   if(s.stage==='play'&&s.mode==='task'){
    target=drawer.querySelector('.question')||drawer.querySelector('.choices,.listTask')
   }
   if(!target)return hide();
   const t=target.getBoundingClientRect();
   x=box.left-w-5;
   const max=Math.min(innerHeight-36,box.bottom-28);
   const desired=s.stage==='desk'?t.bottom+4:t.top+Math.min(t.height/2,28);
   y=Math.max(box.top+25,Math.min(max,desired))-w*.58;
   // Keep the pointer entirely outside the paper and off the actor's subtitles.
   if(!subtitle.hidden){
    const sub=subtitle.getBoundingClientRect();
    if(y+w*.7>sub.top&&x<sub.right+6)y=Math.max(box.top+5,sub.top-w*.77)
   }
   if(!more.hidden){
    const m=more.getBoundingClientRect();
    if(y<m.bottom+4&&y+w*.7>m.top-4)y=m.top-w*.74
   }
  }
  arrow.removeAttribute('hidden');arrow.style.cssText='display:block;width:'+w+'px;left:'+Math.round(x)+'px;top:'+Math.round(y)+'px'
 }
 function scrolling(){
  if(scrollFrame)return;
  scrollFrame=requestAnimationFrame(()=>{
   scrollFrame=0;
   more.hidden=drawer.hidden||drawer.scrollHeight-drawer.scrollTop-drawer.clientHeight<12;
   point();
   if(more.hidden)return;
   const base=drawer.querySelector('.do')?.getBoundingClientRect().top||drawer.getBoundingClientRect().bottom;
   const below=[...drawer.querySelectorAll('.pick,.checkRow,fieldset,.match,.again .phrase,.team')].filter(q=>q.getBoundingClientRect().bottom>base+3);
   more.textContent=below.length?'还有 '+below.length+' 项 ↓':'往下看 ↓';
   const count=$('choiceCount'),foot=count?.parentElement.getBoundingClientRect();
   if(count&&foot.width>345){
    more.style.top=Math.round((foot.top+foot.bottom-more.offsetHeight)*.5)+'px';
    more.style.right=Math.round(innerWidth-count.nextElementSibling.getBoundingClientRect().left+11)+'px'
   }else{more.style.top=Math.round(base-44)+'px';more.style.right=''}
  })
 }
 drawer.addEventListener('scroll',scrolling);
 drawer.addEventListener('toggle',scrolling,true);
 window.addEventListener('resize',scrolling);
 new ResizeObserver(scrolling).observe(drawer);
 function view(keep=false){
  const scroll=drawer.scrollTop,html=U.panel(s,papers,intro.pending);
  drawer.hidden=!html;drawer.innerHTML=html;
  // Returning from an original document must not send a half-filled form
  // back to its first row or fold up the player's open draft.
  if(!s.view&&readingPlace?.draft===s.draft&&readingPlace.mode===s.mode){
   const details=drawer.querySelectorAll('details');
   for(const i of readingPlace.open)if(details[i])details[i].open=true;
   drawer.scrollTop=readingPlace.top;readingPlace=null
  }else drawer.scrollTop=keep?scroll:0;
  controls();scrolling()
 }
 function draw(instant=false,departing=false){
  window.PairVoice?.stop();clearTimeout(saveTimer);s.walk=false;
  body.dataset.phase='shift';body.dataset.stage=s.stage;body.dataset.mode=s.mode;
  body.dataset.node=cases[s.id]?s.id:'';body.dataset.view=s.view||'';body.dataset.track=s.track;
  body.dataset.diary=s.stage==='journal'?'ready':'closed';body.dataset.keys=s.stage==='morning'?'ready':'closed';
  $('toast').hidden=true;hud();sync();view();speak();sayTip();
  const scene=environment(),focus=!!s.view;
  api.cast.place(scene,focus?'focus':s.mode==='echo'?'review':'');
  const pose=shot();
  api.offer.message(U.mail(s,intro.confirmed),!['morning','night'].includes(s.stage),!lastCue);
  api.enable(!atHome()&&s.stage!=='leave'&&!['ride','corridor','lunch'].includes(pose));
  const set=scene?.set||'home';
  roomSound(set);
  const changeSet=lastSet&&set!==lastSet;
  if(changeSet&&!api.reduced()){
   $('stage').getAnimations().forEach(q=>q.cancel());
   $('stage').animate([{opacity:.23},{opacity:1}],{duration:356,easing:'ease-out'})
  }
  const cue=s.stage+':'+s.id+':'+s.mode;
  if(lastCue!==cue){
   if(!s.view&&s.mode==='task'&&scene?.speaker!=='self'&&scene?.set!=='phone')api.cast.nod();
   if(s.stage==='reflect')bayTone(false)
   if(s.stage==='mail')foley('paper');
   if(set==='lift'&&set!==lastSet)chime(988)
  }
  lastSet=set;lastCue=cue;
  if(!departing&&(instant||pose!==activeView||changeSet||['work','report','compare'].includes(pose)))api.go(pose,!!(instant||changeSet),{keys:['contract','bank'],ms:520});
  else api.wake();
  activeView=pose;dwell();remember(true);
  requestAnimationFrame(positionHint)
 }
 function positionHint(){
  const chip=$('deskHint');
  if(chip.hidden||menu||!api)return;
  const p=api.futurePhone.localToWorld(new THREE.Vector3(.005,.03,-.168)).project(api.camera);
  const x=Math.max(90,(1+p.x)*innerWidth*.5),y=(1-p.y)*innerHeight*.5;
  chip.style.left=x+'px';chip.style.top=(y-12)+'px';
  point();
  if(api.moving)requestAnimationFrame(positionHint)
 }
 window.addEventListener('resize',()=>requestAnimationFrame(positionHint));
 function open(k){
  if(!s||menu||s.walk||!papers||dialog.open)return;
  if(s.stage==='desk'){
   if(k==='work'){s.view='work';draw()}
   else if(k==='contract'||k==='bank')dispatch('team',k==='contract'?'L':'M');
   else toast('点右边的工作夹选组，或者直接点桌上的两份纸。');
   return
  }
  if(s.stage!=='play'||s.mode==='brief'||!['work','client','chat','contract','bank','report','compare'].includes(k))return;
  foley('paper');
  if(!s.view){
   const open=[...drawer.querySelectorAll('details')].flatMap((el,i)=>el.open?[i]:[]);
   readingPlace={draft:s.draft,mode:s.mode,top:drawer.scrollTop,open}
  }
  if(s.view===k){s.view='';draw();return}
  s.view=k;
  if(k==='work'){draw();return}
  for(const m of k==='compare'?['contract','bank']:[k]){
   if(!s.draft.seen.includes(m))s.draft.seen.push(m)
  }
  futurePort.notify('scene.focus',{packId:LESSON.id,slot:k});draw()
 }
 function addClip(k,i){
  const p=papers[k],line=p?.lines[i];if(!line)return;
  if(s.draft.clips.length>=12){toast('这一幕已摘录 12 段。可以先在工作底稿中移除一段。');return}
  const selection=window.getSelection(),range=selection?.toString().trim();
  const from=selection?.anchorNode?.parentElement?.closest('[data-line]');
  const value=from?.dataset.line===k+':'+i&&range&&line.includes(range)?range:line;
  const item=(p.title+' · 第 '+(+i+1)+' 段：'+value).slice(0,320);
  if(!s.draft.clips.includes(item))s.draft.clips.push(item);
  sync();view(true);remember();chime(641);toast('已收进工作底稿。')
 }
 function ready(){
  if(!R.complete(s.id,s.draft))return;
  dwell(true);
  if(R.submit(s)){
   futurePort.notify('scene.question',{packId:LESSON.id,index:parseInt(s.id.slice(1),10)-1});
   chime(785);draw()
  }
 }
 function syncFields(discrete=false){
  if($('toast').dataset.kind==='check')$('toast').hidden=true;
  // Choices appear on the paper immediately. Only debounce free-form typing.
  clearTimeout(saveTimer);
  if(discrete)sync();
  else saveTimer=setTimeout(()=>{if(s&&!menu&&!s.walk&&s.stage==='play')sync()},240);
  remember()
 }
 function input(e){
  if(e.target.id==='tutorial'){
   body.classList.toggle('noCoach',!e.target.checked);
   try{sessionStorage.setItem('orbi.noCoach',e.target.checked?'0':'1')}catch{}
   point();sayTip();return
  }
  if(e.target.id==='retain'){
   if(e.type==='change')e.target.checked=save.keep(e.target.checked);
   return
  }
  if(!s||menu||!drawer.contains(e.target))return;
  const [k,idx]=(e.target.name||'').split(':'),v=e.target.value;
  if(k==='extra'){s.draft.extra=v.slice(0,600);syncFields();return}
  if(s.stage!=='reflect')return;
  if(k==='review'&&R.choice(s,idx))s.replies[idx]=v.slice(0,600);
  else if(k==='confirm'&&R.questions(s).some(q=>q.power===idx))s.confirm[idx]=e.target.checked;
  else if(k==='self_note')s.survey.self_note=v.slice(0,600);
  else if(['anchor_favorite','anchor_drain'].includes(k))s.survey[k]=v;
  else return;
  remember()
 }
 drawer.addEventListener('input',input);drawer.addEventListener('change',input);
 dialog.addEventListener('change',input);
 function changeTime(target,undo=false){
  if(!target)return;
  dwell(true);clearTimeout(saveTimer);
  if(s.walk)s.pose={...walker.pose};
  undoPoint=undo?null:structuredClone(s);closeClock();walkPage=null;
  if(s.walk)stopWalking();
  if(dialog.open)dialog.close();
  const previous=R.route(s);
  if(!target.track&&!undo)target.clockTrack=s.track||s.clockTrack||'M';
  s=target;readingPlace=null;activeView=lastSet=lastCue='';
  window.LESSON.id=tracks[s.track]?.id||'ORBIT';
  if(s.track&&R.route(s)!==previous)futurePort.enter('person');
  walker.relocate(s.walk&&walker.valid(s.pose)?s.pose:atHome()?homePose:officePose);
  api.packKeys(!atHome()&&s.stage!=='homebound');
  if(s.walk)roam(false);else draw(true);
  if(!['night','morning'].includes(s.stage))foley('paper');
  $('clockBand').focus({preventScroll:true})
 }
 function requestTime(kind,id){
  const same=s.stage===id||s.stage==='play'&&(s.track==='M'&&s.mode==='brief'?'brief':s.id)===id;
  closeClock();
  if(same){
   if(s.walk)resumeScene();
   return
  }
  changeTime(R.seek(s,kind,id))
 }
 function dispatch(a,b,c,el){
  if(!menu&&a==='title'){presentTitle();return}
  if(!menu&&a==='explore'){explore();return}
  if(a==='memo'){openRoom();return}
  if(a==='forget-intro')recorder.clear();
  if(ending.dispatch(a))return;
  if(!menu&&intro.dispatch(a,b)){if(a==='forget-intro')$('homeMemo').textContent='开场录音';return}
  if(a==='help'){overlay(U.help(menu?null:s,save.retained));return}
  if(a==='clear-all'){
   overlay('<h2 id="bookTitle">删除数据</h2>'+
    U.para('这会删除所有数据，确定吗？')+
    U.para('将清除本机保存的游戏进度、个人档案、小饼形象、历史报告与本地记忆。','fine')+
    U.bar(U.btn('close','取消'),U.btn('confirm-clear-all','确定删除','dangerBtn')));
   return
  }
  if(a==='confirm-clear-all'){
   save.wipe();
   s=null;undoPoint=null;
   recorder.clear();intro.reset(false);
   OrbiLooks.reset?.();
   for(const st of [localStorage,sessionStorage]){
    try{
     for(const k of Object.keys(st)){
      if(/^(orbi|orbit)[._]/i.test(k))st.removeItem(k)
     }
    }catch{}
   }
   agent?.wipeAll?.();
   body.classList.remove('noCoach');
   PairVisit.refresh();
   updateContinue();
   if(dialog.open)dialog.close();
   toast('已删除所有数据。');
   return
  }
  if(a==='close'){dialog.close();return}
  if(a==='new'&&api){recorder.clear();begin(false,true);return}
  if(a==='save'){download();return}
  if(!s||menu)return;
  if(a==='timeline'){toggleClock();return}
  if(a==='seek'){requestTime(b,c);return}
  if(a==='undo-time'){changeTime(undoPoint,true);return}
  if((a==='letter'||a==='movie')&&s.stage==='journal'){
   ending.request(a,s,intro.confirmed);return
  }
  if(a==='orbi-pregame'){agent.explain(true);return}
  if(a==='orbi-debrief'){
   const mode='post_game';
   agent.openWithMode(mode,{trigger:mode});return
  }
  if(a==='history'){
   overlay(U.history(s,Number(b)));
   dialog.querySelector('details[open]')?.scrollIntoView({block:'start'});return
  }
  if(a==='source'&&s.path[Number(b)]){overlay(U.source(s,Number(b),Number(c)));return}
  if(a==='restart'){confirmation();return}
  if(a==='walk'){
   if(!['morning','mail','leave'].includes(s.stage)){explore();return}
   if(s.stage==='leave')s.stage='homebound';
   else{s.stage='outbound';api.packKeys(true);foley('keys')}
   roam();return
  }
  if(a==='down'){
   drawer.scrollBy({top:Math.max(165,drawer.clientHeight-177),behavior:api.reduced()?'instant':'smooth'});return
  }
  if(s.walk){if(a==='guide')guide();if(a==='jump')jump();return}
  const d=s.draft;
  switch(a){
   case 'phone':
    if(!['morning','night'].includes(s.stage))return;
    s.stage=s.stage==='morning'?'mail':'reflect';break;
   case 'put':s.stage='morning';break;
   case 'curtain':api.gestures.trigger('study');controls();return;
   case 'depart':
    if(!['morning','mail'].includes(s.stage))return;
    s.stage='outbound';api.packKeys(true);foley('keys');roam(true);return;
   case 'team':
    if(!R.start(s,b))return;
    window.LESSON.id=tracks[s.track].id;futurePort.enter('person');break;
   case 'brief':
    if(s.stage!=='play'||s.mode!=='brief')return;
    s.mode='task';break;
   case 'pick':
    if(s.stage!=='play'||s.mode!=='task'||!R.option(s.id,b))return;
    d.keys=[b];ready();return;
   case 'pulse':case 'survey':{
    const isPulse=a==='pulse',n=+c;
    if(isPulse?(s.stage!=='reflect'||s.track!=='M'||!/^[0-4]$/.test(b)||![0,1,2].includes(n)):
       (s.stage!=='reflect'||s.track!=='L'||!ROTATION_TEXT.survey.some(row=>row[5]===b)||![1,2,3,4,5].includes(n)))return;
    const target=isPulse?s.feel:s.survey;
    target[b]=target[b]===n?null:n;
    for(const bt of el.parentElement.children)bt.setAttribute('aria-pressed',String(bt===el&&target[b]!==null));
    remember();return
   }
   case 'next':
    if(!R.advance(s))return;
    futurePort.notify('scene.handoff',{packId:LESSON.id,count:s.path.length,refs:d.clips.length});
    break;
   case 'prev':
    if(!R.back(s))return;
    break;
   case 'return':if(s.stage!=='leave')return;s.stage='homebound';foley('pack');roam(true);return;
   case 'journal':
    if(s.stage!=='reflect')return;
    s.stage='journal';futurePort.notify('scene.reflect',{packId:LESSON.id,count:s.path.length});
    futurePort.notify('scene.exit',{packId:LESSON.id,count:s.path.length});break;
   case 'job-intel':
   case 'eigenflux':{
    if(s.stage!=='journal')return;
    // New scripts replaced the legacy s.again/s.tiring fields. Only map
    // confirmed answers to scene labels, never pass notes or transcripts.
    const chosen=(key,axis)=>{
     const anchor=s.survey?.[key];
     const row=s.path.find(r=>s.track==='L'?anchor==='S'+Number(r.id.slice(1)):r.answer.feel?.[axis]===2);
     return row?scenes[row.id].short:''
    };
    const againText=chosen('anchor_favorite',4),tiringText=chosen('anchor_drain',1);
    const trackLabel=s.track==='M'?'并购律师线（非诉讼方向体验）':'诉讼律师线（争议解决方向体验）';
    if(a==='job-intel'){
     const careerContext=[trackLabel,againText?'再试意愿：'+againText:''].filter(Boolean).join(' · ');
     window.orbiJobIntel?.open({track:s.track,careerContext})
    }else window.orbiEigenFlux?.open({track:s.track,againText,tiringText,supportText:''});
    return
   }
   case 'open':open(b);return;
   case 'back':s.view='';break;
   case 'flip':
    if(!api.moving){api.flip(s.view);foley('paper')}
    if(el){const p=api.page(s.view);el.textContent='翻动实物纸页 · '+(p.index+1)+' / '+p.count}return;
   case 'clip':addClip(b,c);return;
   case 'unclip':d.clips.splice(+b,1);sync();view(true);remember();return;
   default:return
  }
  if(['back','next','prev'].includes(a))foley('paper');else if(!['phone','journal'].includes(a))chime(607);
  const departing=a==='journal'&&!api.reduced();
  draw(false,departing);
  if(a==='journal')ending.request('movie',s,intro.confirmed,departing)
 }
 // Keep the selected text while the excerpt button is clicked.
 drawer.addEventListener('mousedown',e=>{
  if(e.target.closest('button[data-action^="clip:"]'))e.preventDefault()
 });
 document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-action]');if(!el||el.disabled)return;
  const [a,b,c]=el.dataset.action.split(':');
  if(ev.detail>1&&performance.now()-pressTime<340&&!['title','explore','timeline','undo-time','seek','pulse','survey','quiz-choice'].includes(a))return;
  pressTime=performance.now();dispatch(a,b,c,el)
 });
 document.addEventListener('keydown',ev=>{
  if(recorder.active||OrbiLooks.active||window.PairVisit?.active||browsing)return;
  if(ev.isComposing||ev.repeat||ev.defaultPrevented||ev.ctrlKey||ev.metaKey||ev.altKey||ev.target.matches('textarea,input,select,[contenteditable]'))return;
  if(!menu&&s&& (ev.key==='Home'||ev.code==='KeyG')){
   ev.preventDefault();ev.stopImmediatePropagation();
   dispatch(ev.key==='Home'?'title':'explore');return
  }
  if(agent?.open||ending.active||dialog.open)return;
  if(!timePanel.hidden){
   if(ev.key==='Escape'||ev.code==='KeyT'){
    ev.preventDefault();ev.stopImmediatePropagation();closeClock();$('clockBand').focus();return
   }
   if(ev.code==='KeyC'||ev.key==='F1')closeClock();
   else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){
    const cells=[...timePanel.querySelectorAll('button')],index=cells.indexOf(document.activeElement);
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[ev.key];
    ev.preventDefault();ev.stopImmediatePropagation();cells[index+step]?.focus();return
   }
   else if(!['Tab','Enter',' '].includes(ev.key)){ev.stopImmediatePropagation();return}
   else{ev.stopImmediatePropagation();return}
  }
  if(ev.key==='F1'){ev.preventDefault();dispatch('help');return}
  if(!menu&&s&&ev.code==='KeyT'){ev.preventDefault();dispatch('timeline');return}
  if(menu||!s||s.walk)return;
  if(ev.key==='Escape'){
   if(s.view)dispatch('back');
   else if(s.stage==='mail')dispatch('put');
   else dispatch('help');
   return
  }
  if(ev.code==='KeyE'){
   ev.preventDefault();(drawer.hidden?action:drawer).querySelector('button.primary')?.click()
  }else if(ev.code==='KeyF'){
   if(atHome()){api.gestures.trigger('study');controls()}else api.gestures.trigger('lobby')
  }else if(/^[1-5]$/.test(ev.key))open(['client','chat','contract','bank','report'][Number(ev.key)-1]);
  else if(/^Key[WASD]$/.test(ev.code)&&!$('leave').hidden)dispatch('walk')
 },true);
 window.legalPick=open;
 window.paperName=k=>papers?.[k]?.title;
 window.petMenu=()=>{if(!menu&&!dialog.open&&!ending.active&&!agent?.open)agent?.toggle()};
 window.chooseJob=()=>dispatch(s.stage==='reflect'?'history':'phone');
 window.takeKeys=()=>dispatch('depart');
 window.offerDetails=()=>{
  if(s.stage==='mail')dispatch('depart');
  else if(s.stage==='night')dispatch('phone');
  else if(s.stage==='reflect')drawer.querySelector('textarea')?.focus()
 };
 window.openJournal=()=>dispatch('journal');
 function ensureAgent(){
  if(agent)return agent;
  agent=createCompanion({
   opening:intro,room:recorder,
   freeze(){PairVoice.stop();dwell(true);walker?.stop();api?.enable(false)},
   resume(){
    if(menu||!api)return;
    dwell();scrolling();api.wake();
    if(fromLetter){fromLetter=false;ending.request('letter',s,intro.confirmed);return}
    if(s.walk)walker.resume();
    else api.enable(!atHome()&&s.stage!=='leave'&&!['ride','corridor','lunch'].includes(shot()))
   },
   guide(n){
    if(ending.active)return;
    if(n===3&&['morning','mail'].includes(s.stage)){dispatch('depart');return}
    if(n===1&&s.stage==='leave'){dispatch('return');return}
    explore(n)
   },
   context:()=>({
    greet:s?U.title(s)+'。':'欢迎来到湾畔。',
    hint:s?U.recommendation(s):'点「开始体验」。',
    field:s?fieldGuide():null,
    navigating:!!s?.walk,
    move:n=>{if(n===0)resumeScene();else explore(n)},
    title:presentTitle,
    coach:s?.stage==='play'&&!s.walk&&!s.view?GuideNotes.coach[s.id]:'',
    advice:s?.stage==='journal'&&!s.walk?CareerLetter.build(s,intro.confirmed).next:'',
    mail:s?.stage==='morning'?()=>dispatch('phone'):null,
    work:s?.track?'已交 '+R.submitted(s).length+' 项。点「记录」回看。':'先去律所选组。',
    review:s?.stage==='journal',
    route:'出门向右是律所，左边是家。'
   })
  });
  return agent
 }
 let noteTimer=0;
 function reportNote(message){
  let label=$('reportNote');
  if(!label){label=document.createElement('div');label.id='reportNote';label.setAttribute('role','status');$('post').append(label)}
  label.hidden=false;label.textContent=message;
  clearTimeout(noteTimer);noteTimer=setTimeout(()=>label.hidden=true,3400)
 }
 PairVisit.init({
  agent:ensureAgent,notify:reportNote,
  open(record){
   if(!menu||recorder.active||dialog.open||ending.active)return;
   browsing=true;entryGate.cover(true);
   ending.request('letter',record.s,record.profile,false,true)
  },
  commit(target,profile,archive,persist){
   if(!archive)remember(true);
   else if(save.current?.letterId===target.letterId&&persist){
    save.current.visits=structuredClone(target.visits);save.current.visitOffset=target.visitOffset;save.flush()
   }
   ending.update(target,profile,archive);
   reportNote(persist?'报告已更新，并保存到本机。':'报告已更新，当前页可查看或下载。')
  }
 });
 try{
  updateContinue();
  entryGate.early(({kind})=>{
   if(kind!=='play'||entryVoice.enabled||save.current?.track||save.current&&save.current.stage!=='morning')return false;
   openRoom();return true
  });
  await entryGate.onDemand;
  api=await window.buildStudio(true);
  const reels=entryGate.take()||createReels(ORBI_FILES,ORBI_CINEMA,$('reels'),api.wake);
  window.cinema={
   render(a,m,n){if(!menu)return false;reels.tick(n);return true},
   get resting(){return menu?reels.idleTitle:ending.covered},
   leave(){reels.leave();$('entryPoster').hidden=true},
   menu(){
    $('entryPoster').hidden=false;
    reels.title(api.reduced());
    reels.suspend(document.hidden||recorder.active||OrbiLooks.active||browsing);
    api.wake()
   },
   suspend:value=>reels.suspend(value),
   dispose:()=>reels.dispose()
  };
  document.addEventListener('visibilitychange',()=>{if(menu)reels.suspend(document.hidden||recorder.active||OrbiLooks.active||browsing)});
  const mute=$('mute');
  if(mute.getAttribute('aria-pressed')==='true')muteGame(true);
  mute.onclick=()=>{
   const on=mute.getAttribute('aria-pressed')!=='true';mute.setAttribute('aria-pressed',String(on));
   muteGame(on);futurePort.mute(on);entryGate.setLabel(mute,on)
  };
  $('still').onclick=()=>{
   entryGate.setMotion(!api.reduced());
   if(menu)cinema.menu();else if(walker?.guiding&&api.reduced())jump()
  };
  walker=window.walker=createWalk({enter:landed,canMove:()=>!menu&&!!s?.walk&&timePanel.hidden&&!dialog.open&&!agent?.open,onPose:updateWalk});
  ensureAgent();
  $('post').addEventListener('ask-guide',()=>{
   if(s?.stage!=='journal')return;
   fromLetter=true;agent.explain()
  });

  // Let an existing trial:voice host handle requests when the teammate's
  // agent is offline. Never transmit a caller-supplied scene or prompt.
  window.addEventListener('trial:game',async ({detail:d})=>{
   if(d?.version!==1||d.type!=='call.request'||!agent.connected||menu)return;
   const reply=(type,payload={})=>window.dispatchEvent(new CustomEvent('trial:voice',{
    detail:{version:1,session:d.session,type,payload}
   }));
   reply('call.ready');
   try{
    const res=await agent.requestProactive({trigger:'pre_game',saveToHistory:false,
     scene:agent.canShare?U.title(s):'',packId:agent.canShare?LESSON.id:''});
    if(!res||!agent.connected)return reply('call.error');
    if(res.message)reply('call.caption',{text:res.message});
    reply('context.ready',{startAt:res.startAt,summary:res.summary||res.message,
     packId:LESSON.id,recommendations:res.recommendations})
   }catch{reply('call.error')}
  });
  // Bridge v1 remains available to the host. Only predefined metadata from
  // the active bundled shift goes to the teammate's opt-in profile service.
  window.addEventListener('trial:game',({detail})=>{
   if(menu||!agent.canShare||detail?.version!==1||!s?.track)return;
   const track=tracks[s.track],p=detail.payload;
   if(p?.packId!==track.id)return;
   const meta={packId:track.id,packTitle:track.title};
   switch(detail.type){
    case 'scene.enter':meta.startAt=p.startAt==='material'?'material':'person';break;
    case 'scene.focus':
     if(p.slot==='compare')agent.sendGameEvent('scene.compare',{...meta,pair:[s.id+' 主材料',s.id+' 对照材料']});
     return;
    case 'scene.question':meta.index=parseInt(s.id.slice(1),10)-1;break;
    case 'scene.handoff':meta.evidenceCount=Number(p.refs)||0;break;
    case 'scene.reflect':break;
    default:return
   }
   agent.sendGameEvent(detail.type,meta)
  });
  // Offer a single gentle nudge when stopped, never over a conversation.
  let idleTimer;
  function resetNudge(){
   clearTimeout(idleTimer);
   if(!s?.walk||menu||agent.open||!agent.canShare||!agent.connected)return;
   idleTimer=setTimeout(async()=>{
    const canAsk=()=>s?.walk&&!menu&&!dialog.open&&!document.hidden&&!walker.guiding&&!agent.open&&agent.canShare&&!agent.inCall;
    if(!canAsk())return;
    const id=idleTimer;
    try{
     const reply=await agent.requestProactive({trigger:'idle_nudge',scene:$('where').textContent,packId:LESSON.id,saveToHistory:false});
     if(reply?.message&&id===idleTimer&&canAsk())toast(reply.message)
    }catch{/* Navigation must also work offline. */}
   },45000)
  }
  for(const name of ['pointerdown','keydown'])document.addEventListener(name,resetNudge,{passive:true});
  const guided=new MutationObserver(()=>{
   if(!menu&&s?.walk){
    body.classList.toggle('travelling',walker.guiding);s.stop=!walker.guiding;remember()
   }
  });
  guided.observe($('route'),{attributes:true,attributeFilter:['hidden']});
  s=save.current;
  if(recorder.active||OrbiLooks.active||browsing){cinema.menu();api.enable(false)}
  else presentTitle();
  entryGate.bind(({kind})=>{
   if(!menu||dialog.open||recorder.active)return;
   if(kind==='play'){
    if(save.current&&(save.current.track||save.current.stage!=='morning'))confirmation(true);else openRoom();
    return
   }
   if(kind==='direct'&&save.current&&(save.current.track||save.current.stage!=='morning'))confirmation();
   else if(kind==='direct'){recorder.clear();begin(false,true)}
   else begin(true)
  });
  if(deferredStart){const {data}=deferredStart;deferredStart=null;startAfterIntro(data)}
 }catch(err){console.error(err);entryGate.unavailable()}
})();
