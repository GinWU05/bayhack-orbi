// A small, opt-in report shelf separate from the game save. Opening an older
// letter must never replace a new shift, its notes or the active interview.
window.PairVisit=(()=>{
 const $=id=>document.getElementById(id),room=$('pairVisit'),e=RotationUI.e;
 const key=RotationSave.key+'.letters',limit=8;
 let host,source=null,history=[],controller=null,sequence=0,connected=false;
 const {version}=PairNotes;
 const day=()=>{const t=new Date();return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,10)};
 const id=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,11);
 const keepText='仅在当前浏览器保存已确认的开场信息、选择、复盘和回访。不会保存录音、原件摘录或工作便签。';
 function read(){
  try{
   const raw=localStorage.getItem(key);
   if(!raw)return [];
   if(raw.length>1200000)return null;
   const rows=JSON.parse(raw);
   if(!Array.isArray(rows)||rows.length>limit)return null;
   const out=[];
   for(const row of rows){
    const s=RotationSave.restore(row?.s);
    if(!s?.letterId||s.stage!=='journal'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||
       typeof row.stamp!=='string'||row.stamp.length>80||out.some(x=>x.s.letterId===s.letterId))continue;
    out.push({s,profile:OpeningCard.clean(row.profile),date:row.date,stamp:row.stamp})
   }
   return out
  }catch{return null}
 }
 function pack({s,profile,stamp,date}){
  return {s:{track:s.track,id:'END',stage:'journal',letterId:s.letterId,survey:s.survey,feel:s.feel,replies:s.replies,
   visits:s.visits,visitOffset:s.visitOffset,confirm:s.confirm,path:s.path.map(({id,answer})=>({id,answer:{keys:answer.keys,feel:answer.feel}}))},
   profile:OpeningCard.clean(profile),date,stamp}
 }
 function store(rows){
  try{
   if(!rows.length){localStorage.removeItem(key);return localStorage.getItem(key)==null}
   const data=JSON.stringify(rows.map(pack));
   if(data.length>1200000)return false;
   localStorage.setItem(key,data);return localStorage.getItem(key)===data
  }catch{return false}
 }
 const find=rows=>rows?.find(r=>r.s.letterId===source?.s.letterId);
 function refresh(){
  const reports=read();
  $('archiveButton').hidden=false;
  const btn=document.querySelector('#postSheet [data-store-letter]');
  if(btn&&source){
   btn.textContent=find(reports)?'已存本机 · 管理记忆':'保存到本机，日后继续';
   btn.title=keepText
  }
 }
 function save(s){
  const rows=read();
  if(!rows)return '浏览器存储不可用或旧记录不完整。可以先下载 TXT。';
  const before=find(rows);
  if((before?.stamp||'')!==source.stamp)return '另一页更新了这封信，请从首页「我的报告」重新打开。';
  if(!before&&rows.length>=limit)return '已存 8 份报告，请从首页先移除不需要的旧报告。';
  const next={s,profile:source.profile,stamp:id(),date:day()};
  if(!store([next,...rows.filter(r=>r!==before)]))return '本机保存失败。可以取消勾选，只更新当前页，再下载 TXT。';
  source.stamp=next.stamp;refresh();return ''
 }
 function start(s,profile,archive=false){
  if(!s.letterId)s.letterId=id();
  source={s,profile:OpeningCard.clean(profile),archive,stamp:''};
  const stored=find(read());
  // A newer revision from a second tab wins over the stale game snapshot.
  if(stored){
   source.stamp=stored.stamp;
   if(version(stored.s)>=version(s)){
    s.visits=stored.s.visits;s.visitOffset=stored.s.visitOffset
   }
  }
 }
 function stop(){
  sequence++;controller?.abort();controller=null;PairVoice.stop();
  history=[];connected=false;
  if(room.open)room.close();
  room.replaceChildren();
  if(room.dataset.mode==='archive')entryGate.cover(false)
 }
 function close(){stop();source=null}
 function show(mode,body){
  if(room.open)stop();
  room.dataset.mode=mode;
  room.innerHTML='<button type="button" class="pairClose" data-pair="close" aria-label="关闭">×</button>'+body;
  room.showModal();
  if(mode==='archive')entryGate.cover(true)
 }
 function status(text){
  const label=$('pairStatus');if(label)label.textContent=text
 }
 const header=(name,desc)=>'<div class="pairHeader"><img alt="" src="'+OrbiLooks.src+'"><div><h2 id="pairTitle">'+e(name)+'</h2><small>'+e(desc)+'</small></div></div>';
 function manage(){
  const stored=find(read());
  show('store',header(stored?'本机记忆':'把这封信留到下次',ROTATION.tracks[source.s.track].title)+
   '<p>'+keepText+'</p><p>之后用同一浏览器打开同一入口，点首页的「我的报告」即可继续。最多保存 8 份报告，每份保留最近 24 次回访。共用电脑上请谨慎保存。</p>'+
   (stored?'<p>移除只影响报告库，不会删除正在查看的内容或单独保存的游戏进度。</p>':'')+
   '<small id="pairStatus" role="status"></small><div class="pairActions"><button data-pair="close">返回</button>'+
   (stored?'<button class="quiet" data-pair="drop">移除这份本机报告</button>':'<button class="primary" data-pair="store">同意并保存到本机</button>')+'</div>')
 }
 function library(){
  const reports=read()||[];
  if(!reports.length){
   show('archive',header('我的报告','仅当前浏览器可见')+
    '<p>还没有保存到本机的报告。</p><p>完成一轮体验后，在片尾「小饼的来信 → 更多 ▾」里点「保存到本机，日后继续」，报告就会显示在这里。</p>'+
    '<div class="pairActions"><button type="button" class="primary" data-pair="close">知道了</button></div>');
   return
  }
  if(reports.length===1){host.open(reports[0]);return}
  show('archive',header('我的报告','仅当前浏览器可见 · 选择一封来信继续')+
   '<div class="pairShelf">'+reports.map(({s,date})=>'<button data-pair="read" data-report="'+s.letterId+'">'+
    '<b>'+e(ROTATION.tracks[s.track].title)+'</b><span>第 '+version(s)+' 版　·　'+e(date)+'　›</span></button>').join('')+'</div>')
 }
 function bubble(text,mine=false){
  const pane=$('pairLog'),row=document.createElement('div');
  row.className=mine?'yourTurn':'myTurn';
  const name=document.createElement('b');name.textContent=mine?'我':'小饼';
  const line=document.createElement('p');line.textContent=text;row.append(name,line);pane.append(row);
  pane.scrollTop=pane.scrollHeight;return line
 }
 function reminders(s,profile){
  const latest=s.visits.at(-1);
  const plan=latest?.action||CareerLetter.build(s,profile).next;
  const past=s.visits.slice().reverse().map((v,i)=>
   '<details><summary>第 '+(version(s)-i)+' 版　·　'+e(v.date)+'</summary>'+
   '<p>'+e(v.text)+'</p><p>小饼：'+e(v.advice)+'</p><p>下一步：'+e(v.action)+'</p></details>').join('');
  const opening=[profile?.interest&&'当时的兴趣：'+profile.interest,profile?.goal&&'当时的计划：'+profile.goal,
   s.survey.self_note||Object.values(s.replies).find(Boolean)].filter(Boolean);
  return '<div id="pairPrevious"><p>'+e(plan)+'</p>'+
   (past||opening.length?'<div class="pairTrail">'+past+
   (opening.length?'<details><summary>第一次见面</summary>'+opening.map(t=>'<p>'+e(t)+'</p>').join('')+'</details>':'')+'</div>':'')+
   '<div class="pairStarts"><b>想从哪里聊起？</b>'+
   ['我试了上次的建议，发现','最近有一件事让我很投入：','我想换个方向，因为'].map(t=>'<button type="button" data-pair="starter">'+e(t)+'…</button>').join('')+'</div></div>'
 }
 function open(){
  if(!source)return;
  const {s,profile}=source,last=s.visits.at(-1);
  const memory=PairNotes.reference(s,profile),saved=!!find(read());
  show('chat',
   header('最近过得怎么样？',ROTATION.tracks[s.track].title+'　/　第 '+version(s)+' 版')+
   '<div class="pairColumns"><section class="pairChat">'+
   '<div id="pairLog" role="log" aria-label="和小饼的回访对话" aria-live="polite"></div>'+
   '<textarea id="pairWords" name="update" maxlength="600" rows="3" placeholder="这一个月，我尝试了……" aria-label="说说你的新经历"></textarea>'+
   '<div class="reviewVoice"><button type="button" data-dictate="update"><img src="'+OrbiLooks.art.mic+'" alt="">语音输入</button>'+
   '<small role="status">可打字，或录音后核对文字。</small><button type="button" id="pairSend" class="primary" data-pair="send">发送</button></div>'+
   '<label class="pairConsent"><input type="checkbox" id="allowSpeech">无本机转写时允许浏览器联网识别语音</label>'+
   '<div class="serviceRow"><button type="button" id="pairOnline" data-pair="online">连接小饼 AI</button><small id="pairNet">当前为本机建议，未发送对话。</small></div></section>'+
   '<aside class="pairDraft"><div class="pairDraftScroll"><b class="pairLabel" id="pairLabel">'+
    (last?'上次约好的事':'报告里的下一步')+'</b>'+reminders(s,profile)+
   '<div id="pairChanges" hidden><label>想留下的新经历<textarea id="pairSummary" rows="3" maxlength="600"></textarea></label>'+
   '<label>小饼的建议<textarea id="pairAdvice" rows="4" maxlength="800"></textarea></label>'+
   '<label>下一步 · 可调整的本机练习<textarea id="pairAction" rows="3" maxlength="180"></textarea></label></div></div>'+
   '<label class="pairConsent"><input type="checkbox" id="pairKeep" '+(saved?'checked':'')+'>同步保存到本机报告库</label>'+
   '<small class="pairPrivacy">'+(saved?'保留最近 24 次回访，不存录音。取消勾选不会移除原存档。':'勾选后，下次从首页「我的报告」继续。'+keepText)+'</small>'+
   '<small id="pairStatus" role="status"></small><button type="button" class="primary" id="pairCommit" data-pair="commit" disabled>确认更新报告</button></aside></div>');
  bubble((memory?memory+'\n':'')+(last?'这段时间试得怎么样？哪件事改变了你的想法？':'最近有什么新经历，让你想调整原来的方向？'));
  $('pairWords').focus()
 }
 async function online(){
  const req=sequence,btn=$('pairOnline'),label=$('pairNet');
  if(connected){
   connected=false;btn.textContent='连接小饼 AI';label.textContent='已切回本机建议，后续对话不再发送。';return
  }
  btn.disabled=true;label.textContent='正在检查已配置的服务…';
  try{
   const agent=host.agent();
   const ok=await agent.connectPair();
   if(req!==sequence)return;
   connected=ok;
   btn.textContent=ok?'改用本机建议':'重试连接 AI';
   label.textContent=ok?((agent.canShare?'已授权游戏记忆，将附回访摘要。':'未授权游戏记忆，不附历史报告。')+(agent.keepsChat?'服务将保存新对话。':'仅发送本次联网对话。')):'服务未就绪，仍可使用本机建议。'
  }catch{label.textContent='连接失败，已保留本机建议。'}
  finally{btn.disabled=false}
 }
 async function send(){
  const input=$('pairWords'),text=input.value.trim();
  if(controller)return;
  if(PairVoice.active){status('请先结束录音并核对文字。');return}
  if(!text){status('写下或转写一段新经历再发送。');input.focus();return}
  PairVoice.stop();
  input.value='';status('');bubble(text,true);
  const {s,profile}=source,local=PairNotes.suggest(s,profile,text,history);
  const req=sequence;
  let advice=local.advice;
  if(connected){
   const agent=host.agent(),reply=bubble('正在想…');
   const cancel=controller=new AbortController();
   const timer=setTimeout(()=>cancel.abort(),16000);
   for(const k of ['pairOnline','pairSend','pairCommit'])$(k).disabled=true;
   let result='';
   try{
    result=await agent.revisit({
     text,reference:PairNotes.reference(s,profile),signal:cancel.signal,
     history:history.filter(row=>row.shared).flatMap(t=>[{role:'user',content:t.text},{role:'assistant',content:t.advice}])
    })
   }catch{/* The local recommendation stays usable. */}
   finally{clearTimeout(timer)}
   if(req!==sequence)return;
   controller=null;$('pairOnline').disabled=$('pairSend').disabled=false;
   if(result)advice=result;
   else{
    connected=false;$('pairOnline').textContent='重试连接 AI';
    $('pairNet').textContent='AI 未返回答复，本轮已改用本机建议。'
   }
   reply.textContent=advice+(result?'':'\n'+local.ask)
  }else bubble(advice+'\n'+local.ask);
  history.push({text,advice,action:local.action,shared:connected});
  const summary=$('pairSummary'),draft=[summary.value.trim(),text].filter(Boolean).join('\n');
  summary.value=draft.length>600?text:draft;
  $('pairAdvice').value=advice;$('pairAction').value=local.action;
  $('pairPrevious').hidden=true;$('pairLabel').textContent='第 '+(version(s)+1)+' 版预览 · 确认后才更新';
  $('pairChanges').hidden=false;$('pairCommit').disabled=false;
  if(history.length===1)$('pairChanges').parentElement.scrollTop=0;
  $('pairLog').scrollTop=$('pairLog').scrollHeight;
  if(draft.length>600)status('预览仅保留最后一条近况，可在右侧编辑。');
  input.focus({preventScroll:true})
 }
 function commit(){
  if(!source||!history.length||controller)return;
  if(PairVoice.active||$('pairWords').value.trim()){status('还有未发送的内容，请先发送或清空。');return}
  const item={date:day(),text:$('pairSummary').value.trim(),advice:$('pairAdvice').value.trim(),action:$('pairAction').value.trim()};
  if(!item.text||!item.advice||!item.action){status('请补全预览中的经历、建议和下一步。');return}
  const {s}=source;
  const next={...s,visits:[...s.visits,item].slice(-24),visitOffset:(s.visitOffset||0)+(s.visits.length===24?1:0)};
  const persist=$('pairKeep').checked;
  if(persist){const error=save(next);if(error){status(error);return}}
  s.visits=next.visits;s.visitOffset=next.visitOffset;stop();host.commit(s,source.profile,source.archive,persist);refresh()
 }
 room.addEventListener('cancel',event=>{event.preventDefault();stop()});
 room.addEventListener('keydown',event=>{
  event.stopPropagation();
  if(event.target.id==='pairWords'&&event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();send()}
 });
 room.addEventListener('click',event=>{
  const btn=event.target.closest('[data-pair]');if(!btn)return;
  switch(btn.dataset.pair){
   case 'close':stop();break;
   case 'starter':{
    const input=$('pairWords');input.focus({preventScroll:true});
    if(!input.value.trim()&&!PairVoice.active)input.value=btn.textContent.slice(0,-1);
    break
   }
   case 'send':send();break;
   case 'commit':commit();break;
   case 'online':online();break;
   case 'store':{
    const error=save(source.s);if(error){status(error);break}
    stop();host.notify('已存到本机。下次从首页「我的报告」打开。');break
   }
   case 'drop':{
    const rows=read(),record=find(rows);
    if(!record||record.stamp!==source.stamp||!store(rows.filter(r=>r!==record))){status('无法移除，请重新打开这份报告后再试。');break}
    source.stamp='';refresh();stop();host.notify('已从本机报告库移除。');break
   }
   case 'read':{
    const report=read()?.find(row=>row.s.letterId===btn.dataset.report);
    stop();if(report)host.open(report);break
   }
  }
 });
 $('postSheet').addEventListener('click',ev=>{if(ev.target.closest('[data-store-letter]'))manage()});
 window.addEventListener('storage',event=>{if(event.key===null||event.key===key)refresh()});
 window.addEventListener('pagehide',stop);
 return {start,open,close,refresh,key,get active(){return room.open},
  init(callbacks){host=callbacks;$('archiveButton').onclick=library;refresh()}}
})();
