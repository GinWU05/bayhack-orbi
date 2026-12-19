// Single live route: title → home → street → firm → street → home.
// Keep navigation, the camera and the paper tray subordinate to the same shift.
(async function(){
 'use strict';
 const $=id=>document.getElementById(id),body=document.body,R=RotationCore,U=RotationUI;
 const {cast,tracks,scenes}=ROTATION,{cases}=ROTATION_TEXT;
 const drawer=$('drawer'),dialog=$('logbook'),action=$('nextAction'),subtitle=$('subtitle');
 const pins=$('pins'),more=$('showMore');
 let agent;
 let s=null,walker,api,menu=true,papers=null,timer=0,activeView='',lastSet='',lastCue='',routeTarget='',currentClock='';
 let pressTime=0,saveTimer=0,readingPlace=null;
 function toast(str,kind=''){
  $('toast').dataset.kind=kind;
  clearTimeout(timer);$('toast').textContent=str;$('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,2950)
 }
 window.feedback=toast;
 const save=RotationSave.open(toast);
 let undoPoint=null,destination=null,activeDraft=null,at=0;
 let bubbleKey='',dismissed='',fromLetter=false;
 const intro=OpeningCard.create({overlay,notify:toast,agent:()=>agent,beforeWork:()=>!!s&&!menu&&!s.track,
  refresh(){if(!menu&&s&&!s.walk){view(true);bubbleKey='';sayTip()}}});
 const ending=createFinale({
  voiceOff(){entryVoice.cancel();futurePort.cancel();roomSound('');api.enable(false);walker.stop()},
  saved(value){s.post=value;remember(true)}
 });
 try{body.classList.toggle('noCoach',sessionStorage.getItem('orbi.noCoach')==='1')}catch{}
 // Time spent reading another document, consulting the pet or leaving the tab
 // must not be confused with the first decision's active thinking time.
 function dwell(stop=false){
  const now=performance.now();
  if(activeDraft)activeDraft.elapsed=Math.min(3600000,activeDraft.elapsed+Math.max(0,Math.round(now-at)));
  at=now;activeDraft=null;
  if(!stop&&!menu&&s?.stage==='play'&&s.mode==='task'&&!s.view&&!s.walk&&!s.first&&
    !document.hidden&&!dialog.open&&!agent?.open&&!ending.active)activeDraft=s.draft
 }
 document.addEventListener('visibilitychange',()=>{dwell();if(document.hidden)remember(true)});
 window.addEventListener('pagehide',()=>{dwell(true);remember(true)});
 function remember(flush=false){
  if(!s||menu)return;
  if(s.walk&&walker)s.pose={...walker.pose};
  save.mark(s,flush)
 }
 function overlay(html){
  dwell(true);
  dialog.innerHTML='<button class="x" aria-label="关闭" data-action="close">×</button>'+html;
  if(!dialog.open){
   if(s?.walk)walker?.stop();
   dialog.showModal()
  }
  dialog.scrollTop=0
 }
 dialog.addEventListener('close',()=>{
  if(!dialog.open&&s?.walk&&!agent?.open)walker?.resume();
  if(!menu)api?.wake();
  dwell();scrolling()
 });
 function updateTimeEdge(){
  const jump=dialog.querySelector('.timeEdge'),list=dialog.querySelector('.timeList');
  if(!jump||!list)return;
  jump.hidden=list.scrollHeight<=list.clientHeight+1;
  jump.textContent=list.scrollTop+list.clientHeight>=list.scrollHeight-6?'回到早晨 ↑':'看晚间与片尾 ↓'
 }
 dialog.addEventListener('scroll',updateTimeEdge,{passive:true,capture:true});
 new ResizeObserver(updateTimeEdge).observe(dialog);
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
 function confirmation(){
  overlay('<h2 id="bookTitle">从早晨重新开始？</h2>'+U.para('重新开始会替换这次进度。'+(s?.track?'想保留这组经历，可以先下载手记。':''))+
   U.bar(s?.track?U.btn('save','下载手记'):'',U.btn('close','先不重开'),U.primary('new','重新开始')))
 }
 const homePose={x:-6.84,z:-2.375,yaw:0,pitch:-.31},officePose={x:6.84,z:-1.117,yaw:0,pitch:-.328};
 const atHome=()=>['morning','mail','night','call','reflect','journal','homebound'].includes(s.stage)||
   s.stage==='play'&&scenes[s.id]?.set==='home';
 function presentTitle(){
  dwell(true);undoPoint=destination=null;
  window.entryVoice.cancel();$('guideDock').hidden=$('companion').hidden=true;
  remember(true);menu=true;walker.leave();api.enable(false);api.cast.place(null);
  body.classList.remove('travelling');roomSound('');
  futurePort.cancel();clearTimeout(saveTimer);activeView=lastSet=lastCue='';
  body.dataset.phase='launch';body.dataset.stage='';body.dataset.view='';body.dataset.diary='closed';
  for(const name of ['shiftTop','leave','returnBay','historyButton','tips','deskHint','nextAction','subtitle','drawer','toast','pins','showMore'])$(name).hidden=true;
  $('launch').hidden=false;cinema.menu();
  const c=save.current;
  $('continueStart').hidden=!c;$('continueStart').querySelector('span').textContent=c?((tracks[c.track]?.group||'湾畔')+' · '+U.title(c)):'';
  orbi.wear('');api.go('dawn',true)
 }
 function begin(restore=false){
  if(dialog.open)dialog.close();
  s=restore&&save.current?save.current:R.fresh();menu=false;readingPlace=null;
  undoPoint=destination=null;intro.reset(restore);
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
   roam(travel&&!s.stop)
  }else draw(true);
  if(s.post==='movie'||s.post==='letter')ending.request(s.post,s,intro.confirmed);
  else agent.enter()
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
   leave:s.track==='L'?'回访日 · 下班':'项目当日 · 下班',night:s.track==='L'?'回家后 · 晚些时候':'回家后 · 项目组',call:'项目组消息',reflect:'个人复盘',journal:'见习手记'})[s.stage];
  if(s.walk){
   place=walker.area==='lobby'?'湾畔律所':walker.area==='study'?'我的家':walker.pose.z< -7?'望海栈桥':'湾畔街区';
   day=s.stage==='outbound'?'上班途中':s.stage==='homebound'?'下班途中':'自由走动'
  }
  $('where').textContent=place;$('when').textContent=day||'湾畔';
  $('historyButton').hidden=!s.track;
  $('leave').hidden=s.walk||['call','reflect','journal'].includes(s.stage)||cue?.set==='home';
  $('leave').textContent=['morning','mail'].includes(s.stage)?'自己走去律所':s.stage==='leave'?'自己走回家':
   cue&&!['office','phone','video'].includes(cue.set)?'暂停，回街区':'起身走走';
  setTime(U.time(s));intro.updated()
 }
 function updateWalk(){
  if(!s||menu||!s.walk)return;
  s.pose={...walker.pose};remember();
  const area=walker.area==='lobby'?'湾畔律所':walker.area==='study'?'我的家':walker.pose.z< -7?'望海栈桥':'湾畔街区';
  if($('where').textContent!==area)$('where').textContent=area;
  if(s.stage!=='outbound'&&s.stage!=='homebound')return;
  // Clock advances with the crossing, never with real time spent reading or pausing.
  const going=s.stage==='outbound';
  const f=THREE.MathUtils.clamp((going?walker.pose.x:-walker.pose.x)/13.68+.5,0,1);
  const minutes=(going?526:s.track==='L'?1135:R.choice(s,'M20')==='E'?1265:1310)+Math.floor(f*4);
  const value=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  if(value>currentClock)setTime(value)
 }
 function stopWalking(){
  walker.leave();s.walk=false;s.pose=null;s.stop=false;routeTarget='';
  body.classList.remove('travelling')
 }
 function landed(site,instant=false){
  if(menu||!s.walk||dialog.open)return;
  if(site==='pier'){bayTone(true);orbi.react(false,true);toast('吹一会儿海风。点下方的带路按钮，随时可以回去。');return}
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
 function roam(auto=false){
  dwell(true);$('coachArrow').style.display='none';
  s.walk=true;s.stop=!auto;activeView=lastSet=lastCue='';
  body.dataset.phase='roam';body.dataset.stage=s.stage;body.dataset.view='';
  subtitle.hidden=drawer.hidden=pins.hidden=more.hidden=$('deskHint').hidden=true;action.hidden=false;
  $('toast').hidden=true;
  const current=s.stage==='play'?scenes[s.id]:s.stage==='desk'?{id:'desk',speaker:'guide',set:'office'}:null;
  api.cast.place(current,'roam');api.enable(false);
  const dest=atHome()?'家':'律所';
  action.innerHTML=U.btn('guide',s.stage==='outbound'?'带我去律所':'带我回'+dest,'quiet walkAgain')+U.btn('jump','直接到'+dest+'　›','fast');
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
   const night=s.stage==='night',law=s.track==='L';
   action.hidden=false;action.innerHTML=U.primary('phone',night?(law?'查看厂老板的语音':'查看项目组消息'):'拆开实习 Offer');
   if(!night)action.innerHTML+=U.btn('curtain',api.gestures.label('study'),'quiet');
   $('deskHint').hidden=false;
   $('deskHint').querySelector('span').textContent=night?(law?'6 段新语音':'项目组 · 新消息'):'叮！收到一封 Offer';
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
  if(!home&&s.stage==='play'&&!s.view&&s.mode!=='echo'&&!['car','lunch','lift'].includes(scenes[s.id].set)){
   action.hidden=false;
   action.innerHTML=U.btn('open:work','看桌面','tool')+U.btn('open:report','看底稿','tool');
   return
  }
  action.hidden=true
 }
 function tip(){
  const h=GuideNotes.hints;
  if(s.walk)return h.walk;
  if(s.view==='work')return s.stage==='desk'?h.deskView:h.work;
  if(s.view)return s.view==='report'?'这里能看见刚摘下的原话。写好便签后，点“回到工作”。':h.original;
  if(s.stage==='play'){
   if(s.mode==='write')return h.write;
   if(s.mode==='echo'){
    if(R.learn(s.id))return R.feedback(s).ok?h.done:h.revise;
    if(s.compact)return CareerLetter.aside(s,intro.confirmed)||h.echo;
    if(s.id==='M20'||s.id==='L12'||s.id==='L17')return '今天先忙到这儿。收好桌面，我们回家。';
    if(s.id==='L19')return '事情交接好了。来聊聊今天最有感觉的一幕吧。';
    if(s.id==='L18')return '明早有封财务邮件，点绿色按钮看看。';
    return h.echo
   }
   if(s.draft.demo)return '示范标好了。你来看看，哪一项还想调整？';
   return Internship.coach[s.id][0]
  }
  if(s.stage==='reflect'){
   if(!s.path.length)return '还想亲手试一幕？点左上角时间线，挑一个时刻。';
   if(s.compact||intro.confirmed?.answers?.length)return CareerLetter.farewell(s,intro.confirmed);
   if(s.path.some(r=>r.answer.cost>=4))return '忙了一天，哪一段你希望有人搭把手？';
  }
  if(s.stage==='desk'&&intro.confirmed?.name)return intro.confirmed.name+'，工位给你留好了。想见客户，还是去机器人公司？';
  return h[s.stage]||U.recommendation(s)
 }
 function sayTip(){
  if(!s||menu)return;
  const key=[s.stage,s.walk,s.id,s.view,s.mode,s.draft.demo].join(':');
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
 $('petHint').onclick=()=>{if(!menu&&!dialog.open&&!ending.active)agent?.explain()};
 function speak(){
  const c=R.scene(s),hero=s.stage==='play'?c?.speaker:'orbi';
  let actor=hero,words='';
  switch(s.stage){
   case 'desk':actor='guide';words=s.view?'左边是诉讼，右边是非诉讼。点工作夹就能开始。':'早，给你留了个位置。想跟诉讼组接待客户，还是和非诉组出外勤？';break;
   case 'play':
    words=c.line;
    if(s.view){subtitle.hidden=true;return}
    if(s.mode==='echo'){
     if(!R.learn(s.id))words=R.answer(s).replace(/^[A-H]  /,'');
     else words=U.delivery(s);
     actor='self'
    }
    break;
  }
  subtitle.hidden=!words;
  if(!words)return;
  const [name,role]=cast[actor];
  subtitle.innerHTML='<div class="voiceTag"><b>'+U.e(name)+'</b><small>'+U.e(actor==='self'?tracks[s.track].role:role)+'</small></div>'+U.para(words);
  if(actor==='orbi')orbi.expression('talk',1940)
 }
 function environment(){
  if(s.stage==='desk')return {id:'desk',set:'office',speaker:'guide'};
  if(s.stage==='play')return {...R.scene(s),pocket:papers.bank.pocket,notice:papers.chat};
  if(s.stage==='leave')return {id:'leave',set:'office',speaker:'self'};
  return null
 }
 function shot(){
  if(s.stage==='desk'&&s.view==='work')return 'compare';
  if(s.stage==='play'&&scenes[s.id].set==='car')return 'ride';
  if(s.stage==='play'&&scenes[s.id].set==='lunch')return 'lunch';
  if(s.stage==='play'&&scenes[s.id].set==='lift')return 'corridor';
  if(s.view)return s.view;
  if(['morning','night'].includes(s.stage))return 'dawn';
  if(s.stage==='journal')return 'journal';
  if(s.stage==='reflect')return 'calling';
  if(atHome())return 'jobs';
  if(s.stage==='desk')return 'faceToFace';
  if(s.stage==='leave')return 'paperWork';
  const c=scenes[s.id];
  if(['M09','M13','M15'].includes(s.id))return s.mode==='echo'?'faceToFace':'report';
  if(['M11','M18','L08'].includes(s.id)&&s.mode!=='echo')return 'compare';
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
 function draw(instant=false){
  clearTimeout(saveTimer);s.walk=false;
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
   if(s.stage==='call'||s.stage==='reflect'||s.id==='L19')bayTone(false)
   if(s.stage==='mail')foley('paper');
   if(set==='lift'&&set!==lastSet)chime(988)
  }
  lastSet=set;lastCue=cue;
  orbi.wear(atHome()?'':'lawyer');
  if(instant||pose!==activeView||changeSet||['work','report','compare'].includes(pose))api.go(pose,!!(instant||changeSet),{keys:['contract','bank'],ms:520});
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
   else if(k==='contract'||k==='bank')dispatch('team',k==='contract'?'L':'Q');
   else toast('点右边的工作夹选组，或者直接点桌上的两份纸。');
   return
  }
  if(s.stage!=='play'||atHome()||!['work','client','chat','contract','bank','report','compare'].includes(k))return;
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
  const ok=R.complete(s.id,s.draft);
  if(!ok){
   const targets=[...drawer.querySelectorAll('select,fieldset')];
   const field=targets.find((v,i)=>!Number.isInteger(s.draft.rows[i]));
   const empty=s.id==='M09'&&s.draft.keys.length&&[...drawer.querySelectorAll('.item textarea')].find(q=>!q.value.trim());
   if(empty)empty.closest('details').open=true;
   const issue=field||empty;
   if(issue){
    issue.setAttribute('aria-invalid','true');
    issue.scrollIntoView({block:'center',behavior:'instant'});
    (issue.matches('fieldset')?issue.querySelector('button'):issue).focus({preventScroll:true})
   }
   let hint='请先点选一项，再提交。';
   if(field){
    const label=cases[s.id].rows[targets.indexOf(field)][0];
    hint='「'+label+'」还空着，'+(field.matches('fieldset')?'请点选一句。':'请从下拉框里选一项。')
   }else if(empty)hint='这项材料是空的。补上文字，或者取消勾选。';
   toast(hint,'check');return
  }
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
  if(k==='feel'){
   if(e.type==='change'){
    s.checkin[idx]=null;
    e.target.closest('.sense').querySelectorAll('.mood').forEach(bt=>bt.setAttribute('aria-pressed','false'));
    remember()
   }
   return
  }
  if(k==='rows'&&e.type==='change'&&s.draft.rows[+idx]===(v===''?null:+v))return;
  if(v.trim())e.target.removeAttribute('aria-invalid');
  if(['edits','rows'].includes(k))s.draft[k][+idx]=k==='rows'?(v===''?null:+v):v;
  else if(['extra','note','memo','supplement'].includes(k))s.draft[k]=v;
  else if(['reflection','followUp','tiring','support','postscript'].includes(k))s[k]=v;
  else return;
  if(k==='rows')$('choiceCount').textContent=s.draft.rows.filter(Number.isInteger).length+' / 4 栏';
  if(k==='edits')e.target.closest('.item').querySelector(':scope > span').textContent=v.trim()?v:'此项还没有内容';
  if(k==='supplement')$('choiceCount').textContent='清单 '+R.listSize(s.draft)+' 项';
  syncFields(k==='rows')
 }
 drawer.addEventListener('input',input);drawer.addEventListener('change',input);
 dialog.addEventListener('change',input);
 function changeTime(target,undo=false){
  if(!target)return;
  dwell(true);clearTimeout(saveTimer);
  if(s.walk)s.pose={...walker.pose};
  undoPoint=undo?null:structuredClone(s);destination=null;
  if(s.walk)stopWalking();
  if(dialog.open)dialog.close();
  const previous=R.route(s);
  s=target;readingPlace=null;activeView=lastSet=lastCue='';
  window.LESSON.id=tracks[s.track]?.id||'ORBIT';
  if(s.track&&R.route(s)!==previous)futurePort.enter('person');
  walker.relocate(s.walk&&walker.valid(s.pose)?s.pose:atHome()?homePose:officePose);
  api.packKeys(!atHome()&&s.stage!=='homebound');
  if(s.walk)roam(false);else draw(true);
  if(!['night','morning'].includes(s.stage))foley('paper');
  if(!undo)toast('已到 '+U.time(s)+' · 可在时间线撤销')
 }
 function requestTime(kind,id){
  destination=R.seek(s,kind,id);if(!destination)return;
  if(!s.walk&&s.id===destination.id&&s.stage===destination.stage&&R.route(s)===R.route(destination)){
   dialog.close();destination=null;return
  }
  const lose=destination.path.length<R.submitted(s).length||s.stage==='play'&&s.mode!=='echo'&&
   (s.first||s.draft.note||s.draft.memo||s.draft.keys.length||s.draft.rows.length||s.draft.edits.length||
    s.draft.extra||s.draft.supplement||s.draft.clips.length)||['call','reflect','journal'].includes(s.stage);
  if(lose)overlay(Stationery.confirmation(s,destination));else changeTime(destination)
 }
 function dispatch(a,b,c,el){
  if(ending.dispatch(a))return;
  if(!menu&&intro.dispatch(a,b))return;
  if(a==='help'){overlay(U.help(menu?null:s,save.retained));return}
  if(a==='close'){dialog.close();return}
  if(a==='new'&&api){begin(false);return}
  if(a==='save'){download();return}
  if(!s||menu)return;
  if(a==='timeline'){
   const kind=['M','L','Q'].includes(b)?b:R.route(s)||'Q';
   overlay(Stationery.timeline(s,kind,undoPoint));
   if(!b)dialog.querySelector('[aria-current="step"]')?.scrollIntoView({block:'center'});
   updateTimeEdge();
   return
  }
  if(a==='time-edge'){
   const list=dialog.querySelector('.timeList');
   if(!list)return;
   const end=list.scrollTop+list.clientHeight>=list.scrollHeight-6;
   list.scrollTo({top:end?0:list.scrollHeight,behavior:api.reduced()?'instant':'smooth'});return
  }
  if(a==='seek'){requestTime(b,c);return}
  if(a==='confirm-time'){changeTime(destination);return}
  if(a==='undo-time'){changeTime(undoPoint,true);return}
  if((a==='letter'||a==='movie')&&s.stage==='journal'){
   ending.request(a,s,intro.confirmed);return
  }
  if(a==='title'){presentTitle();return}
  if(a==='orbi-pregame'||a==='orbi-debrief'){
   const mode=a==='orbi-pregame'?'pre_game':'post_game';
   agent.openWithMode(mode,{trigger:mode});return
  }
  if(a==='history'){
   overlay(U.history(s,Number(b)));
   dialog.querySelector('details[open]')?.scrollIntoView({block:'start'});return
  }
  if(a==='source'&&s.path[Number(b)]){overlay(U.source(s,Number(b),Number(c)));return}
  if(a==='transcript'&&s.stage==='play'&&atHome()){
   overlay('<h2 id="bookTitle">'+U.e(U.title(s))+'</h2>'+U.para(scenes[s.id].day+' · '+scenes[s.id].time,'fine')+
     R.lines(s).map(v=>U.para(v)).join('')+U.bar(U.primary('close','回到消息')));return
  }
  if(a==='restart'){confirmation();return}
  if(a==='walk'){
   s.view='';
   if(['morning','mail'].includes(s.stage)){s.stage='outbound';api.packKeys(true);foley('keys')}
   else if(s.stage==='leave')s.stage='homebound';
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
    s.stage=s.stage==='morning'?'mail':s.track==='L'?'play':'call';break;
   case 'put':s.stage='morning';break;
   case 'curtain':api.gestures.trigger('study');controls();return;
   case 'depart':
    if(!['morning','mail'].includes(s.stage))return;
    s.stage='outbound';api.packKeys(true);foley('keys');roam(true);return;
   case 'team':
    if(!R.start(s,b))return;
    window.LESSON.id=tracks[s.track].id;futurePort.enter('person');break;
   case 'note':case 'skipNote':
    if(s.mode!=='write')return;
    s.mode='task';break;
   case 'demo':{
    if(!R.demonstrate(s))return;
    sync();view();remember(true);sayTip();
    const ref=drawer.querySelector('.sample,.listTask');
    ref?.scrollIntoView({block:'nearest'});
    foley('paper');return
   }
   case 'pick':if(s.mode!=='task')return;d.keys=[b];ready();return;
   case 'toggle':{
    const key=R.letters.indexOf(b);
    if(d.keys.includes(b))d.keys.splice(d.keys.indexOf(b),1);else d.keys.push(b);
    d.keys.sort();
    el?.setAttribute('aria-pressed',String(d.keys.includes(b)));
    if(el)el.firstElementChild.textContent=d.keys.includes(b)?'✓':s.id==='M11'?'':b;
    if(s.id==='M09')view(true);
    else $('choiceCount').textContent='已选 '+d.keys.length+' 项';
    chime(484+key*27);syncFields(true);return
   }
   case 'row':
    d.rows[+b]=+c;
    el.parentElement.removeAttribute('aria-invalid');
    for(const button of el.parentElement.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button===el));
    $('choiceCount').textContent=d.rows.filter(Number.isInteger).length+' / 4 栏';
    syncFields(true);return;
   case 'rate':
    d[b]=d[b]===+c?null:+c;
    for(const [i,bt] of [...el.parentElement.children].entries()){
     bt.setAttribute('aria-pressed',String(bt===el&&d[b]!=null));
     bt.classList.toggle('lit',d[b]>i)
    }
    remember();return;
   case 'submit':ready();return;
   case 'retry':if(!R.learn(s.id)||s.mode!=='echo')return;s.mode='task';d.hints++;break;
   case 'next':{
    const old=s.id;
    if(!R.advance(s))return;
    if(R.learn(old)||cases[old].prompt&&d.note.trim())futurePort.notify('scene.handoff',{packId:LESSON.id,count:s.path.length,refs:d.clips.length});
    break
   }
   case 'return':if(s.stage!=='leave')return;s.stage='homebound';foley('pack');roam(true);return;
   case 'later':case 'reply':
    s.reply=a==='later'?'明早再看。':'已将未决事项记到明早。';s.stage='reflect';break;
   case 'feel':{
    if(s.stage!=='reflect')return;
    const panel=el.closest('.sense'),select=panel.querySelector('select');
    if(!select.value){select.focus();toast('先选一个你做过的场景。');return}
    const remove=s.checkin[b]?.value===+c&&s.checkin[b]?.id===select.value;
    s.checkin[b]=remove?null:{id:select.value,value:+c};
    panel.querySelectorAll('.mood').forEach(bt=>bt.setAttribute('aria-pressed',String(!remove&&bt===el)));
    remember();return
   }
   case 'again':s.again=s.again===+b?null:+b;
    for(const bt of el.parentElement.children)bt.setAttribute('aria-pressed',String(bt===el&&s.again!==null));
    remember();return;
   case 'journal':
    if(s.stage!=='reflect')return;
    s.stage='journal';futurePort.notify('scene.reflect',{packId:LESSON.id,count:s.path.length});
    futurePort.notify('scene.exit',{packId:LESSON.id,count:s.path.length});break;
   case 'open':open(b);return;
   case 'back':s.view='';break;
   case 'diff':
    if(!d.diff)d.hints++;
    d.diff=!d.diff;sync();view(true);remember();return;
   case 'flip':
    if(!api.moving){api.flip(s.view);foley('paper')}
    if(el){const p=api.page(s.view);el.textContent='翻动实物纸页 · '+(p.index+1)+' / '+p.count}return;
   case 'clip':addClip(b,c);return;
   case 'unclip':d.clips.splice(+b,1);sync();view(true);remember();return;
   default:return
  }
  if(['back','next'].includes(a))foley('paper');else if(!['phone','journal'].includes(a))chime(607);
  draw();
  if(a==='journal')ending.request('movie',s,intro.confirmed)
 }
 // Keep the selected text while the excerpt button is clicked.
 drawer.addEventListener('mousedown',e=>{
  if(e.target.closest('button[data-action^="clip:"]'))e.preventDefault()
 });
 document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-action]');if(!el||el.disabled)return;
  const [a,b,c]=el.dataset.action.split(':');
  if(ev.detail>1&&performance.now()-pressTime<340&&!['toggle','row','rate','again','feel','quiz-choice'].includes(a))return;
  pressTime=performance.now();dispatch(a,b,c,el)
 });
 document.addEventListener('keydown',ev=>{
  if(agent?.open||ending.active||ev.isComposing||ev.repeat||ev.defaultPrevented||dialog.open||ev.ctrlKey||ev.metaKey||ev.altKey)return;
  if(ev.target.matches('textarea,input,select,[contenteditable]'))return;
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
  else if(s.stage==='call')drawer.querySelector('[name=postscript]')?.focus();
  else dispatch('transcript')
 };
 window.openJournal=()=>dispatch('journal');
 try{
  api=await window.buildStudio(true);
  const reels=entryGate.take()||createReels(ORBI_FILES,ORBI_CINEMA,$('reels'),api.wake);
  window.cinema={
   render(a,m,n){if(!menu)return false;reels.tick(n);return true},
   get resting(){return menu&&reels.idleTitle},
   leave(){reels.leave();$('entryPoster').hidden=true},
   menu(){
    $('entryPoster').hidden=false;
    reels.title(api.reduced());
    reels.suspend(document.hidden);
    api.wake()
   },
   dispose:()=>reels.dispose()
  };
  document.addEventListener('visibilitychange',()=>{if(menu)reels.suspend(document.hidden)});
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
  walker=window.walker=createWalk({enter:landed,canMove:()=>!menu&&!!s?.walk&&!dialog.open&&!agent?.open,onPose:updateWalk});
  agent=createCompanion({
   opening:intro,
   freeze(){dwell(true);walker.stop();api.enable(false)},
   resume(){
    dwell();scrolling();api.wake();
    if(fromLetter){fromLetter=false;ending.request('letter',s,intro.confirmed);return}
    if(s.walk)walker.resume();
    else api.enable(!atHome()&&s.stage!=='leave'&&!['ride','corridor','lunch'].includes(shot()))
   },
   guide(n){
    if(ending.active||s.stage==='journal'||s.stage==='reflect'||s.stage==='call'||s.stage==='play'&&atHome())return;
    if(n===3&&['morning','mail'].includes(s.stage)){dispatch('depart');return}
    if(n===1&&s.stage==='leave'){dispatch('return');return}
    if(!s.walk)roam();walker.guide(n)
   },
   context:()=>({
    greet:s?U.title(s)+'。':'欢迎来到湾畔。',
    hint:s?U.recommendation(s):'点「开始体验」去家里查看手机。',
    coach:s?.stage==='play'?[...Internship.coach[s.id],U.recommendation(s)].join(' '):'',
    showExample:s?.stage==='play'&&!s.view&&s.mode==='task'&&R.learn(s.id)?()=>dispatch('demo'):null,
    advice:s?.stage==='journal'?CareerLetter.build(s,intro.confirmed).next:'',
    mail:s?.stage==='morning'?()=>dispatch('phone'):null,
    work:s?.track?'这次跟岗已完成 '+s.path.length+' 幕。点「工作记录」可以回看。':'到律所后可以选择诉讼或并购组。',
    review:s?.stage==='journal',
    route:'出门向右是律所，左边是家。'
   })
  });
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
    case 'scene.reflect':
     if(Number.isInteger(s.again))meta.pref=(s.track==='L'?ROTATION_TEXT.reflection:ROTATION.closing)[s.again];
     break;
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
  presentTitle();
  entryGate.bind(({kind})=>{
   if(!menu||dialog.open)return;
   if(kind==='play'&&save.current&&(save.current.track||save.current.stage!=='morning'))confirmation();
   else begin(kind==='resume')
  })
 }catch(err){console.error(err);entryGate.unavailable()}
})();
