// 对话与可点击的工作纸。任意素材和玩家文字均通过 e()/textContent 输出。
window.RotationUI=(()=>{
 const R=RotationCore,{scenes,tracks,cast}=ROTATION,{cases,maFeel,survey}=ROTATION_TEXT;
 const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const titles={morning:'早上好',mail:'实习录用信',outbound:'去律所',desk:'轮岗报到',leave:'准备下班',
  homebound:'下班回家',night:'小饼来电',reflect:'和小饼复盘',journal:'见习手记'};
 const title=s=>s.stage==='play'?(s.mode==='brief'?tracks[s.track].title:scenes[s.id].short):titles[s.stage];
 const btn=(key,txt,cls='quiet',extra='')=>'<button type="button" class="'+cls+'" data-action="'+key+'" '+extra+'>'+e(txt)+'</button>';
 const primary=(key,txt)=>btn(key,txt+'　→','primary');
 const bar=(...list)=>'<div class="do">'+list.join('')+'</div>';
 const field=(k,prompt,value,hint='',rows=3)=>'<label class="draftLabel">'+e(prompt)+'<textarea rows="'+rows+'" name="'+k+'" maxlength="600" placeholder="'+e(hint)+'">'+e(value)+'</textarea></label>';
 const para=(x,cls='')=>x?'<p class="'+cls+'">'+e(x)+'</p>':'';
 const hint=(x)=>'<p class="operation"><i aria-hidden="true">i</i><span>'+e(x)+'</span></p>';
 const cap=(text,step)=>'<div class="eyebrow"><span>'+e(text)+'</span>'+(step?'<small>'+e(step)+'</small>':'')+'</div>';
 const head=(label,name,step='')=>cap(label,step)+'<h2>'+e(name)+'</h2>';
 const time=s=>({
  morning:'07:12',mail:'07:12',outbound:'08:46',desk:'08:50',play:R.scene(s)?.time,
  leave:s.track==='L'?'20:45':'19:55',homebound:s.track==='L'?'20:50':'20:00',
  night:s.track==='L'?'21:10':'20:20',reflect:s.track==='L'?'21:15':'20:25',journal:s.track==='L'?'21:20':'20:30'
 })[s.stage];
 function mail(s){
  if(['homebound','night','reflect','journal'].includes(s.stage)){
   return {id:'pet',at:time(s),sender:'小饼 · 你的探索伙伴',channel:'小饼来电',title:'今天辛苦了，聊两句？',
    body:R.debrief(s),sub:'从一件你做过的事说起。',footer:'湾畔手记'}
  }
  return {id:'offer',at:'07:12',channel:'实习 Offer',sender:'湾畔律所 · 人事部',title:'你被录用了！',body:'欢迎加入湾畔律所。你的律师助理实习录用信已送达。',sub:'报到地点在家右边，橙色雨棚下。',footer:'08 : 50    /    会谈室见'}
 }
 function recommendation(s){
  if(s.walk)return s.free?'点「办公室」或「街道」，WASD 走动，拖动环视。':'点下方按钮直接到达，或用 WASD 走路。';
  if(s.view==='work')return s.stage==='desk'?'左边诉讼，右边非诉。':'点纸张细读，读完点「回到工作」。';
  if(s.view)return '选中文字点「摘录」，读完回到工作。';
  if(s.stage==='play'){
   if(s.mode==='brief')return '听完带教的介绍，点绿色按钮开始。';
   if(s.mode==='echo')return s.track==='M'?'可以选感受，或直接继续。':'读完结果，点下方按钮继续。';
   return '点选你想试的做法。'
  }
  return GuideNotes.hints[s.stage]||'点右下角的小饼。'
 }
 function help(s,retain){
  return '<h2 id="bookTitle">操作提示</h2>'+hint(s?recommendation(s):'点「开始体验」，滑动选小饼，录音或打字后点手机。')+
   '<ol class="how"><li><b>G　自由活动</b>WASD 走动，鼠标拖动环视。点「回到工作」继续。</li>'+
   '<li><b>T　时间线</b>点时刻跳转，↶ 撤销。</li>'+
   '<li><b>C　问小饼</b>问术语、聊当前的事。Home 回首页。</li></ol>'+
   '<label class="keep"><input id="tutorial" type="checkbox" '+(document.body.classList.contains('noCoach')?'':'checked')+'>箭头和提示气泡</label>'+
   '<label class="keep"><input id="retain" type="checkbox" '+(retain?'checked':'')+'>在本机长期保存进度和文字</label>'+
   bar(s?btn('intro','开场小记','under'):'',primary('close','知道了'))
 }
 function pulse(s){
  return '<div class="pulse"><p>此刻的感受 <small>可跳过 · 再点取消</small></p>'+
   maFeel.map(([name,ask,...values],i)=>'<fieldset><legend>'+e(ask)+'</legend><div>'+values.map((label,n)=>
    btn('pulse:'+i+':'+n,label,'pulseBtn','aria-pressed="'+(s.draft.feel[i]===n)+'"')).join('')+'</div></fieldset>').join('')+'</div>'
 }
 function feedback(s){
  const a=R.feedback(s),last=s.id.endsWith('08');
  return head(s.id+'　/　'+scenes[s.id].short,last?'收工之前':'接下来')+
   para(a.text,'response')+(s.track==='M'?pulse(s):para(a.transition,'carry'))+
   bar(primary('next',last?'收好文件':s.track==='M'?'继续':'下一幕'))
 }
 function clipTray(s){
  return s.draft.clips.map((v,i)=>'<p class="clip">'+e(v)+btn('unclip:'+i,'移除','under')+'</p>').join('')
 }
 function documentBody(paper,k,compact=false){
  return '<article class="orig"><h3>'+e(paper.title)+'</h3><small>'+e(paper.source)+'</small>'+
   paper.lines.map((v,i)=>'<p data-line="'+k+':'+i+'">'+e(v)+(compact?'':btn('clip:'+k+':'+i,'摘录','under','title="保留这一段或选中的文字"'))+'</p>').join('')+'</article>'
 }
 function evidence(s,papers){
  const v=s.view,a=cases[s.id],pair=v==='compare',k=pair?'contract':v,p=papers[k];
  const portable=['car','lunch','lift'].includes(scenes[s.id].set);
  let h=head(portable?'随身笔记':'桌面材料',pair?'两份原件对照':p.title,a.title);
  h+='<nav class="tabs">'+['client','chat','contract','bank','report','compare'].map(key=>btn('open:'+key,key==='compare'?'并排看':papers[key].title,'tab','aria-pressed="'+(v===key)+'"')).join('')+'</nav>';
  if(v==='report'){
   h+=hint('摘录会留在这里。可以补写便签，回到工作后不会丢失。')+clipTray(s);
   h+=field('extra','我的便签',s.draft.extra,'随手记下还想查的事…');
   if(s.path.length)h+=btn('history','查看此前的工作记录','under')
  }else{
   h+=para('点“摘录”保存一段，也可以先拖选句子。','fine');
   h+=documentBody(p,k)+(pair?documentBody(papers.bank,'bank'):'');
   if(!portable&&!pair&&['chat','bank','contract'].includes(k)){
    const pages=studio.page(k);
    if(pages.count>1)h+=btn('flip','翻动实物纸页 · '+(pages.index+1)+' / '+pages.count,'under')
   }
   if(s.draft.clips.length)h+=btn('open:report','已摘录 '+s.draft.clips.length+' 段 · 查看底稿','under')
  }
  return h+bar(portable?'':btn('open:work','看桌面'),primary('back','回到工作'))
 }
 function task(s,papers){
  const {id,mode}=s,a=cases[id],scene=R.scene(s),track=tracks[s.track];
  if(s.view)return evidence(s,papers);
  if(mode==='brief')return head(track.group+'组　/　'+track.role,track.title)+
   '<div class="storyIntro">'+scene.lines.map((x,i)=>'<div><i>0'+(i+1)+'</i>'+para(x)+'</div>').join('')+'</div>'+
   bar(primary('brief',s.track==='M'?'到达研发室':'听周明说'));
  if(mode==='echo')return feedback(s);
  let h=head(track.group+'组　/　'+(s.track==='L'?track.title:'机器人并购'),scene.short,id+'　/　08');
  const more=R.carry(s);
  if(id==='L08')h+='<div class="caseResult"><b>'+e(more[0])+'</b>'+more.slice(1).map(x=>para(x)).join('')+'</div>';
  else if(more.length)h+=more.map(x=>para(x,'carry')).join('');
  if(id==='M04'||id==='M05')h+='<div class="wechat"><b>'+e(scene.note)+'</b>'+para(scene.line)+'</div>';
  else h+=para(scene.note,'context');
  if(s.track==='L'){
   if(id==='L06')h+='<details class="originalChat" open><summary>原机上的四条微信</summary>'+a.lines.slice(1,5).map(x=>para(x)).join('')+'</details>';
   h+='<details class="scriptFull"><summary>完整现场与对话</summary>'+R.lines(s).map(x=>para(x)).join('')+'</details>'
  }
  h+='<h3 class="question">'+e(scene.ask)+'</h3>';
  h+='<div class="choices">'+a.options.map(({key,label})=>'<button class="pick" data-action="pick:'+key+'"><i>'+key+'</i><span>'+e(label)+'</span></button>').join('')+'</div>';
  return h+btn('open:compare','并排看材料　›','under readPair')
 }
 function team(k){
  const t=tracks[k],src=OrbiLooks.art[k==='L'?'litigation':'merger'];
  return '<button class="team" data-action="team:'+k+'"><img src="'+src+'" alt=""><span><strong>'+e(t.group)+'组</strong><b>'+e(t.title)+'</b><small>'+e(t.brief)+'</small><em>'+e(t.duration)+'</em></span><i>›</i></button>'
 }
 function loanSurvey(s){
  const anchors=([key,name])=>'<label>'+name+'<select name="'+key+'"><option value="">先不选</option>'+
   s.path.map(({id})=>'<option value="S'+id[2]+'" '+(s.survey[key]==='S'+id[2]?'selected':'')+'>'+e('第 '+id[2]+' 幕 · '+scenes[id].short)+'</option>').join('')+'</select></label>';
  return survey.map(([,name,q,left,right,key])=>'<fieldset class="selfRate"><legend>'+e(q)+'</legend><div>'+
   [1,2,3,4,5].map(n=>btn('survey:'+key+':'+n,n,'pulseBtn','aria-pressed="'+(s.survey[key]===n)+'"')).join('')+'</div><small>'+e(left)+'<span>'+e(right)+'</span></small></fieldset>').join('')+
   '<div class="sense">'+[['anchor_favorite','想再试一次'],['anchor_drain','最耗神']].map(anchors).join('')+'</div>'+
   field('self_note','一句话感受（选填）',s.survey.self_note,'我发现自己…',2)+dictate('self_note')
 }
 function dictate(k){
  return '<div class="reviewVoice"><button type="button" data-dictate="'+k+'"><img src="'+OrbiLooks.art.mic+'" alt="">语音输入</button><small role="status"></small></div>'
 }
 function maReview(s){
  if(!s.path.length)return para('这次还没有亲自做过的选择。可以从时间线回到现场。');
  const prompts=R.questions(s);
  return prompts.map(({id,power,prompt,choice},i)=>{
   const key='review:'+id,tag=window.CareerAtlas?.pattern?.(s,power);
   return '<details class="talkBack" '+(!i?'open':'')+'><summary>'+e(id+'　'+scenes[id].short)+'</summary>'+
    para('你选了“'+choice+'”','carry')+field(key,prompt,s.replies[id],'说说或写下你的感受…',2)+dictate(key)+
    (tag?.repeat?'<label class="affirm"><input type="checkbox" name="confirm:'+power+'" '+(s.confirm[power]?'checked':'')+'>这两次我确实都更愿意'+e(tag.repeat)+'</label>':'')+'</details>'
  }).join('')
 }
 function panel(s,papers,pendingIntro=false){
  const t=tracks[s.track];
  switch(s.stage){
   case 'mail':return Stationery.offer();
   case 'desk':return head('湾畔律所　/　轮岗报到','今天跟哪个组？')+team('L')+team('M')+
    bar(btn('intro','开场小记','under'),btn('orbi-pregame','问小饼'));
   case 'play':return s.view==='work'?'':task(s,papers);
   case 'leave':return head(t.group+'组　/　下班','收好今天的工作')+para(s.track==='L'?'把卷宗锁进柜子，和陈律师道别。':'视频会议结束了，合上笔记本，和同事道别。')+
    para('手记里留下了 '+s.path.length+' 次决定。','fine')+bar(primary('return','下班回家'));
   case 'reflect':return head('小饼复盘　/　全部可跳过','今天感觉如何？')+
    (pendingIntro?btn('intro','核对开场小记　›','under introLink'):'')+
    (s.track==='L'?loanSurvey(s):maReview(s))+
    bar(primary('journal','看片尾，收来信'));
   case 'journal':return head('湾畔律所　/　见习手记',t.title)+para(R.outcome(s).title,'carry')+
    para('你做了 '+s.path.length+' 次决定。可以回看工作底稿，也可以打开小饼写给你的信。')+
    '<div class="ji-entry">'+para('看完这份手记后，你可以主动输入城市、方向或实习/校招偏好，由小饼启动公开岗位检索并生成可下载的 .md 报告；也可选择让 EigenFlux 帮你拆出 Agent 持续广播与关注机会。','fine')+
    bar(primary('job-intel','查找心仪岗位'),btn('eigenflux','让 EigenFlux 继续找'))+'</div>'+
    '<div class="revisit">'+btn('history','回看决定与原件','under')+btn('save','下载手记 TXT','under')+
    btn('restart','重新体验','under')+'</div>'+bar(btn('movie','重播短片'),primary('letter','打开来信'))
  }
  return ''
 }
 function history(s,active){
  const rows=s.path.map((a,i)=>{
   const v=a.answer,first=a.first&&R.answer({id:a.id,draft:a.first}),last=R.answer({id:a.id,draft:v});
   return '<details'+(i===active?' open':'')+'><summary>'+e(a.id+'　'+cases[a.id].title)+'</summary>'+
    para(scenes[a.id].ask,'fine')+
    (first&&first!==last?para('首稿：'+first,'fine'):'')+para(last,'myChoice')+para(v.extra)+
    v.clips.map((x,j)=>'<p class="clip">'+e(x)+btn('source:'+i+':'+j,'看原段','under')+'</p>').join('')+
    para(R.feedback({...s,id:a.id,draft:v}).text,'carry')+
    para(R.feelings(v).join('　'),'fine')+
    btn('source:'+i,'回看当时的现场与材料','under')+'</details>'
  });
  return '<h2 id="bookTitle">工作记录</h2>'+para('只会记下已经走过的场景。点标题回看当时的选择。','fine')+
    (rows.join('')||para('还没有完成的场景。'))+(s.stage==='play'?para('正在进行：'+title(s),'key'):'')+
    bar(btn('save','下载记录 TXT'),primary('close','返回'))
 }
 function source(s,i,j){
  const {papers,traces,past}=R.archive(s,i),a=R.scene(past),r=traces[j];
  let h='<h2 id="bookTitle">'+e(a.id+'　'+cases[a.id].title)+'</h2>'+para(a.day+'　'+a.time+'　'+a.place,'fine');
  if(r){
   const p=papers[r.key],line=p.lines[r.index],n=line.indexOf(r.excerpt);
   h+='<article class="orig"><h3>'+e(p.title)+'</h3><small>'+e(p.source)+' · 第 '+(r.index+1)+' 段</small><p>'+
    e(line.slice(0,n))+'<mark>'+e(r.excerpt)+'</mark>'+e(line.slice(n+r.excerpt.length))+'</p></article>'
  }else{
   h+=para('只读回看 · '+a.ask,'key')+para(a.note);
   for(const k of ['client','chat','contract','bank']){
    h+=documentBody(papers[k],k,true)
   }
  }
  return h+bar(btn('history:'+i,'回到这条记录'),primary('close','结束回看'))
 }
 return {btn,primary,e,hint,bar,head,para,recommendation,panel,title,time,mail,history,source,help}
})();
