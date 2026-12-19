// 本机回访只引用玩家确认的记录。建议是可编辑的试验，不改写历史决定。
window.PairNotes=(()=>{
 const routes=[
  ['tech',/法律科技|\bAI\b|人工智能|数据|算法|写代码|技术|产品|编程|小程序|自动化/i],
  ['mediation',/调解|公益|援助|服务|倾听|心理|志愿|沟通/],
  ['design',/信息设计|写作|设计|创意|内容|绘画|媒体|科普|排版|剪辑|策划/],
  ['review',/法院|法官|检察|调查|核查|研究|证据|查资料|考公/],
  ['business',/法务|合规|企业|公司内部|业务|咨询|风控/],
  ['deal',/并购|非诉|交易|投行|合同|尽调|谈判/],
  ['dispute',/诉讼|开庭|辩论|争议|刑事|民事|诉讼律师/]
 ];
 const cut=(s,n=70)=>s.length>n?s.slice(0,n-1)+'…':s;
 const version=s=>1+(s.visitOffset||0)+s.visits.length;
 // Explicit changes of plan in later, confirmed visits take precedence. Keep the
 // original choices intact, even when the person no longer wants that job.
 function direction(notes){
  const no=new Set(),yes=new Map();
  for(const note of notes){
   const list=String(note||'').split(/[，,。；;！\n]|但是|不过|而是|更喜欢|更想|改成|转向|转做|改做|又想/);
   for(const line of list){
    const hit=routes.find(([,rx])=>rx.test(line));if(!hit)continue;
    const id=hit[0];
    yes.delete(id);
    if(/不想|不再做|不喜欢|放弃|没兴趣|不适合|不太想|不考虑|不打算|不愿|不爱|不做|讨厌/.test(line))no.add(id);
    else{no.delete(id);yes.set(id,note)}
   }
  }
  const [id='',note='']=[...yes].at(-1)||[];
  return {id,note,no}
 }
 const topic=text=>direction([text]).id;
 const sample={
  tech:['把重复劳动变成一个能试用的小工具','用一份虚构清单做缺件提示，请同学独自试用，记下第一次卡住的地方。'],
  mediation:['听完双方的顾虑，再试着连接两边','找同学模拟一次分歧，各用两句话复述对方的需求，请对方纠正。'],
  design:['把复杂的话说得让人愿意读','把一段课堂材料改成一页图文说明，请一位没学过法律的朋友复述要点。'],
  review:['独立查证，再对照自己的判断','选两份观点不同的课堂材料，分列事实和推测，各标一处还缺的证据。'],
  business:['把专业判断换成业务同事能用的建议','用一次模拟采购写两种方案，给同学讲三分钟，问他还缺什么信息。'],
  deal:['在时间和交易条件之间找平衡','挑一份虚构的合作协议，标出两个签前要核实的问题，再试着说明理由。'],
  dispute:['把一段争议整理成能核实的事实','把一段虚构聊天画成时间线，请同学挑一句反驳，再回去检查原文。']
 };
 function reference(s,profile){
  const last=s.visits.at(-1);
  const prev=last?'上次（'+last.date+'）你说：“'+cut(last.text)+'” 我们约好：'+cut(last.action):
   profile?.goal?'开场时，你想试试「'+profile.goal+'」。':profile?.interest?'上次你提到对「'+profile.interest+'」有兴趣。':'';
  const answered=Object.entries(s.replies).find(([,text])=>text);
  const preferred=s.survey.anchor_favorite?'L0'+s.survey.anchor_favorite[1]:answered?.[0];
  const row=s.path.find(x=>x.id===preferred)||s.path.find(x=>x.answer.feel[4]===2)||s.path.at(-1);
  const fact=row?'在「'+ROTATION.scenes[row.id].short+'」那一幕，你选择了“'+RotationCore.selected(s,row.id).label+'”':'';
  const note=s.survey.self_note||answered?.[1];
  return [prev,fact,!last&&note?(s.track==='L'?'复盘时你说：“':'当时的感受是：“')+cut(note)+'”':''].filter(Boolean).join(' ')
 }
 function suggest(s,profile,text,history=[]){
  const previous=s.visits.at(-1),all=history.map(t=>t.text).concat(text).join('。');
  const hint=direction([profile?.goal,profile?.interest,...s.visits.map(v=>v.text),all]).id;
  const route=hint||(s.track==='L'?'dispute':'deal');
  const [skill,task]=sample[route],short=Pathways.jobs[route].short;
  let advice,ask,action=task;
  if(/别再|不再|不喜欢|不想|不合适|不适合|想换|换方向|转行|想转|改变主意|讨厌/.test(text)){
   advice='先分开看，是工作内容变了，还是一起做事的人、期限和节奏变了？暂时不需要沿用之前的方向。';
   action=topic(text)?'用 30 分钟试一次「'+short+'」的日常：'+task:'列出最近一件想保留的事和一件不想重复的事，各写下当时的工作环境。';
   ask='这次你想保留的，具体是哪一小段？'
  }else if(/疲惫|很累|好累|压力|焦虑|加班|紧张|消耗|没时间|来不及|内耗|太忙|睡眠|熬夜/.test(text)){
   advice='做得来和愿意每周重复，是两件事。先缩小任务，看看在时间可控时，你还愿不愿意继续。';
   action='挑一个熟悉的环节，只做 20 分钟就停。记下开始前和结束后的精力，隔天再对照。';
   ask='让你累的是事情本身，还是反复被催、被打断？'
  }else if(/失败|被拒|没通过|没拿到|没做好|不会|做不到|碰壁|落选|没过|没成功/.test(text)){
   advice='一次结果还不能说清你适不适合。把那次反馈变成一个能重做的小环节，先验证你能改变的部分。';
   action='找同学复盘一次具体卡点，重做一个版本，请对方只反馈一个改进点。';
   ask='如果只重来十分钟，你最想改哪一步？'
  }else if(/做完了|已经试|完成了|试过|顺利|拿到|录取|通过了|成功|做到了/.test(text)&&previous){
   advice='拿这次经历和上次的约定对照。比起结果，更值得记住的是你主动多做了一步的那个时刻。';
   action='回看「'+cut(previous.action,36)+'」，换一个场景再试，记录哪些步骤仍然想做。';
   ask='这一次，哪一步超出了你原来的预期？'
  }else if(hint){
   advice='你可以从「'+short+'」里挑一个动作试：'+skill+'。先看真实感受，再决定是否把它放进长期计划。';
   ask=Pathways.questions[route]
  }else{
   advice='你刚才提到“'+cut(text,38)+'”。先把它和之前的工作日对照，看看这次多了什么、又少了什么。';
   action='用 15 分钟把这次和上次各写成一行：做了什么、和谁一起、做完还想不想继续。';
   ask='这里面，哪件事即使没有人催你也愿意再做？'
  }
  if(history.length&&/^(怎么做|能具体点|具体一点|举个例子|下一步)/.test(text)){
   const first=history.at(-1);
   advice='把刚才的建议拆小。先留出一小段没人打断的时间，只交一份能被别人看到的草稿。';
   action='先做 15 分钟：'+cut(first.action,78)+' 结束时记一句最想修改的地方。';
   ask='哪一天能给这个小试验留出这段时间？'
  }
  return {advice,ask,action:action.slice(0,180)}
 }
 return {version,direction,topic,reference,suggest,cut}
})();
