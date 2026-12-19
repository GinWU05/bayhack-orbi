// 对话与可点击的工作纸。任意素材和玩家文字均通过 e()/textContent 输出。
window.RotationUI=(()=>{
 const R=RotationCore,{scenes,tracks,cast,closing}=ROTATION,{cases,reflection}=ROTATION_TEXT;
 const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const titles={morning:'早上好',mail:'上班提醒',outbound:'去律所',desk:'轮岗报到',leave:'准备下班',
  homebound:'下班回家',night:'下班后的消息',call:'项目组来信',reflect:'小饼来电',journal:'见习手记'};
 const title=s=>s.stage==='play'?cases[s.id].title:titles[s.stage];
 const btn=(key,txt,cls='quiet',extra='')=>'<button type="button" class="'+cls+'" data-action="'+key+'" '+extra+'>'+e(txt)+'</button>';
 const primary=(key,txt)=>btn(key,txt+'　→','primary');
 const bar=(...list)=>'<div class="do">'+list.join('')+'</div>';
 const field=(k,prompt,value,hint='',rows=3)=>'<label class="draftLabel">'+e(prompt)+'<textarea rows="'+rows+'" name="'+k+'" maxlength="600" placeholder="'+e(hint)+'">'+e(value)+'</textarea></label>';
 const para=(x,cls='')=>x?'<p class="'+cls+'">'+e(x)+'</p>':'';
 const hint=(x)=>'<p class="operation"><i aria-hidden="true">i</i><span>'+e(x)+'</span></p>';
 const cap=(text,step)=>'<div class="eyebrow"><span>'+e(text)+'</span>'+(step?'<small>'+e(step)+'</small>':'')+'</div>';
 const head=(label,name,step='')=>cap(label,step)+'<h2>'+e(name)+'</h2>';
 const time=s=>({
  morning:'07:12',mail:'07:12',outbound:'08:46',desk:'08:50',play:scenes[s.id]?.time,
  leave:s.track==='L'?'18:10':R.choice(s,'M20')==='E'?'21:00':'21:45',
  homebound:s.track==='L'?'18:55':R.choice(s,'M20')==='E'?'21:05':'21:50',
  night:R.clock(s),call:R.clock(s),reflect:s.track==='M'?(R.choice(s,'M20')==='E'?'21:30':'22:15'):'09:20',
  journal:s.track==='M'?(R.choice(s,'M20')==='E'?'21:35':'22:20'):'09:25'
 })[s.stage];
 function mail(s){
  if(s.stage==='reflect')return {id:'pet',at:time(s),sender:'Orbi · 小饼',title:'下班聊两句',channel:'小饼来电',body:R.debrief(s),sub:'只记下你愿意留下的感受。',footer:'湾畔手记'};
  if(s.id==='L19'||s.track==='L'&&s.stage==='journal')return {id:'bill',at:'09:10',sender:'律所财务',channel:'工作邮件',title:'第二期 · 16,000 元',body:R.carry({...s,id:'L19'})[0],sub:'请分别核对实际收款与下一步工作。',footer:'约定付款日后'};
  if(['homebound','night','call','journal'].includes(s.stage)||s.id==='L18'&&s.stage==='play'){
   const law=s.track==='L';
   return {id:law?'client':'team',voice:law,at:R.clock(s),channel:law?'语音消息':'项目组',title:law?'收到 6 段语音':'明天再核对',sender:law?'厂老板':'周律师',body:R.inbox(s),sub:law?'':'今晚不需要再加班。',footer:'收购项目 · 工作记录'}
  }
  return {id:'duty',at:'07:12',channel:'轮岗通知',sender:'湾畔律所 · 会谈室',title:'早上好，律师助理',body:'今天 08:50 在湾畔律所报到。到所后，选一组跟岗。',sub:'记得带上钥匙。律所就在家右边，橙色雨棚下。',footer:'08 : 50    /    律所见'}
 }
 function recommendation(s){
  if(s.walk)return '点下方的带路按钮，Orbi 会沿街带你走。赶时间可以直接到达。';
  if(s.view==='work')return s.stage==='desk'?'左边是诉讼，右边是非诉讼。可以点工作夹，也可以用右侧选项。':'点桌上的纸或它的名字可以细读。点“回到工作”继续原来的任务。';
  if(s.view)return '点右下角“回到工作”就能继续。阅读不会推进时间。';
  if(s.stage==='play'){
   if(s.mode==='write')return '想写就写一两句。暂时没想好，点“先看选项”也能继续。';
   if(s.mode==='echo')return R.learn(s.id)?'想调整就点“按批注修改”。也可以直接继续，记录会留在本机。':'这是刚才选择的后续。点底下的绿色按钮，去下一幕。';
   return ({M09:'点清单前的小框。需要改字时，先勾选，再点“编辑”。最后点“交给黄律师”。',
    M11:'点一下条款标黄，再点一下取消。选好后点“交给周律师”。',
    M13:'四栏各选一句。遇到难题先按自己的理解选，交稿后可以改。',
    M15:'点每项下方的下拉框，给它选一条交易安排。四项都选好再交稿。',
    M18:'两版协议已经摊开。可以点“标出改动”看高亮，再勾选想报告的变化。'
   })[s.id]||(R.multi.has(s.id)?'点一个或多个选项，再点下方的绿色按钮。可以随时取消勾选。':'点一条你会说的话或你想做的事，即可看到对方的回应。')
  }
  return ({
   morning:'点桌上亮起的手机，或点下方“查看上班消息”。不必自己走路。',
   mail:'点“拿钥匙，去上班”。我会带你从左边的家走到右边的律所。',
   desk:'点诉讼或非诉讼中的一张工作夹。另一条线可以下次体验。',
   leave:'点“下班回家”，不需要再填写表格。',night:'点手机，或点下方的消息按钮。',
   call:'可以留明早的便签，也可以直接收起工作消息。',reflect:'选想再试的一件事，或直接打开手记。',journal:'手记可以下载到电脑。想换一组，从下一个早晨重新开始。'
  })[s.stage]
 }
 function help(s,retain){
  return '<h2 id="bookTitle">操作提示</h2>'+hint(s?recommendation(s):'点“开始体验”直接到家。点手机看上班消息，再跟着 Orbi 去律所。')+
   '<ol class="how"><li><b>鼠标就够了</b>点右边的选项或绿色按钮继续。点“看桌面”或有下划线的字可以打开材料，读完再回到工作。</li>'+
   '<li><b>认路有我</b>左边是家，右边是律所。路上可以一键到达；想自己走，用 WASD、拖动环视，靠近桌子点提示。</li>'+
   '<li><b>按自己的节奏</b>没有倒计时。留稿和自评都可以跳过。想停一停，点“首页”，再用“继续旅程”回来。</li></ol>'+
   '<label class="keep"><input id="retain" type="checkbox" '+(retain?'checked':'')+'>关闭标签页后也在这台电脑保留进度和文字</label>'+
   para('默认只在当前标签页保存。两份剧本均为虚构练习，消息不外发。','fine')+bar(primary('close','知道了'))
 }
 function feedback(s){
  const x=R.feedback(s),a=cases[s.id],learning=R.learn(s.id),last=R.next(s.id,s.draft.keys[0]);
  const toHome=last==='L18'||s.id==='M20';
  let who=learning?'带教批注':s.id[0]==='L'?'现场回音':'工作记录';
  const next=toHome?'收拾桌面':last==='END'?'和小饼复盘':s.id==='L18'?'查看后续财务邮件':'继续';
  let html=head(who,learning?(x.ok?'已复核':'再看一眼'):'接下来',a.title);
  if(x.key)html+=para('你的选择　'+s.draft.keys.join('、')+'　 /　 参考　'+x.key,'key');
  if(x.checks)html+='<div class="markings">'+x.checks.map(c=>'<div class="'+(c.ok?'pass':'revise')+'"><b>'+e(c.label)+' · '+(c.ok?'一致':'建议调整')+'</b>'+para(c.expected)+'</div>').join('')+'</div>';
  html+=para(x.text,'answerText');
  if(R.memo[s.id])html+='<details><summary>给主办的便签 <small>可选</small></summary>'+field('memo',R.memo[s.id],s.draft.memo,'写给带教复核，不影响后续剧情。',2)+'</details>';
  const chosen=a.options.find(o=>o.key===s.draft.keys[0]);
  if(chosen?.carry)html+=para(chosen.carry,'carry');
  if(!R.matrix.has(s.id)&&s.draft.keys.length===1)html+='<details><summary>我刚才的选择</summary>'+para(R.answer(s))+'</details>';
  const rating=(key,name,scale)=>'<div class="rating"><b>'+name+'</b><div>'+[1,2,3,4,5].map(x=>btn('rate:'+key+':'+x,'★','rate'+(s.draft[key]>=x?' lit':''),'title="'+x+' / 5，重复点选可清空" aria-label="'+name+' '+x+'" aria-pressed="'+(s.draft[key]===x)+'"')).join('')+'</div><small>'+scale+'</small></div>';
  html+='<details class="ratingBox"><summary>记下感受 <small>可选 · 不计分</small></summary>'+rating('will','还想再做吗','1 不愿意　—　5 很愿意')+rating('cost','刚才累不累','1 很轻松　—　5 很累')+'</details>';
  const here=scenes[s.id],there=scenes[last];
  if(there&&!toHome&&(here.set!==there.set||s.track==='L'&&here.day!==there.day)){
   html+=para('下一幕　'+there.day+'  '+there.time+'　'+there.place,'fine')
  }
  return html+bar(learning?btn('retry','按批注修改'):'',primary('next',next))
 }
 function delivery(s){
  const n=s.draft.keys.length;
  return ({
   M02:'我想了想收购方的目标，列了 '+n+' 项尽调工作。',M03:'我记下了 '+n+' 个问题，想先听听许工怎么说。',
   M09:'黄律师，这是补充清单，一共选了 '+n+' 项。'+(s.draft.extra.trim()?'我还写了一条补充说明。':''),
   M11:'我在两份文件里标了 '+n+' 处。我们一起核对一下？',
   M13:'我把事实、依据、风险和建议分开写了。周律师，麻烦您过目。',
   M15:'这四项是我拟的交易安排。还有哪些地方要改？',
   M18:'周律师，两份协议我比过了，有 '+n+' 处想请您确认。'
  })[s.id]||R.answer(s).slice(3)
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
   if(s.draft.note)h+=para('留稿：'+s.draft.note,'carry');
   h+=field('extra','我的便签',s.draft.extra,'随手记下还想查的事…');
   if(s.path.length)h+=btn('history','查看此前的工作记录','under')
  }else{
   h+=para('点“摘录”保存一段，也可以先拖选句子。','fine');
   if(s.id==='M18'&&pair)h+=btn('diff',s.draft.diff?'取消标记':'帮我找出改动','under');
   const html=documentBody(p,k)+(pair?documentBody(papers.bank,'bank'):'');
   h+=s.id==='M18'&&s.draft.diff?html.replace('尽合理努力','<mark>尽合理努力</mark>'):html;
   if(!portable&&!pair&&['chat','bank','contract'].includes(k)){
    const pages=studio.page(k);
    if(pages.count>1)h+=btn('flip','翻动实物纸页 · '+(pages.index+1)+' / '+pages.count,'under')
   }
   if(s.draft.clips.length)h+=btn('open:report','已摘录 '+s.draft.clips.length+' 段 · 查看底稿','under')
  }
  return h+bar(portable?'':btn('open:work','看桌面'),primary('back','回到工作'))
 }
 function checkRow(n,label,checked,mark=false){
  const k=R.letters[n];
  return '<button class="checkRow'+(mark?' marker':'')+'" aria-pressed="'+checked+'" data-action="toggle:'+k+'"><i>'+(checked?'✓':mark?'':k)+'</i><span>'+e(label)+'</span></button>'
 }
 function listTask(s){
  const id=s.id,v=s.draft,rows=cases[id].rows;
  if(id==='M09'){
   const from=R.choice(s,'M08')==='A';
   const order=from?[0,1,3,2,5,4,6,7]:[0,1,2,3,4,5,6,7];
   return para(from?'从访谈问题整理 · 先看研发与财务':'从旧模板整理 · 对照资料接收记录','key')+order.map(i=>{
    const [,label,info]=rows[i],on=v.keys.includes(R.letters[i]);
    return '<div class="item">'+checkRow(i,label,on)+
     '<span>' +e(v.edits[i]??info)+'</span>'+(on?'<details><summary>编辑</summary><textarea aria-label="修改'+e(label)+'" name="edits:'+i+'" maxlength="220" rows="2">'+e(v.edits[i]??info)+'</textarea></details>':'')+'</div>'
   }).join('')+'<details><summary>另外补充一项（可选）</summary>'+field('extra','申请内容',v.extra,'写事项和拟索取的资料',2)+'</details>'
  }
  if(id==='M11')return rows.map((str,i)=>(i===0?'<h3>公司章程</h3>':i===3?'<h3>B 轮股东协议</h3>':'')+checkRow(i,str,v.keys.includes(R.letters[i]),true)).join('')+
   field('note','我的批注（可选）',v.note,'这条还要再查，是因为…',2);
  if(id==='M13')return rows.map(([label,good,wrong],i)=>'<fieldset><legend>'+e(label)+'</legend>'+
   (i===1||i===2?[0,1]:[1,0]).map(k=>'<button class="phrase" aria-pressed="'+(k===v.rows[i])+'" data-action="row:'+i+':'+k+'">'+e([good,wrong][k])+'</button>').join('')+'</fieldset>').join('');
  if(id==='M15')return rows.map(([label],i)=>'<label class="match">'+e(label)+'<select name="rows:'+i+'"><option value="">选择安排…</option>'+
    [2,0,3,1].map(j=>'<option value="'+j+'" '+(v.rows[i]===j?'selected':'')+'>'+e(rows[j][1])+'</option>').join('')+'</select></label>').join('');
  return cases[id].options.map((q,i)=>checkRow(i,q.label,v.keys.includes(q.key))).join('')
 }
 const showBoth=['L02','L05','L08','L11','L15','L16','L17','M05','M11','M12','M13','M15','M18','M19'];
 function readingTools(s,papers){
  if(scenes[s.id].set==='home')return btn('transcript','回看当时的记录','under');
  const d=showBoth.includes(s.id)?btn('open:compare','并排看原件','under'):'';
  return '<div class="readingTools">'+btn('open:client',s.track==='L'?'现场原文':'现场记录','under')+d+btn('open:report','工作底稿'+(s.draft.clips.length?' · '+s.draft.clips.length:''),'under')+'</div>'
 }
 function packet(s,papers){
  const {id}=s;
  if(id==='L08')return '<div class="proof"><b>原机 · 裁床主管</b>'+papers.bank.lines.map((v,i)=>'<p>'+(i===1||i===2?'<mark>'+e(v)+'</mark>':e(v))+'</p>').join('')+'</div>';
  if(id==='M05')return '<div class="inbox">'+R.highlights[id].map(([k,x])=>'<button data-action="open:'+k+'"><b>'+e(papers[k].title)+'　›</b><span>'+e(x)+'</span></button>').join('')+'</div>';
  if(id==='M18'){
   const revised=para('V6　'+papers.bank.lines[0].split('：')[1]);
   return '<div class="proof"><b>第 5.1 条</b>　'+btn('diff',s.draft.diff?'取消标记':'标出改动','under')+
    para('V5　'+papers.contract.lines[0].split('：')[1])+
    (s.draft.diff?revised.replace('尽合理努力','<mark>尽合理努力</mark>'):revised)+
    para('第 8.2 条　两版都引用第 5.1 条。','fine')+'</div>'
  }
  if(R.packet[id])return para(R.packet[id],'carry');
  return ''
 }
 function task(s,papers){
  const {id,mode,draft:v}=s,a=cases[id],scene=scenes[id],multi=R.multi.has(id),grid=R.matrix.has(id);
  if(s.view)return evidence(s,papers);
  if(mode==='echo')return feedback(s);
  const label=s.track==='L'?'诉讼组　/　加急费':'非诉组　/　机器人并购';
  let h=head(label,a.title,id);
  if(id==='L01'||id==='M01')h+=para(tracks[s.track].role+'。'+tracks[s.track].scope,'fine');
  if(id!=='M09'&&id!=='M11'&&id!=='M15')h+=para(scene.context,'context');
  const add=R.carry(s);
  if(add.length){
   const cut=id==='L18'?2:1;
   h+=add.slice(0,cut).map(v=>para(v,'carry')).join('');
   if(add.length>cut)h+='<details><summary>'+(id==='M09'?'查看上午访谈和待核事项':'查看另外 '+(add.length-cut)+' 条跟进记录')+'</summary>'+add.slice(cut).map(v=>para(v)).join('')+'</details>'
  }
  h+=packet(s,papers)+readingTools(s,papers);
  if(mode==='write'){
   h+='<h3 class="question">先留一句自己的话 <small>可以跳过</small></h3>'+field('note',a.prompt,v.note,'不用录音，写下想说的即可。',3);
   h+=bar(btn('skipNote','先看选项'),primary('note','留稿，继续'));
   return h
  }
  if(a.prompt&&v.note)h+='<details><summary>已留稿 · 展开查看</summary>'+para(v.note)+'</details>';
  h+='<h3 class="question">'+e(scene.ask)+(grid||multi?'':' <small>点一项继续</small>')+'</h3>';
  if(grid||multi){
   const labels={M09:'交给黄律师',M11:'交给周律师',M13:'提交意见',M15:'交回条款'};
   const guides={M09:'点选要补的材料，勾选后可编辑。',M11:'点原文标黄，再点一次取消。',M13:'每栏点一句，交稿后可以修改。',M15:'逐项下拉选择，不需要拖动。'};
   h+=hint(guides[id]||'可以选多项，选好后点下方的确认按钮。');
   h+='<div class="listTask">'+listTask(s)+'</div>';
   const count=grid?v.rows.filter(Number.isInteger).length+' / 4 栏':'已选 '+v.keys.length+' 项';
   return h+bar('<span id="choiceCount">'+count+'</span>',primary('submit',labels[id]||'确认选择'))
  }
  if(id==='M20')h+='<details><summary>留一句理由（可选）</summary>'+field('note','我这样安排，因为…',v.note,'没有标准答案。',2)+'</details>';
  h+='<div class="choices">'+a.options.map(({key,label})=>'<button class="pick" data-action="pick:'+key+'"><i>'+key+'</i><span>'+e(label)+'</span></button>').join('')+'</div>';
  return h
 }
 function team(k){
  const t=tracks[k];
  const art=k==='L'?'<path d="M7 8h26v22H21l-7 7v-7H7zM13 15h15M13 21h9"/><path d="M35 18h6v19h-8l-4 4-4-4"/>':
   '<rect x="7" y="12" width="34" height="26" rx="8"/><path d="M24 12V6m-3 0h6M2 21v8m44-8v8M15 23v4m18-4v4M20 32h8"/>';
  return '<button class="team" data-action="team:'+k+'"><svg viewBox="0 0 48 48" aria-hidden="true">'+art+'</svg><span><strong>'+e(t.group)+'</strong><b>《'+e(t.title)+'》</b><small>'+e(t.brief)+'</small><em>'+e(t.duration)+'</em></span><i>›</i></button>'
 }
 function panel(s,papers){
  const m=mail(s),t=tracks[s.track];
  switch(s.stage){
   case 'mail':return head('湾畔律所　/　工作消息','今天去上班')+
    para('早！请在 08:50 到会谈室报到。今天有两组可以跟岗，到了再选。')+
    '<div class="plan"><b>07:12</b><span>家里 · 收好手机和钥匙</span><b>08:50</b><span>右侧律所 · 选组开工</span></div>'+
    hint('点下面的按钮，我带你走过去。')+bar(btn('put','放下手机'),primary('depart','拿钥匙，去上班'));
   case 'desk':return head('湾畔律所　/　轮岗报到','今天跟哪个组？')+
    para('点一份工作夹就能开始。两条路线可以分别体验。','fine')+team('L')+team('M')+
    bar(btn('orbi-pregame','让 Orbi 帮我选方向'))+para('虚构职业体验 · 不用填资料，无倒计时。','fine');
   case 'play':return s.view==='work'?'':task(s,papers);
   case 'leave':return head(t.group+'　/　下班','收好今天的工作')+para(s.track==='L'?'回访日的傍晚，把卷宗锁进柜子，和同事交接完再回家。':'初步工作已经结束。其他同事陆续离开了。')+
    para('已记录 '+s.path.length+' 项操作。','fine')+bar(primary('return','下班回家'));
   case 'call':return head('项目组　/　周律师','明早再跟进')+para(m.body)+
    field('postscript','留给明早的便签（可选）',s.postscript,'想留一句话再放下手机吗？',2)+
    bar(btn('later','明早再看'),primary('reply','记下并收工'));
   case 'reflect':{
    const options=s.track==='L'?reflection:closing;
    return head('Orbi　/　个人复盘','下周有一小时…')+
     para('如果是带薪时间，你更愿意再试什么？点一项，或直接翻开手记。','fine')+
     '<div class="again">'+options.map((txt,i)=>btn('again:'+i,txt,'phrase','aria-pressed="'+(i===s.again)+'"')).join('')+'</div>'+
     '<details><summary>多说两句（可选）</summary>'+field('followUp','给小饼的回答',s.followUp,'我刚才的感受…',2)+field('reflection','最想重来哪一幕？',s.reflection,'',2)+field('tiring','哪件事不想每周都做？',s.tiring,'',2)+field('support','累的时候，需要什么支持？',s.support,'',2)+'</details>'+
     bar(primary('journal','翻开见习手记'))
   }
   case 'journal':return summary(s)
  }
  return ''
 }
 function summary(s){
  const o=R.outcome(s),t=tracks[s.track],L=s.track==='L';
  let h=head('我的见习手记　/　'+t.group,o.title)+para(o.text);
  if(L){
   const money=n=>n.toLocaleString('zh-CN')+' 元';
   h+='<div class="plan results">'+(o.award===null?'':'<b>一审支持</b><span>'+money(o.award)+'</span>')+
   '<b>实际回款</b><span>'+money(o.received)+'</span><b>仍欠工资</b><span>'+money(o.unpaid)+'</span></div>'+
    para(o.fees+'。'+o.handover,'fine')
  }else{
   h+=para('授权复核 · '+R.selected(s,'M19').echo,'carry')+para('研发跟进 · '+R.selected(s,'M04').carry,'carry')+
    para(s.reply+(s.postscript?'　'+s.postscript:''),'fine')
  }
  const asked=s.path.filter(a=>a.answer.will||a.answer.cost);
  h+='<h3>我的选择</h3>'+para((L?['L11','L18']:['M07','M20']).map(id=>{
   const x=s.path.find(r=>r.id===id);return x?cases[id].title+' · '+R.answer({id,draft:x.answer}).slice(3):''
  }).join('\n'),'myChoice');
  if(s.again!==null)h+=para('如果再有一小时：'+(L?reflection:closing)[s.again],'carry');
  const recap=R.practice(s);
  h+=para(s.path.length+' 条工作记录 · '+(asked.length?asked.length+' 幕有自评':'自评留空')+'。','fine');
  h+='<details><summary>工作表现、感受与下一步</summary>'+para(recap.skills)+para('再做意愿 · '+recap.will)+
    para('消耗 · '+recap.cost)+para(s.support||recap.support)+para('下一步 · '+recap.next,'carry')+'</details>';
  h+='<div class="ji-entry">'+para('看完这份手记后，你可以主动输入城市、方向或实习/校招偏好，由小饼启动公开岗位检索并生成可下载的 .md 报告；也可选择让 EigenFlux 帮你拆出 Agent 持续广播与关注机会。','fine')+
    bar(primary('job-intel','查找心仪岗位'),btn('eigenflux','让 EigenFlux 继续找'))+'</div>';
  return h+bar(btn('orbi-debrief','和 Orbi 复盘'),btn('save','下载手记 TXT'),btn('restart','换一组体验'))
 }
 function history(s,active){
  const rows=s.path.map((a,i)=>{
   const v=a.answer,first=a.first&&R.answer({id:a.id,draft:a.first}),last=R.answer({id:a.id,draft:v});
   return '<details'+(i===active?' open':'')+'><summary>'+e(a.id+'　'+cases[a.id].title)+'</summary>'+
    para(scenes[a.id].ask,'fine')+
    (first&&first!==last?para('首稿：'+first,'fine'):'')+para(last,'myChoice')+para(v.note)+para(v.extra)+para(v.memo)+
    v.clips.map((x,j)=>'<p class="clip">'+e(x)+btn('source:'+i+':'+j,'看原段','under')+'</p>').join('')+
    para(R.feedback({id:a.id,draft:v}).text,'carry')+
    para('再做意愿：'+(v.will||'未填')+'　消耗：'+(v.cost||'未填'),'fine')+
    btn('source:'+i,'回看当时的现场与材料','under')+'</details>'
  });
  return '<h2 id="bookTitle">工作记录</h2>'+para('只会记下已经走过的场景。点标题回看当时的选择。','fine')+
    (rows.join('')||para('还没有完成的场景。'))+(s.stage==='play'?para('正在进行：'+title(s),'key'):'')+
    bar(btn('save','下载记录 TXT'),primary('close','返回'))
 }
 function source(s,i,j){
  const {papers,traces,past}=R.archive(s,i),a=scenes[past.id],r=traces[j];
  let h='<h2 id="bookTitle">'+e(a.id+'　'+cases[a.id].title)+'</h2>'+para(a.day+'　'+a.time+'　'+a.place,'fine');
  if(r){
   const p=papers[r.key],line=p.lines[r.index],n=line.indexOf(r.excerpt);
   h+='<article class="orig"><h3>'+e(p.title)+'</h3><small>'+e(p.source)+' · 第 '+(r.index+1)+' 段</small><p>'+
    e(line.slice(0,n))+'<mark>'+e(r.excerpt)+'</mark>'+e(line.slice(n+r.excerpt.length))+'</p></article>'
  }else{
   h+=para('只读回看 · '+a.ask,'key')+para(a.context);
   for(const k of ['client','chat','contract','bank']){
    h+=documentBody(papers[k],k,true)
   }
  }
  return h+bar(btn('history:'+i,'回到这条记录'),primary('close','结束回看'))
 }
 return {btn,primary,e,hint,bar,head,para,recommendation,panel,title,time,mail,history,source,help,delivery}
})();
