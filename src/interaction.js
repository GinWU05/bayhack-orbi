// 道具阅读与界面示范。问答取自情景包，用户所选内容按原文导出，无模型、无业务评分。
(function(){
const $=id=>document.getElementById(id),drawer=$('drawer'),pins=$('pins');
if(!window.studio){$('loading').textContent='无法初始化 3D。请解压后在支持 WebGL 的桌面浏览器打开，并检查 vendor/three.min.js。';return}
$('loading').hidden=true;$('playNow').disabled=false;
let phase='launch',visited=false;
function state(value){
 phase=value;document.body.dataset.phase=value;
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
let facingBack=false;
function chooseJob(n=0,flip=false){
 if(!['cover','jobs','talk'].includes(phase)||!careers[n])return;
 const turning=phase==='jobs'&&studio.badge.index===n&&facingBack!==flip;
 facingBack=flip;futurePort.cancel();state('jobs');studio.badge.change(n);
 if(turning){chime(flip?610:515);orbi.react(false,true)}
 const [title,style,desc,where,extra]=careers[n];
 orbi.wear(n?style:'jobseeker');orbi.expression();
 show(n?title:d.role,'职业工牌　0'+(n+1)+' / 05　·　'+(n?'方向预览':'可体验'),
  '<p class="sub">'+escape(n?where:d.place)+'</p>'+
  '<blockquote>'+escape(flip?extra:desc)+'</blockquote>'+
  (n?'<p>目前仅供了解，还没有开放任务。</p>':'<p>今天跟着'+escape(d.mentor)+'，整理一份初访记录。你想从哪里开始？</p>')+
  row(btn('flip-'+n+'-'+Number(!flip),flip?'翻到正面':'工牌背面'),btn('home','回到窗边'))+
  '<h3>换一张工牌</h3><div class="roles">'+careers.map(([name],i)=>btn('job-'+i,(i?'':'● ')+name,i===n?'secondary selected':'secondary')).join('')+'</div>'+
  (n?row(btn('job-0','回到可体验的岗位','prime')):row(btn('person','先听当事人','prime'),btn('material','先翻材料')))+
  '<p class="sub">'+(d.id==='LD-01'?'虚构练习':'本地练习')+' · 非招聘信息。仅在本页保留记录，复盘可跳过，关页前请导出。</p>',false);
 studio.go('jobs',false,{reverse:flip,ms:turning?520:610});
}
window.chooseJob=chooseJob;
window.flipJob=()=>chooseJob(studio.badge.index,!facingBack);
function home(){
 futurePort.cancel();state('cover');orbi.wear('');orbi.expression();studio.go('dawn',false,{onArrive:()=>studio.badge.change(0)});
}
$('skip').onclick=()=>chooseJob(0);
$('chatStart').onclick=()=>{
 state('talk');studio.go('calling');orbi.expression('talk',2460);
 show('今天想试试什么？','Orbi　/　游戏前引导','<blockquote>先试一天律所助理吧。有人带了几份材料来，你想先听她讲，还是先翻一翻？也可以让我结合你的档案给个试玩建议。</blockquote>'+
 row(btn('orbi-pregame','结合档案问 Orbi','prime'),btn('job-0','看看工牌'),btn('voice','语音来电引导'),btn('home','回到窗边')),false)
};
function hint(){
 if(phase==='roam'){
  if(walker.nearby)return $('near').textContent.slice(2)+'，按 E 或点击互动提示。';
  return walker.area==='lobby'?'走到桌边按 E 接手初访。要出门就转个身，走出大门。':'按住 W 前进，A 和 D 左右移动。拖动鼠标看四周，门会自己打开，进屋后走到桌边按 E。'
 }
 if(phase==='cover')return '桌上那张工牌是你的。点它，或者按「拿起工牌」。';
 if(phase==='evening')return '你可以回到刚才的记录，也可以先把底稿带走。';
 if(phase==='jobs')return '只有律所助理有完整任务，先听、先看都可以。';
 if(phase==='brief')return '带教的交办就在右边，想先做哪一步？';
 if(!asked.size)return '点圈装本，听听对面的人为什么来。';
 const n=Object.keys(refs).length;
 if(!n)return '翻一份材料，划出想留下的原话。';
 if(n===1)return '已经留下一条原话了。另一份材料怎么写？试试并排对照。';
 return '打开红色卷夹，看还要补什么，再写下给带教的意见。'
}
let said='早呀！我是 Orbi。今天想去哪儿上班？';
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
toggle('mute',v=>{muteGame(v);futurePort.mute(v);$('mute').textContent=v?'开声音':'静音'});
toggle('still',v=>{document.body.classList.toggle('still',v);studio.wake()});
const walker=window.walker=createWalk({enter:visit,canMove:()=>phase==='roam'&&!agent.open});
const agent=createCompanion({
 freeze:()=>{walker.stop();menu.hidden=true;studio.enable(false)},
 resume:()=>{studio.enable(phase==='work');walker.resume()},
 guide:n=>{if(!walker.active)explore();walker.guide(n)},
 context:()=>({
  greet:phase==='roam'?(walker.area==='lobby'?'这里是会谈室。':walker.area==='study'?'书屋的工牌就在窗边。':walker.pose.z< -7?'这里能望见整座桥。':'想去哪里走走？'):phase==='cover'?'工牌就在窗边。':phase==='evening'?'今天辛苦了。':'我在。你已经摘录了 '+Object.keys(refs).length+' 份材料。',
  hint:hint(),
  work:'本局初访已经追问 '+asked.size+' 次，摘录 '+Object.keys(refs).length+' / 3 份材料，选了 '+requests.size+' 个补件项。'+(book.drafts.length?'已留存 '+book.drafts.length+' 稿，离开前记得导出 TXT。':'还没有交件。'),
  route:phase==='roam'?(walker.area==='lobby'?'朝桌子走近，按 E 入座；背后是出口。':'看小地图，左边是书屋，右边是律所，中间的路通往栈桥。按 1 到 4，我会带路；按 WASD 可以自己接着走。'):'点左上角「起身走动」或按 WASD 就能继续散步。'
 })
});

// Bridge bookshop phone/voice pre-game request (trial:game -> trial:voice) to Orbi Agent
window.addEventListener('trial:game',async event=>{
 const detail=event.detail;
 if(!detail||detail.version!==1||detail.type!=='call.request')return;
 const sid=detail.session;
 const reply=(type,payload={})=>window.dispatchEvent(new CustomEvent('trial:voice',{detail:{version:1,session:sid,type,payload}}));
 reply('call.ready');
 reply('call.caption',{text:'正在结合你的职业档案整理试玩建议…'});
 try{
  const res=await agent.requestProactive({
   trigger:'pre_game',
   scene:detail.payload?.opening==='future_monday'?'来自未来的电话 · 书屋窗边':'Orbi 书屋游戏前引导',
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
 if(phase!=='roam'||agent.open||idleNudgeShown)return;
 idleNudgeTimer=setTimeout(async()=>{
  if(phase!=='roam'||agent.open||idleNudgeShown)return;
  idleNudgeShown=true;
  try{
   const res=await agent.requestProactive({
    trigger:'idle_nudge',
    scene:walker.area==='lobby'?'律所会谈室附近':walker.area==='study'?'窗边书屋附近':'海湾街区漫游',
    packId:d.id,
    saveToHistory:false
   });
   if(res?.message&&phase==='roam'&&!agent.open)speak(res.message,true);
  }catch{}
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
  memoExcerpt:(book.note||'').slice(0,280),
  ...extra
 });
}
function explore(){
 futurePort.cancel();reader.leave();state('roam');
 walker.show();orbi.wear(walker.area==='lobby'?'lawyer':walker.area==='study'?'jobseeker':'');orbi.expression();
 $('group').textContent='/　法律职业体验';
 resetIdleNudge()
}
function visit(site){
 if(phase!=='roam'||agent.open)return;
 if(site==='pier'){agent.toggle();return}
 walker.leave();
 if(site==='home'){
  futurePort.cancel();state('cover');studio.badge.change(0);studio.go('dawn');orbi.wear('');orbi.expression('talk',1900);
  $('status').textContent='07:12　·　书屋'
 }else if(site==='sit'){
  if(visited){$('group').textContent='/　'+d.group;work();return}
  futurePort.enter(focus);
  agent.sendGameEvent('scene.enter',{packId:d.id,packTitle:d.title,startAt:focus});
  brief()
 }
}
$('leave').onclick=explore;
$('playNow').onclick=()=>{
 if(phase!=='launch')return;
 chime();explore();agent.greeting()
};
// Return control without a cut. Editor keys are deliberately not mapped to locomotion.
document.addEventListener('keydown',e=>{
 if(phase==='roam'||phase==='launch'||agent.open||$('reading').open||e.isComposing||e.repeat||
    e.target.matches('input,textarea,select,[contenteditable]')||e.metaKey||e.ctrlKey||e.altKey)return;
 if(/^Key[WASD]$/.test(e.code))explore()
},true);

function callPanel(s,local=true){
 const person=phase==='phone';
 if(!person)orbi.expression(local?'talk':'',1600);
 show(person?'一年后的你':'Orbi','07:12　/　'+s,'<blockquote id="subtitles">'+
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
 orbi.wear('lawyer');studio.go('overview');
 state('brief');orbi.expression();said='欢迎来到会谈室。';
 $('group').textContent='/　'+d.group;$('status').textContent='08:50　·　会谈室';
 show(d.title,'交办便签　/　'+d.mentor,'<p class="sub">'+escape(d.role)+' · 本地教学模拟</p><blockquote>'+escape(d.task)+'</blockquote><p>'+escape(d.meeting)+'　初访 · '+escape(d.client)+'</p>'+row(btn('begin',focus==='material'?'先翻主文件':'听她说说','prime'),btn('table','先看看桌面')),false)
}
function enter(where){
 if(!['phone','jobs','talk'].includes(phase))return;
 const arrive=futurePort.deferEntry(where);explore();
 walker.guide(3,()=>{if(phase!=='roam'||walker.nearby!=='sit')return;walker.leave();focus=where;arrive();agent.sendGameEvent('scene.enter',{packId:d.id,packTitle:d.title,startAt:where});brief()})
}
const reader=makeReader({drawer,escape,btn,row,show,toast,model:()=>book,choose:pick,compare,refresh});
function status(){
 $('status').textContent='已摘录 '+Object.keys(refs).length+' / 3　·　'+d.meeting
}
function work(){
 visited=true;reader.leave();state('work');which='';orbi.wear('legal');orbi.expression();
 const info=slotTitles();pins.innerHTML=Object.keys(info).map((k,i)=>'<button id="pin-'+k+'" data-a="view-'+k+'" class="'+(refs[k]?'got':'')+'">'+(refs[k]?'✓ ':'')+(i+1)+' · '+escape(info[k])+'</button>').join('');
 status();studio.go('work');
}
function pick(k,trace=false){
 if(!Object.hasOwn(slotTitles(),k)||!['brief','work','read','report','review','compare','evening'].includes(phase))return;
 reader.leave();state(k==='report'?'report':'read');which=k;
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
function quoteLinks(){
 return slots.map(k=>{
  const a=book.item(k),r=refs[k],ok=book.valid(r);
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
   row(btn('back','继续调查'),btn('deliver',book.drafts.length?'提交修订稿':'交给带教','prime'))+
   '<p class="sub">教学模拟 · 不对外发送。关页前请导出。</p>'+btn('save','下载当前底稿 TXT','link'));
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
  draftCount:book.drafts.length,
  memoExcerpt:(book.note||'').slice(0,280)
 });
 chime(820);review()
}
function review(){
 if(!book.drafts.length)return;
 const n=book.drafts.length,change=book.diff(),missing=slots.filter(k=>!refs[k]);
 state('review');which='report';orbi.wear('lawyer');studio.go('review');
 $('status').textContent='17:30　·　模拟交件';
 const delta=change.length?'<h3>两稿对照</h3><div class="diff"><b>第 '+(n-1)+' 稿</b><b>第 '+n+' 稿</b>'+
 change.map(([label,before,after])=>'<strong>'+escape(label)+'</strong><span>'+escape(before)+'</span><span>'+escape(after)+'</span>').join('')+'</div>':'';
 show('第 '+n+' 稿 · 交件回看',d.mentor+'　/　教学模拟 · 未对外发送',
  '<blockquote>'+escape(book.note)+'</blockquote>'+
  row(btn('save','下载 TXT'),btn('revise','返回修改'),btn('after','下班复盘','prime'))+delta+
  '<h3>可回查的出处</h3>'+quoteLinks()+
  (missing.length?'<p class="sub">尚未引用：'+escape(missing.map(k=>book.item(k).title).join('、'))+'。可以返回继续核对。</p>':'')+
  '<h3>仍待提供</h3><p>'+escape(Array.from(requests,i=>d.requests[i]).join('、'))+'</p>'+
  '<details><summary>展开带教参考 · 非自动评分</summary><p>'+escape(d.report)+'</p>'+
  d.evidence.map((a,i)=>'<h3>'+escape(a.title)+'</h3><blockquote>'+escape(a.lines[a.quote])+'</blockquote><b>可以说明</b><p>'+escape(a.finding)+'</p><b>仍需注意</b><p>'+escape(a.limit)+'</p>'+btn('source-'+slots[i],'回到参考段落')).join('')+'</details>',false)
}
function save(){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\ufeff'+book.report()],{type:'text/plain;charset=utf-8'}));
 a.download='见习手记_工作底稿.txt';a.click();book.saved();setTimeout(()=>URL.revokeObjectURL(a.href),1800)
}
let pref='',eveningMode='';
function evening(mode=''){
 if(!book.drafts.length)return;
 const back=phase!=='evening';state('evening');eveningMode=mode;
 if(back)studio.go('evening');
 $('status').textContent='18:00　·　下班手记';
 orbi.wear(mode==='jobs'?'jobseeker':'');orbi.expression('talk',1660);
 said='刚才哪一步，你还愿意再做一次？';
 const interests=['再追问','对照材料','都不想','还不确定','跳过'];
 const next=pref==='再追问'?'回笔录看看，还能追问什么？':pref==='对照材料'?'并排核对两份来源，再改动一处摘录。':'也可以先带走作品，不选下一项。';
 const facts='<div class="journey">'+
  btn('view-client','初访 · 实际追问 '+asked.size+' 项　↗','link')+
  Array.from(asked,i=>'<p>'+escape(d.ask[i][0])+'</p>').join('')+
  slots.filter(k=>refs[k]).map(k=>btn('trace-'+k,book.item(k).no+'　'+book.item(k).title+' · '+book.place(refs[k])+'　↗','link')).join('')+
  book.pairs.map(([k,x])=>btn('replay-'+k+'-'+x,'曾并排打开 · '+book.item(k).title+' / '+book.item(x).title+'　↗','link')).join('')+
  btn('review','提交 '+book.drafts.length+' 稿 · '+(book.drafts.length>1?'查看修订差异':'交件回看')+'　↗','link')+'</div>';
 show(mode?'下一站':'今天的手记','Orbi　/　本局回顾 · 不作职业测评',
  mode?'<p>以下是练习方向，没有接入招聘和职业分析服务。</p>'+careers.map(([t,wear,detail,place,x],i)=>'<details><summary>'+t+(i?' · 预览':' · 可体验')+'</summary><p>'+place+' · '+detail+'</p><p>'+x+'</p></details>').join('')+
   '<h3>求职准备</h3><p>从目标机构官网、律协或高校就业网查岗位说明，记下来源、核验日期和要求。把这份模拟底稿中可展示的步骤整理成一次面试练习。</p>'+row(btn('after','返回手记'),btn('save','带走底稿','prime')):
   facts+'<h3>'+said+'</h3><div class="roles">'+interests.map((v,i)=>btn('pref-'+i,v,'secondary'+(pref===v?' selected':''))).join('')+'</div>'+
   (pref?'<p>'+next+'</p>':'')+
   row(btn('orbi-debrief','和 Orbi 复盘今天','prime'),btn('save','下载底稿'),btn('careers','职业方向'))+
   row(btn('retry',pref==='再追问'?'重试访谈':'重试对照'),btn('revise','回到工作'),btn('restart','重新开始'))+
   '<p class="sub">开启记忆授权后，复盘发现会自动沉淀为待验证画像与 14 天微行动实验。</p>' ,false)
 if(back)syncReflectToAgent();
}
drawer.oninput=e=>{if(e.target.id==='memo'){book.note=e.target.value;studio.sync(book,'memo')}};
drawer.onchange=e=>{if(e.target.dataset.r!=null){
 const i=+e.target.dataset.r;
 if(e.target.checked)requests.add(i);else requests.delete(i);
 studio.sync(book,'report')
}};
document.addEventListener('click',e=>{
 let a=e.target.closest('[data-a]')?.dataset.a;if(!a)return;
 if(a.startsWith('job-'))chooseJob(+a.slice(4));
 else if(a.startsWith('flip-'))chooseJob(+a.split('-')[1],!!+a.split('-')[2]);
 else if(a==='home')home();
 else if(a==='voice'){callPanel('等待语音端',false);futurePort.start('orbi')}
 else if(a==='orbi-pregame'){agent.openWithMode('pre_game',{trigger:'pre_game'})}
 else if(a==='orbi-debrief'){syncReflectToAgent();agent.openWithMode('post_game',{trigger:'post_game',extraNote:pref?`用户下班自评倾向：${pref}`:''})}
 else if(a==='open-chat'){menu.hidden=true;agent.toggle()}
 else if(a==='hint')speak(hint());
 else if(a==='again')speak(said);
 else if(a==='rest')orbi.sleep(true);
 else if(a==='hidepet')orbi.hide();
 else if(a==='closepet'){menu.hidden=true;orbi.expression()}
 else if(a==='material'||a==='person'||a==='end')enter(a==='end'?'person':a);
 else if(a==='begin')pick(focus==='person'?'client':'contract');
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
 else if(a.startsWith('trace-'))pick(a.slice(6),true);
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
 else if(a.startsWith('pref-')){pref=['再追问','对照材料','都不想','还不确定','跳过'][+a.slice(5)];syncReflectToAgent();evening()}
 else if(a==='retry'){if(pref==='再追问')pick('client');else compare('chat','contract')}
 else if(a.startsWith('replay-'))compare(...a.split('-').slice(1));
 else if(a==='restart'){if(!book.dirty||confirm('还有未导出的记录。放弃本局，重新开始？')){ignoreUnload=true;location.reload()}}
 else if(a==='attach')$('paperAttach').click();
 else if(a==='read')read();
 else reader.action(a);
});
$('reset').onclick=()=>studio.reset();$('handover').onclick=()=>pick('report');
document.addEventListener('keydown',e=>{
 if(agent.open||$('reading').open||e.isComposing||e.target.matches('input,textarea,select,[contenteditable]'))return;
 if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&['work','cover','jobs'].includes(phase)){
  studio.gestures.trigger(phase==='work'?'lobby':'study');return
 }
 if(e.key==='Escape'){
  if(!menu.hidden){menu.hidden=true;orbi.expression()}
  else if(phase==='cover'||phase==='work')$('leave').click();
  else if(['phone','talk','jobs'].includes(phase))home();
  else if(phase==='compare')pick(which);
  else if(phase==='read'&&$('partners')&&!$('partners').hidden)$('partners').hidden=true;
  else if(phase==='read'&&$('attachments')?.open)$('attachments').open=false;
  else if(phase==='evening'&&eveningMode)evening();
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
   futurePort.cancel();Object.values(attached).forEach(a=>URL.revokeObjectURL(a.url));attached={};reader.reset();
   studio.dispose();window.LESSON=d=q;book=createBook(q);({refs,asked,requests}=book);pref='';which='';visited=false;focus='person';window.buildStudio();walker.rebind();$('packName').textContent=q.title+' 已载入';
  }catch(err){toast('情景包加载失败 · '+err.message)}
};
window.addEventListener('beforeunload',e=>{if(!ignoreUnload&&book.dirty){e.preventDefault();e.returnValue=true}});
window.addEventListener('pagehide',()=>{futurePort.cancel();Object.values(attached).forEach(a=>URL.revokeObjectURL(a.url))});
})();
