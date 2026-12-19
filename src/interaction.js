// 道具阅读与界面示范。问答取自情景包，用户所选内容按原文导出，无模型、无业务评分。
// Start immediately when the local scripts are ready. The title can already receive input.
Promise.resolve().then(async function startTrial(){
try{await window.buildStudio(true)}catch(error){console.error(error);entryGate.unavailable();return}
const $=id=>document.getElementById(id),drawer=$('drawer'),pins=$('pins');
if(!window.studio){entryGate.unavailable();return}
let phase='launch',visited=false,clock='07:12';
// A source opened during revisions is still the same afternoon, not a
// second client arrival. An explicit interview replay is the exception.
function appointment(value,time){
 document.body.dataset.appointment=value;
 if(!/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(time))return;
 clock=time.padStart(5,'0');
 $('homeTime').textContent=clock;
 studio.offer.setTime(clock);studio.shiftTime(...clock.split(':').map(Number))
}
function resumeShift(){
 if(book.drafts.length)appointment('closed','17:30');
 else if(visited)appointment('now',studio.offer.info.agenda[1][0]);
 else if(checkedIn||studio.offer.accepted)appointment('later','08:50');
 else appointment(story?'later':'now','07:12')
}
function state(value){
 if(phase==='jobs'&&value!=='jobs'){studio.cancel('reply');resumeReply=false}
 phase=value;document.body.dataset.phase=value;
 document.body.dataset.diary=value!=='launch'&&book.drafts.length?'ready':'closed';
 if(value==='launch')appointment('now','07:12');
 else if(['work','read','report','compare'].includes(value)){
  visited=true;
  if(value==='read'&&which==='client')appointment('now',studio.offer.info.agenda[1][0]);
  else resumeShift()
 }else if(value==='review'||value==='evening')appointment('closed',value==='review'?'17:30':'18:00');
 else if(value==='roam'&&visited&&clock!=='18:00')resumeShift();
 $('petPanel').hidden=true;$('port').hidden=$('cover').hidden=phase!=='cover';
 $('launch').hidden=phase!=='launch';$('companion').hidden=phase==='launch';
 $('leave').hidden=['launch','roam'].includes(phase);
 $('leave').textContent='起身走动　↗';
 studio.enable(phase==='work');$('bar').hidden=pins.hidden=phase!=='work';
 drawer.hidden=['launch','roam','work','cover'].includes(phase);
 $('toast').hidden=true
}
state('launch');
let d=LESSON,which='',msg,focus='person',book=createBook(d),{refs,asked,requests}=book,attached={},ignoreUnload=false;
const slots=['chat','contract','bank'],slotTitles=()=>({client:'初访记录',chat:d.evidence[0].title,contract:d.evidence[1].title,bank:d.evidence[2].title,report:'工作底稿'});
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,t,k='secondary')=>'<button class="'+k+'" data-a="'+a+'">'+escape(t)+'</button>';
const row=(...a)=>'<div class="row">'+a.join('')+'</div>';

window.feedback=toast;function toast(line){$('toast').textContent=line;$('toast').hidden=false;clearTimeout(msg);msg=setTimeout(()=>$('toast').hidden=true,4000)}
function show(title,k,body,exit=true){
 drawer.innerHTML=(exit?btn('back','×','exit'):'')+'<div class="k">'+escape(k)+'</div><h2>'+escape(title)+'</h2>'+body;
 drawer.hidden=false;drawer.scrollTop=0;const x=drawer.querySelector('.exit');if(x)x.setAttribute('aria-label','回到桌面');
}
// The offer belongs to the trainee, not the client in the work sample.
// Other directions are previews; only the actual invitation starts a route.
let story=false,checkedIn=false,replying=false,resumeReply=false;
function chooseJob(n=0,expanded=false){
 if(!['cover','jobs','talk'].includes(phase)||!careers[n]||replying)return;
 const entering=phase!=='jobs',offer=studio.offer,mail=offer.info;
 futurePort.cancel();state('jobs');offer.change(n,expanded);journey.mark();
 const [title,style,desc,where,extra]=careers[n];
 orbi.wear(n?style:'jobseeker');orbi.expression();
 $('status').textContent=n?'职业方向　·　预览':clock+'　·　我的家';
 const roles='<div class="roles">'+careers.map(([name],i)=>btn('job-'+i,name,i===n?'secondary selected':'secondary')).join('')+'</div>';
 const selected=v=>'secondary priority'+(focus===v?' chosen':'');
 const invitation='<p class="intro">'+escape(mail.firm)+'　/　'+escape(mail.unit)+'</p>'+
  (visited?(book.drafts.length?'<p>这是早上的录用邮件。今天交过的底稿都收在见习手记里了。</p>':'<p>你已经报到，桌上的材料和笔记都还在。</p>'):offer.accepted?
    '<p>'+escape(mail.returnTo)+'</p>':
    '<p class="reportTo"><time>'+escape(mail.agenda[0][0])+'</time>会谈室报到　·　带教 '+escape(d.mentor)+'</p>')+
  (offer.expanded?'<ol class="agenda">'+mail.agenda.map(([time,task])=>'<li><time>'+escape(time)+'</time>'+escape(task)+'</li>').join('')+'</ol>':'')+
  (!visited?'<h3>初访时，你想先做什么？</h3>'+
   row(btn('priority-person','先听当事人',selected('person')),btn('priority-material','先翻材料',selected('material'))):'')+
  row(btn('accept',visited?'回律所继续实习　→':offer.accepted?'去隔壁律所报到　→':'接受 Offer，去报到　→','prime'))+
  '<div class="mailLinks">'+btn('agenda',offer.expanded?'返回录用邮件':'查看首日安排','link')+btn('home','放下手机','link')+'</div>';
 show(n?title:mail.title,n?'职业方向　/　仅供预览':offer.accepted?'实习 Offer　/　已接受':visited?'实习 Offer　/　已报到':'实习 Offer　/　录用通知',
  (n?'<p class="intro">'+escape(where)+'</p><blockquote>'+escape(desc)+'</blockquote><p>'+escape(extra)+'</p>'+
     row(btn('job-0','回到实习邮件','prime')):invitation)+
  '<div class="otherPaths"><h3>职业方向</h3>'+roles+'</div>'+
  '<p class="sub">'+(n?'方向预览，暂无可玩任务。':'虚构实习体验 · 非招聘信息。')+'</p>',false);
 for(const el of drawer.querySelectorAll('.priority'))el.setAttribute('aria-pressed',el.classList.contains('chosen'));
 if(entering){chime(782);studio.go('jobs',false,{ms:645})}
 else studio.wake()
}
function acceptOffer(){
 const offer=studio.offer;
 if(phase!=='jobs'||offer.index!==0||replying)return;
 const first=!offer.accepted&&!visited;
 offer.accept();journey.mark();
 if(!first){enter(focus);return}
 replying=true;chime(881);orbi.react(false,true);
 show('已接受实习邀请',offer.info.firm+'　/　已回复','<p>走吧。出门往左，隔壁橙色遮阳棚下就是律所。</p>',false);
 studio.animate('reply',820,()=>{},ok=>{
  replying=false;
  if(ok&&phase==='jobs'){
   if(agent.open)resumeReply=true;
   else enter(focus)
  }
 })
}
window.chooseJob=chooseJob;
window.offerDetails=()=>{if(phase==='jobs')chooseJob(0,studio.offer.index===0&&!studio.offer.expanded)};
function home(){
 futurePort.cancel();state('cover');journey.mark();orbi.wear('');orbi.expression();studio.go('dawn');
 $('status').textContent=clock+'　·　我的家';
 const {read,accepted}=studio.offer;
 const done=book.drafts.length>0;
 $('group').textContent='/　我的家';
 $('chatStart').textContent=done?'回看实习邮件':visited?'回律所继续':'这份工作做什么？';
 if(done){
  appointment('closed','18:00');
  $('status').textContent=clock+'　·　我的家';
  $('mailTitle').textContent='下班回家';
  $('message').textContent='早上还是一本空手记。想翻翻今天写下了什么吗？';
  $('skip').textContent='翻开见习手记　→';
  return
 }
 $('mailTitle').textContent=visited?'实习间歇':accepted?'已接受的邀请':read?'实习邮件':'一封新邮件';
 $('message').textContent=visited?'桌上的笔记还在。要回律所吗？':accepted?'走吧，隔壁就是律所。':'是隔壁律所发来的，打开看看？';
 $('skip').textContent=visited?'回看实习邮件　→':accepted?'查看实习安排　→':'查看实习 Offer　→'
}
// The desk at home reflects submitted versions, never an unsent edit.
// Read-only: reviewing the day must not re-enter a case or emit a handoff.
function openJournal(){
 if(phase!=='cover'||!book.drafts.length)return;
 const n=book.drafts.length,sent=book.drafts[n-1];
 const count=Object.keys(sent.refs).length;
 state('journal');orbi.expression();chime(522);
 studio.journal.journalPage({title:d.title,arrived:studio.offer.info.agenda[1][0],
  name:d.mentor,edition:n,count,questions:sent.questions.length,requests:sent.missing.length});
 $('status').textContent=clock+'　·　见习手记';
 const entries=sent.questions.map(q=>'<p>'+escape(q)+'</p>').join('');
 const origins=slots.filter(k=>sent.refs[k]).map(k=>{
  const r=sent.refs[k];
  return '<h3>'+escape(book.item(k).title)+'</h3><small>'+escape(book.place(r))+'</small><blockquote>'+escape(r.text)+'</blockquote>'
 }).join('');
 show('第一天实习',d.title+'　/　我的家',
  '<p class="sub">给'+escape(d.mentor)+'的交接意见　·　第 '+n+' 稿</p>'+
  '<blockquote class="dayMemo">'+escape(sent.note)+'</blockquote>'+
  '<h3>还要跟进的材料</h3><ul>'+sent.missing.map(s=>'<li>'+escape(s)+'</li>').join('')+'</ul>'+
  '<details><summary>初访追问 '+sent.questions.length+' 项　/　摘录 '+count+' 份</summary>'+entries+origins+'</details>'+
  (pref&&pref!=='跳过'?'<p class="sub">我在复盘时的选择：'+escape(pref)+'</p>':'')+
  row(btn('home','合上手记','prime'),btn('save','下载第 '+n+' 稿 TXT'))+
  '<p class="sub">手记记下最近一次交件。修改后尚未提交的内容，仍在律所的工作底稿里。</p>',false);
 studio.go('journal',false,{ms:870});journey.mark()
}
window.openJournal=openJournal;
$('skip').onclick=()=>book.drafts.length?openJournal():chooseJob(0);
$('chatStart').onclick=()=>{
 if(book.drafts.length)return chooseJob(0);
 if(visited){explore();walker.guide(3,()=>visit('sit'));return}
 state('talk');studio.go('calling');orbi.expression('talk',2460);
 show('是实习邀请！','Orbi　/　本地字幕','<blockquote>律所就在隔壁。今天跟着'+escape(d.mentor)+'接待来访者，把对方的说法和材料逐条核对。先看看邮件吧。</blockquote>'+
 row(btn('job-0','看看邮件','prime'),btn('orbi-pregame','问问 Orbi'))+row(btn('voice','使用语音'),btn('home','回到窗边')),false)
};
function hint(){
 if(phase==='roam'){
  if(walker.nearby)return $('near').textContent.slice(2)+'，按 E 或点击互动提示。';
  return walker.area==='lobby'?'走到桌边按 E 接手初访。要出门就转个身，走出大门。':'按住 W 前进，A 和 D 左右移动。拖动鼠标看四周，门会自己打开，进屋后走到桌边按 E。'
 }
 if(phase==='journal')return '可以在右边展开今天的追问和摘录，或者合上手记。';
 if(phase==='cover'&&book.drafts.length)return '点击手记或按 E 回顾今天。点手机还能翻看早上的邮件。';
 if(phase==='cover')return '点桌上的手机，或者按 E 查看律所发来的实习 Offer。';
 if(phase==='evening')return '你可以回到刚才的记录，也可以先把底稿带走。';
 if(phase==='jobs'&&studio.offer.accepted)return '再点一下手机，就能在邮件和首日安排之间切换。';
 if(phase==='jobs')return '点手机看首日安排。接受实习 Offer 后，我会带你去隔壁律所。';
 if(phase==='brief')return '带教的交办就在右边，想先做哪一步？';
 if(!asked.size)return '点圈装本，听听对面的人为什么来。';
 const n=Object.keys(refs).length;
 if(!n)return '翻一份材料，划出想留下的原话。';
 if(n===1)return '已经留下一条原话了。另一份材料怎么写？试试并排对照。';
 return '打开红色卷夹，看还要补什么，再写下给带教的意见。'
}
let said='早呀！我是 Orbi。手机上有一封来自湾畔律所的邮件。';
const menu=$('petPanel');
function speak(line,withChat=false){
 said=line;orbi.expression('talk',2160);menu.hidden=false;
 menu.innerHTML='<b>Orbi　·　海湾陪伴</b>'+btn('closepet','×','exit')+'<p>'+escape(line)+'</p>'+
  (withChat?row(btn('open-chat','和 Orbi 聊聊','prime'),btn('hint','我该做什么')):row(btn('hint','我该做什么'),btn('again','再说一遍')))+
  row(btn('rest','先安静一下'),btn('hidepet','收起'))
}
window.petMenu=()=>{if(agent.open)return;if(phase==='roam')return agent.toggle();if(['talk','phone'].includes(phase))return;chime();speak(hint())};
function toggle(id,fn){
 const b=$(id);b.onclick=()=>{const v=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',v);fn(v)}
}
if($('mute').getAttribute('aria-pressed')==='true'){muteGame(true);futurePort.mute(true)}
toggle('mute',v=>{window.cinema?.mute(v);muteGame(v);futurePort.mute(v);entryGate.setLabel($('mute'),v)});
toggle('still',entryGate.setMotion);
const walker=window.walker=createWalk({enter:visit,canMove:()=>phase==='roam'&&!agent.open,onPose:()=>journey.mark()});
const agent=createCompanion({
 freeze:()=>{walker.stop();menu.hidden=true;studio.enable(false)},
 resume:()=>{
  studio.enable(phase==='work');
  if(resumeReply&&phase==='jobs'){resumeReply=false;enter(focus)}
  else walker.resume()
 },
 guide:n=>{if(!walker.active)explore();walker.guide(n)},
 context:()=>({
  mail:phase==='talk'?()=>chooseJob(0):null,
  reflect:phase==='evening'&&!eveningMode?rememberChoice:null,
  greet:phase==='roam'?(walker.area==='lobby'?'这里是会谈室。':walker.area==='study'?(book.drafts.length?'你的见习手记还在窗边。':'手机就在家里的窗边书桌上。'):walker.pose.z< -7?'这里能望见整座桥。':'想去哪里走走？'):phase==='cover'?(book.drafts.length?'来翻翻见习手记吧。':'桌上的手机收到了实习邮件。'):phase==='evening'?'今天辛苦了。':'我在。你已经摘录了 '+Object.keys(refs).length+' 份材料。',
  hint:hint(),
  work:'本局初访已经追问 '+asked.size+' 次，摘录 '+Object.keys(refs).length+' / 3 份材料，选了 '+requests.size+' 个补件项。'+(book.drafts.length?'已留存 '+book.drafts.length+' 稿，离开前记得导出 TXT。':'还没有交件。'),
  route:phase==='roam'?(walker.area==='lobby'?'朝桌子走近，按 E 入座；背后是出口。':'看小地图，左边是家，右边是律所，中间的路通往栈桥。按 1 到 4，我会带路；按 WASD 可以自己接着走。'):'点左上角「起身走动」或按 WASD 就能继续散步。'
 })
});
// Bridge only a manually requested voice session at home (trial:game -> trial:voice) to Orbi Agent
window.addEventListener('trial:game',async event=>{
 const detail=event.detail;
 if(!detail||detail.version!==1||detail.type!=='call.request')return;
 if(!agent.connected)return; // Leave the original v1 host and local timeout alone.
 const sid=detail.session;
 const reply=(type,payload={})=>window.dispatchEvent(new CustomEvent('trial:voice',{detail:{version:1,session:sid,type,payload}}));
 reply('call.ready');
 reply('call.caption',{text:'正在结合你的职业档案整理试玩建议…'});
 try{
  const res=await agent.requestProactive({
   trigger:'pre_game',
   scene:detail.payload?.opening==='future_monday'?'来自未来的电话 · 家中窗边':'Orbi 家中实习引导',
   packId:detail.payload?.packId||d.id,
   saveToHistory:false
  });
  if(res?.message)reply('call.caption',{text:res.message.slice(0,170)});
  setTimeout(()=>{
   reply('context.ready',{
    startAt:res?.startAt==='material'?'material':'person',
    summary:(res?.summary||res?.message||'先体验律所助理初访，观察自己的工作体感。').slice(0,90),
    packId:res?.packId||d.id,
    recommendations:Array.isArray(res?.recommendations)?res.recommendations:[]
   });
  },900);
 }catch{
  reply('call.error');
 }
});

// Proactive idle nudge in roam phase (gentle, once per roam session)
let idleNudgeTimer=0,idleNudgeShown=false;
function resetIdleNudge(){
 clearTimeout(idleNudgeTimer);
 if(!agent.canShare||phase!=='roam'||agent.open||idleNudgeShown)return;
 idleNudgeTimer=setTimeout(()=>{
  if(!agent.canShare||document.hidden||phase!=='roam'||agent.open||idleNudgeShown||walker.guiding)return;
  idleNudgeShown=true;
  // A hint may offer a chat; only a user's action asks for a remote turn.
  speak(hint(),true)
 },45000);
}
document.addEventListener('pointerdown',resetIdleNudge,{passive:true});
document.addEventListener('keydown',resetIdleNudge,{passive:true});

function syncReflectToAgent(extra={}){
 agent.sendGameEvent('scene.reflect',{
  packId:d.id,
  packTitle:d.title,
  pref,
  asked:Array.from(asked,i=>d.ask[i]?.[0]||''),
  evidenceSlots:slots.filter(k=>refs[k]).map(k=>book.item(k).title),
  pairs:book.pairs.map(([k,x])=>book.item(k).title+' / '+book.item(x).title),
  draftCount:book.drafts.length,
  ...extra
 });
}
function explore(){
 futurePort.cancel();reader.leave();state('roam');
 walker.show();orbi.wear(walker.area==='lobby'?'lawyer':walker.area==='study'?'jobseeker':'');orbi.expression();
 $('group').textContent='/　法律职业体验';resetIdleNudge()
}
function visit(site){
 if(phase!=='roam'||agent.open)return;
 if(site==='pier'){agent.atPlace();return}
 if(site==='sit'&&story&&!visited&&!checkedIn&&!studio.offer.accepted){
  welcome(false);return
 }
 walker.leave();
 if(site==='home'){
  home();orbi.expression('talk',1900)
 }else if(site==='sit'){
  if(visited){$('group').textContent='/　'+d.group;work();return}
  if(!checkedIn)futurePort.enter(focus);
  brief()
 }
}
$('leave').onclick=explore;
// Returning to the title must not touch uploaded files, voice settings or the
// exercise itself. A replay always starts on the pier axis, not in a doorway.
const journey=createJourney(d,()=>({book,phase,pose:walker.pose,visited,focus,which,job:studio.offer.index,mailRead:studio.offer.read,mailExpanded:studio.offer.expanded,accepted:studio.offer.accepted,checkedIn,story,afterWork:clock==='18:00',pref,partners:reader.partners()}),
 ()=>toast('浏览器无法保存最新修改，请下载底稿。'));
let tipTimer=0,loadedCheckpoint=false;
function progress(){
 const check=journey.read(),q=check?.route;
 if(!q||!walker.valid(q.pose))return '';
 if(q.phase==='journal')return check.notes?.drafts?.length?'见习手记':'我的家';
 if(q.phase==='evening')return '下班复盘';
 if(['review','read','report','compare','work','brief'].includes(q.phase))return d.title;
 if(q.phase==='jobs'||q.pose.x< -3.62&&q.pose.z<.45)return q.accepted?'我的家':'实习邮件';
 return q.pose.z< -7.47?'望海栈桥':q.pose.x>3.62&&q.pose.z<.45?'湾畔律所':'湾畔街区'
}
function hush(){
 clearTimeout(tipTimer);$('welcome').hidden=true
}
function goHome(open=false){
 walker.guide(1,()=>{
  if(phase==='roam'&&walker.nearby==='home'){
   visit('home');if(open)chooseJob(0)
  }
 })
}
function welcome(landed){
 const b=$('welcome');
 b.textContent=visited?'回律所，继续刚才的工作？　→':studio.offer.accepted?'已经回复邮件了，去隔壁律所报到？　→':ORBI_CINEMA.hello;
 b.hidden=false;
 orbi.expression('talk',2220);
 if(!studio.reduced())orbi.react(false,true);
 b.classList.toggle('justLanded',landed);
 clearTimeout(tipTimer);tipTimer=setTimeout(hush,8600)
}
$('welcome').onclick=()=>{
 hush();if(phase!=='roam'||agent.open)return;
 if(visited||studio.offer.accepted)walker.guide(3,()=>visit('sit'));
 else goHome()
};
function enterBay(kind,landed){
 if(phase!=='launch')return;
 const saved=journey.read();
 if(saved&&!loadedCheckpoint&&walker.valid(saved.route.pose)){
  const choice=journey.restore(book,saved);
  ({visited,focus,pref}=choice);studio.offer.restore(saved.route);checkedIn=visited||saved.route.checkedIn===true;studio.sync(book)
 }
 loadedCheckpoint=true;
 const resume=kind==='resume'&&saved&&walker.valid(saved.route.pose);
 const q=resume?saved.route:null;
 story=resume?q.story===true:kind!=='free';
 resumeShift();
 if(q?.afterWork===true&&book.drafts.length)appointment('closed','18:00');
 walker.relocate(q?.pose);explore();
 if(resume){
  $('walkHelp').hidden=true;
  const scene=q.phase;
  if(['jobs','cover','talk','phone','journal'].includes(scene)){
   walker.leave();home();
   if(scene==='journal')openJournal();
   if(scene==='jobs')chooseJob(Number.isInteger(q.job)&&careers[q.job]?q.job:0,q.mailExpanded===true)
  }else if(['brief','work','read','compare','report','review','evening'].includes(scene)){
   walker.leave();
   $('group').textContent='/　'+d.group;
   if(scene==='brief')brief();
   else{
    work();
    if(scene==='evening'&&book.drafts.length)evening();
    else if(scene==='review'&&book.drafts.length)review();
    else if(scene==='report'||scene==='evening'||scene==='review')pick('report');
    else if(scene==='compare'&&slots.includes(q.which)&&Array.isArray(q.partners)&&q.partners.length===2&&
     q.partners.includes(q.which)&&q.partners.every(k=>slots.includes(k))&&q.partners[0]!==q.partners[1])
      compare(q.which,q.partners.find(k=>k!==q.which));
    else if(['compare','read'].includes(scene)&&Object.hasOwn(slotTitles(),q.which))pick(q.which)
   }
  }
  if(scene==='roam'&&story&&!checkedIn)welcome(false);
 }else if(kind==='jobs')goHome(true);
 else if(kind==='play')welcome(landed);
 journey.mark()
}
function buildCinema(){
 window.cinema=createCinema(studio,{progress,leave:enterBay});
 cinema.mute($('mute').getAttribute('aria-pressed')==='true')
}
$('returnBay').onclick=()=>{
 if(phase!=='roam'||agent.open)return;
 window.entryVoice.cancel();
 hush();journey.mark();journey.stash();walker.leave();futurePort.cancel();
 state('launch');orbi.expression();orbi.wear('');cinema.menu()
};
document.addEventListener('keydown',e=>{if(phase==='roam'&&e.code==='KeyC')hush()},true);
$('companion').addEventListener('click',hush,true);
window.addEventListener('orbit:step',hush);

// Return control without a cut. Editor keys are deliberately not mapped to locomotion.
document.addEventListener('keydown',e=>{
 if(phase==='roam'||phase==='launch'||agent.open||$('reading').open||e.isComposing||e.repeat||
    e.target.matches('input,textarea,select,[contenteditable]')||e.metaKey||e.ctrlKey||e.altKey)return;
 if(/^Key[WASD]$/.test(e.code))explore()
},true);

function callPanel(s,local=true){
 const person=phase==='phone';
 if(!person)orbi.expression(local?'talk':'',1600);
 show(person?'一年后的你':'Orbi',clock+'　/　'+s,'<blockquote id="subtitles">'+
  (local?(person?'喂，听得见吗？我是一年后的你。今天是你毕业后的第一个星期一。':'今天试一份初访工作吧。你可以选从哪儿开始。'):'等待对方的字幕。')+
  '</blockquote><p>这次你想先听当事人讲一遍，还是先自己翻一翻？</p>'+row(btn('person','先听当事人','prime'),btn('material','先翻材料'))+row(btn('home','结束并回到窗边')),false)
}
function answer(){if(phase!=='cover')return;state('phone');studio.go('answer');callPanel('等待语音端',false);futurePort.start()}
window.answerCall=answer;$('start').onclick=answer;
window.addEventListener('trial:view',e=>{
 if(!['phone','talk'].includes(phase))return;
 const {type,payload:p}=e.detail;
 if(type==='fallback')callPanel('本地字幕 · 未连接语音');
 if(type==='live')callPanel('语音端已接管',false);
 if(type==='caption'&&$('subtitles'))$('subtitles').textContent=p.text;
 if(type==='review'){
  focus=p.startAt;orbi.expression();
  show('从这里开始吗？','确认入口','<blockquote>'+escape(p.summary||'先体验一份初访工作。')+'</blockquote><p>当前情景　'+escape(d.title)+' · '+escape(d.role)+'</p>'+(p.packId&&p.packId!==d.id?'<p>建议的材料包未加载，请选择当前情景的入口。</p>':'')+row(btn(focus,focus==='material'?'先翻材料':'先听当事人','prime'),btn(focus==='material'?'person':'material','换个顺序'),btn('home','返回')),false)
 }
});
function brief(){
 const mail=studio.offer.info;
 if(!checkedIn)agent.sendGameEvent('scene.enter',{packId:d.id,packTitle:d.title,startAt:focus});
 const material='先看'+(d.evidence[1].title.length<=7?d.evidence[1].title:'第一份材料');
 checkedIn=true;appointment('later','08:50');orbi.wear('lawyer');studio.go('overview');
 state('brief');orbi.expression();said='欢迎来到会谈室。';journey.mark();
 $('group').textContent='/　'+d.group;$('status').textContent='08:50　·　律所报到';
 show(d.title,mail.firstDay+'　/　'+d.mentor+'的交办',
  '<p class="sub">'+escape(d.role)+' · 本地教学模拟</p><p>'+escape(mail.welcome)+'</p>'+
  '<blockquote>'+escape(d.task)+'</blockquote><p>'+escape(d.meeting)+'　初访 · '+escape(d.client)+'</p>'+
  row(btn('begin',focus==='material'?material:'先听当事人','prime'),btn('other-first',focus==='material'?'先听当事人':material))+
  row(btn('table','先看看桌面','link')),false)
}
function enter(where){
 if(!['phone','jobs','talk'].includes(phase))return;
 focus=where;
 const arrive=checkedIn?null:futurePort.deferEntry(where);
 if(!visited)appointment('later','08:50');
 if(!studio.offer.accepted&&phase!=='jobs')story=false;
 explore();journey.mark();
 walker.guide(3,()=>{
  if(phase!=='roam'||walker.nearby!=='sit')return;
  walker.leave();
  if(visited){$('group').textContent='/　'+d.group;work();return}
  arrive?.();brief()
 })
}
const reader=makeReader({drawer,escape,btn,row,show,toast,model:()=>book,choose:pick,compare,refresh});
function status(){
 const when=book.drafts.length?(phase==='read'&&which==='client'?clock+' 回看初访':clock+' 修订'):d.meeting;
 $('status').textContent='已摘录 '+Object.keys(refs).length+' / 3　·　'+when
}
function work(){
 visited=true;reader.leave();state('work');which='';orbi.wear('legal');orbi.expression();
 const info=slotTitles();pins.innerHTML=Object.keys(info).map((k,i)=>'<button id="pin-'+k+'" data-a="view-'+k+'" class="'+(refs[k]?'got':'')+'">'+(refs[k]?'✓ ':'')+(i+1)+' · '+escape(info[k])+'</button>').join('');
 status();studio.go('work');
}
function pick(k,trace=false){
 if(!Object.hasOwn(slotTitles(),k)||!['brief','work','read','report','review','compare','evening'].includes(phase))return;
 reader.leave();which=k;state(k==='report'?'report':'read');
 orbi.expression();status();drawer.scrollTop=0;
 studio.go(k);futurePort.notify('scene.focus',{packId:d.id,slot:k});
 details(false,trace||!!refs[k])
}
window.legalPick=pick;
function compare(k,x){
 if(!slots.includes(k)||!slots.includes(x)||k===x)return;
 state('compare');which=k;status();
 const keys=[k,x].sort((a,b)=>slots.indexOf(a)-slots.indexOf(b));
 book.pair(k,x);reader.render(keys);studio.go('compare',false,{keys});
 futurePort.notify('scene.focus',{packId:d.id,slot:k});
 agent.sendGameEvent('scene.compare',{packId:d.id,packTitle:d.title,pair:[book.item(k).title,book.item(x).title]})
}
function refresh(k){
 status();
 if(phase==='compare')reader.render(reader.partners());
 else details(true)
}
function attachments(k){
 return '<details id="attachments"><summary>本地附件　'+(attached[k]?'已挂载':'可选')+'</summary><p class="sub">仅查看已脱敏的 PDF、PNG 或 JPG（≤25 MB）。不识别文字，摘录只来自情景包。</p>'+
  row(btn('attach','选择文件'),attached[k]?btn('read','查看原件'):'' )+'</details>'
}
function quoteLinks(records=refs){
 return slots.map(k=>{
  const a=book.item(k),r=records[k],ok=book.valid(r);
  return '<div class="ref">'+btn('trace-'+k,a.no+'　'+a.title+(ok?'　↗':' · 待摘录'),'link')+
  (ok?'<div class="quote">'+escape(r.text)+'</div><small>'+escape(book.source(r))+'</small>':r?'<p>来源有变化，需重选</p>':'')+'</div>'
 }).join('')
}
function details(keep=false,trace=false){
 const old=drawer.scrollTop,k=which;
 if(k==='client'){
  show('初访记录',d.client+'　/　'+d.meeting,'<blockquote>'+escape(d.request)+'</blockquote><p class="sub">当事人陈述 · 本地字幕。点问题追问，不代表事实已核实。</p>'+
    d.ask.map(([q,a],i)=>btn('ask-'+i,(asked.has(i)?'✓　':'')+q,asked.has(i)?'option sel':'option')+
    (asked.has(i)?'<p class="answer" data-answer="'+i+'">'+escape(a)+'</p>':'')).join('')+
    row(btn('back','回到桌面'),btn('view-chat','查看首份材料','prime')))
 }else if(k==='report'){
  show('初访工作底稿',d.id+'　/　交给'+d.mentor,
   '<p class="sub">'+escape(d.meeting)+'　·　'+escape(d.client)+'</p>'+
   '<details><summary>当事人陈述 · 已追问 '+asked.size+' 项</summary><p>'+escape(d.request)+'</p>'+
   Array.from(asked,i=>'<p>'+escape(d.ask[i].join(' — '))+'</p>').join('')+btn('view-client','回笔录')+'</details>'+
   '<div id="refs"><h3>原文出处　'+Object.keys(refs).length+' / 3</h3>'+quoteLinks()+
    (book.history.length?btn('undo','撤销上次摘录操作','link'):'')+'</div>'+
   '<div id="requests"><h3>仍待提供</h3>'+d.requests.map((s,j)=>'<label><input type="checkbox" data-r="'+j+'" '+(requests.has(j)?'checked':'')+'> '+escape(s)+'</label>').join('')+'</div>'+
   '<h3><label for="memo">给带教的意见</label></h3><textarea id="memo" maxlength="800" placeholder="目前能说明什么？还不能确定什么？下一步向谁核实？">'+escape(book.note)+'</textarea>'+
   row(btn('back','继续调查'),book.drafts.length?btn('review','回看第 '+book.drafts.length+' 稿','link'):'',btn('deliver',book.drafts.length?'提交修订稿':'交给带教','prime'))+
   (journey.allowed()?'<label class="retention"><input id="keepMemo" type="checkbox" '+(journey.retain?'checked':'')+'> 在这台电脑保留文字底稿和修订稿</label>':'')+
   '<p class="sub">教学模拟 · 不对外发送。附件不存档，关页前请导出。</p>'+btn('save','下载当前底稿 TXT','link'));
 }else reader.render([k],attachments(k),trace);
 if(keep)drawer.scrollTop=old
}
function deliver(){
 if(phase!=='report')return;
 const issue=book.problem();
 if(issue){
  const dest=$(issue==='stale'?'refs':issue==='note'?'memo':issue);
  dest.scrollIntoView({block:'center'});
  if(issue==='note')dest.focus();
  toast(({refs:'至少摘一条原话。点材料标题回到来源。',stale:'来源有变化，需重选。',requests:'请勾一项仍待提供的材料。',note:'请给带教留下一句自己的判断。'})[issue]);return
 }
 if(!book.deliver()){toast('和上次交件相同，没有重复提交。');return}
 futurePort.notify('scene.handoff',{packId:d.id,evidenceCount:Object.keys(refs).length,requestCount:requests.size});
 agent.sendGameEvent('scene.handoff',{
  packId:d.id,
  packTitle:d.title,
  evidenceCount:Object.keys(refs).length,
  evidenceSlots:slots.filter(k=>refs[k]).map(k=>book.item(k).title),
  requestCount:requests.size,
  draftCount:book.drafts.length
 });
 chime(820);review()
}
function review(){
 if(!book.drafts.length)return;
 const n=book.drafts.length,sent=book.drafts.at(-1),change=book.diff(),missing=slots.filter(k=>!sent.refs[k]);
 reader.leave();
 state('review');which='report';orbi.wear('lawyer');studio.go('review');
 $('status').textContent='17:30　·　模拟交件';
 const delta=change.length?'<h3>两稿对照</h3><div class="diff"><b>第 '+(n-1)+' 稿</b><b>第 '+n+' 稿</b>'+
 change.map(([label,before,after])=>'<strong>'+escape(label)+'</strong><span>'+escape(before)+'</span><span>'+escape(after)+'</span>').join('')+'</div>':'';
 show('第 '+n+' 稿 · 交件回看',d.mentor+'　/　教学模拟 · 未对外发送',
  (book.changed?'<p class="sub">这是已交稿。未提交的修改还在工作底稿中。</p>':'')+
  '<blockquote>'+escape(sent.note)+'</blockquote>'+
  '<div class="receipt"><b>'+escape(d.mentor)+' · 接手反馈</b><p>'+escape(d.report)+'</p></div>'+
  row(btn('save','下载 TXT'),btn('revise','返回修改'),btn('after','下班复盘','prime'))+delta+
  '<h3>可回查的出处</h3>'+quoteLinks(sent.refs)+
  (missing.length?'<p class="sub">尚未引用：'+escape(missing.map(k=>book.item(k).title).join('、'))+'。可以返回继续核对。</p>':'')+
  '<h3>仍待提供</h3><p>'+escape(sent.missing.join('、'))+'</p>'+
  '<details><summary>展开带教参考 · 非自动评分</summary>'+
  d.evidence.map((a,i)=>'<h3>'+escape(a.title)+'</h3><blockquote>'+escape(a.lines[a.quote])+'</blockquote><b>可以说明</b><p>'+escape(a.finding)+'</p><b>仍需注意</b><p>'+escape(a.limit)+'</p>'+btn('source-'+slots[i],'回到参考段落')).join('')+'</details>',false)
}
function save(){
 const submitted=phase==='review'||phase==='journal';
 const a=document.createElement('a'),text=book.report(submitted);
 a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));
 a.download=submitted?'见习手记_第'+book.drafts.length+'稿.txt':'见习手记_工作底稿.txt';a.click();if(text===book.report())book.saved();setTimeout(()=>URL.revokeObjectURL(a.href),1800)
}
let pref='',eveningMode='';
const interests=['再追问','对照材料','都不想','还不确定','跳过'];
function rememberChoice(choice){
 if(phase!=='evening'||!interests.includes(choice))return;
 if(pref!==choice){pref=choice;syncReflectToAgent();journey.mark()}
 evening()
}
function evening(mode=''){
 if(!book.drafts.length)return;
 const back=phase!=='evening';state('evening');eveningMode=mode;
 if(back){studio.go('evening');syncReflectToAgent()}
 $('status').textContent='18:00　·　下班手记';
 orbi.wear(mode==='jobs'?'jobseeker':'');orbi.expression('talk',1660);
 said='刚才哪一步，你还愿意再做一次？';
 const next=pref==='再追问'?'回笔录看看，还能追问什么？':pref==='对照材料'?'并排核对两份来源，再改动一处摘录。':'也可以先带走作品，不选下一项。';
 const facts='<div class="journey">'+
  btn('view-client','初访 · 实际追问 '+asked.size+' 项　↗','link')+
  Array.from(asked,i=>'<p>'+escape(d.ask[i][0])+'</p>').join('')+
  slots.filter(k=>refs[k]).map(k=>btn('trace-'+k,book.item(k).no+'　'+book.item(k).title+' · '+book.place(refs[k])+'　↗','link')).join('')+
  book.pairs.map(([k,x])=>btn('replay-'+k+'-'+x,'曾并排打开 · '+book.item(k).title+' / '+book.item(x).title+'　↗','link')).join('')+
  btn('review','提交 '+book.drafts.length+' 稿 · '+(book.drafts.length>1?'查看修订差异':'交件回看')+'　↗','link')+'</div>';
 show(mode?'下一站':'第一天实习 · 下班手记','Orbi　/　本局回顾 · 不作职业测评',
  mode?'<p>以下是练习方向，没有接入招聘和职业分析服务。</p>'+careers.map(([t,wear,detail,place,x],i)=>'<details><summary>'+t+(i?' · 预览':' · 可体验')+'</summary><p>'+place+' · '+detail+'</p><p>'+x+'</p></details>').join('')+
   '<h3>求职准备</h3><p>从目标机构官网、律协或高校就业网查岗位说明，记下来源、核验日期和要求。把这份模拟底稿中可展示的步骤整理成一次面试练习。</p>'+row(btn('after','返回手记'),btn('save','带走底稿','prime')):
   facts+'<h3>'+said+'</h3><div class="roles">'+interests.map((v,i)=>btn('pref-'+i,v,'secondary'+(pref===v?' selected':''))).join('')+'</div>'+
   (pref?'<p>'+next+'</p>':'')+
   row(btn('orbi-debrief','和 Orbi 复盘'),btn('save','下载底稿','prime'),btn('careers','职业方向'))+
   '<p class="sub">'+(agent.canShare?'已开启游戏记录授权，提交次数与选择将参与复盘，底稿正文不会同步。':'选择随本局底稿保存，不会用于自动评分或岗位推荐。')+'</p>'+
    row(btn('return-home','回家翻手记'),btn('retry',pref==='再追问'?'重试访谈':'重试对照'),btn('revise','回到工作'))+
    btn('restart','重新开始','link'),false)
}
drawer.oninput=e=>{if(e.target.id==='memo'){book.note=e.target.value;studio.sync(book,'memo')}};
drawer.onchange=e=>{
 if(e.target.id==='keepMemo'){
  const keep=e.target.checked;
  if(!journey.keep(keep))toast(keep?'浏览器无法保存，请下载底稿。':'无法清除旧副本，请检查浏览器的本机存储。');
  e.target.checked=journey.retain;return
 }
 if(e.target.dataset.r!=null){
 const i=+e.target.dataset.r;
 if(e.target.checked)requests.add(i);else requests.delete(i);
 studio.sync(book,'report')
}};
document.addEventListener('click',e=>{
 let a=e.target.closest('[data-a]')?.dataset.a;if(!a)return;
 if(a.startsWith('job-'))chooseJob(+a.slice(4));
 else if(a==='agenda')window.offerDetails();
 else if(a==='accept')acceptOffer();
 else if((a==='priority-person'||a==='priority-material')&&phase==='jobs'){
  focus=a.slice(9);
  for(const b of drawer.querySelectorAll('.priority')){
   const on=b.dataset.a===a;b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',on)
  }
  chime(612);journey.mark()
 }
 else if(a==='home')home();
 else if(a==='return-home'&&phase==='evening'){explore();goHome()}
 else if(a==='voice'){callPanel('等待语音端',false);futurePort.start('orbi')}
 else if(a==='orbi-pregame')agent.openWithMode('pre_game',{trigger:'pre_game'});
 else if(a==='orbi-debrief')agent.openWithMode('post_game',{trigger:'post_game',extraNote:agent.canShare&&pref?'用户下班自评倾向：'+pref:''});
 else if(a==='open-chat'){menu.hidden=true;agent.toggle()}
 else if(a==='hint')speak(hint());
 else if(a==='again')speak(said);
 else if(a==='rest')orbi.sleep(true);
 else if(a==='hidepet')orbi.hide();
 else if(a==='closepet'){menu.hidden=true;orbi.expression()}
 else if(a==='material'||a==='person'||a==='end')enter(a==='end'?'person':a);
 else if(a==='begin'||a==='other-first'){
  if(a==='other-first')focus=focus==='person'?'material':'person';
  chime(696);
  pick(focus==='person'?'client':'contract')
 }
 else if(a==='table'||a==='back')work();
 else if(a.startsWith('view-'))pick(a.slice(5));
 else if(a.startsWith('ask-')){
  const j=+a.slice(4),first=!asked.has(j);asked.add(j);orbi.nod();studio.sync(book,'client');details(true);
  drawer.querySelector('[data-answer="'+j+'"]').scrollIntoView({block:'nearest'});
  if(first){
   futurePort.notify('scene.question',{packId:d.id,index:j});
   agent.sendGameEvent('scene.question',{packId:d.id,packTitle:d.title,index:j,question:d.ask[j][0]})
  }
 }
 else if(a.startsWith('trace-'))pick(a.slice(6),phase==='review'?'receipt':true);
 else if(a.startsWith('source-')){
  const k=a.slice(7),i=book.item(k).quote;pick(k);studio.reveal(k,book.whole(k,i));
  const line=drawer.querySelector('[data-line="'+i+'"]');line.classList.add('reference');line.scrollIntoView({block:'center'});
  toast('带教参考 · 未更改你的摘录')
 }
 else if(a==='deliver')deliver();
 else if(a==='revise')pick('report');
 else if(a==='save')save();
 else if(a==='single')pick(which);
 else if(a==='review')review();
 else if(a==='after')evening();
 else if(a==='careers')evening('jobs');
 else if(a.startsWith('pref-'))rememberChoice(interests[+a.slice(5)]);
 else if(a==='retry'){if(pref==='再追问')pick('client');else compare('chat','contract')}
 else if(a.startsWith('replay-'))compare(...a.split('-').slice(1));
 else if(a==='restart'){if(!book.dirty||confirm('还有未导出的记录。放弃本局，重新开始？')){ignoreUnload=true;journey.clear();location.reload()}}
 else if(a==='attach')$('paperAttach').click();
 else if(a==='read')read();
 else reader.action(a);
});
$('reset').onclick=()=>studio.reset();$('handover').onclick=()=>pick('report');
document.addEventListener('keydown',e=>{
 if(agent.open||$('reading').open||e.isComposing||e.defaultPrevented)return;
 // Esc puts the folder down even while the memo or a checkbox has focus.
 // IME composition, typing and native undo stay in the editor.
 if(e.key==='Escape'&&e.repeat)return;
 if(e.target.matches('input,textarea,select,[contenteditable]')&&
    !(phase==='report'&&e.key==='Escape'&&drawer.contains(e.target)))return;
 if(e.code==='KeyE'&&!e.defaultPrevented&&!e.repeat&&phase==='cover'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();$('skip').click();return}
 if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&['work','cover','jobs'].includes(phase)){
  studio.gestures.trigger(phase==='work'?'lobby':'study');return
 }
 if(e.key==='Escape'){
  if(!menu.hidden){menu.hidden=true;orbi.expression()}
  else if(phase==='cover'||phase==='work')$('leave').click();
  else if(['phone','talk','jobs','journal'].includes(phase))home();
  else if(phase==='compare')pick(which);
  else if(phase==='read'&&$('partners')&&!$('partners').hidden)$('partners').hidden=true;
  else if(phase==='read'&&$('attachments')?.open)$('attachments').open=false;
  else if(phase==='evening')eveningMode?evening():review();
  else if(['read','report','review','brief'].includes(phase))work();
  return
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&['read','report','compare'].includes(phase)){
  e.preventDefault();reader.undo();return
 }
 if(!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&['work','read','report','compare'].includes(phase)&&/^[1-5]$/.test(e.key))pick(['client',...slots,'report'][Number(e.key)-1])
});
$('paperAttach').onchange=e=>{
 const f=e.target.files[0];if(!f)return;
 if(!['application/pdf','image/png','image/jpeg'].includes(f.type)||f.size>25*1024*1024)return toast('请选用 25 MB 以内的 PDF / JPG / PNG。');
 if(attached[which])URL.revokeObjectURL(attached[which].url);
 attached[which]={type:f.type,url:URL.createObjectURL(f)};e.target.value='';details(true);$('attachments').open=true;read()
};
function read(){const f=attached[which];if(!f)return;const o=document.createElement(f.type==='application/pdf'?'object':'img');if(o.tagName==='OBJECT'){o.type=f.type;o.data=f.url;o.textContent='此浏览器不支持内嵌 PDF，请换用图片。'}else o.src=f.url;$('pagebody').replaceChildren(o);$('reading').showModal()}
$('backread').onclick=()=>$('reading').close();$('reading').onclose=()=>$('pagebody').replaceChildren();
$('loadPack').onclick=()=>$('inFile').click();
$('inFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  try{
   if(file.size>500000)throw Error('情景包上限 500 KB，附件请在进入会谈室后单独挂载。');
   const q=JSON.parse(await file.text());window.validateCase(q);if(phase!=='cover')return;
   if(!confirm('切换到「'+q.title+'」？请先保存本局，确认后清空原有记录与附件。'))return;
   journey.clear();futurePort.cancel();Object.values(attached).forEach(a=>URL.revokeObjectURL(a.url));attached={};reader.reset();
   studio.dispose();window.LESSON=d=q;book=createBook(q);({refs,asked,requests}=book);pref='';which='';visited=checkedIn=replying=false;focus='person';await window.buildStudio();walker.rebind();buildCinema();resumeShift();home();$('packName').textContent=q.title+' 已载入';
  }catch(err){toast('情景包加载失败 · '+err.message)}
};
window.addEventListener('beforeunload',e=>{if(!ignoreUnload&&book.dirty){e.preventDefault();e.returnValue=true}});
window.addEventListener('pagehide',e=>{futurePort.cancel();if(e.persisted)return;Object.values(attached).forEach(a=>URL.revokeObjectURL(a.url))});
buildCinema();cinema.menu();entryGate.bind(input=>cinema.begin(input));
}).catch(error=>{console.error(error);entryGate.unavailable()});
