// Pure, local report model. No network requests, transcript, timestamps or raw
// quiz values are printed. A player can always see which scene a claim came from.
window.CareerLetter=(()=>{
 const R=RotationCore,{dimensions,evidence}=Internship,{jobs,litigation,interview,note}=Pathways;
 const {cases}=ROTATION_TEXT;
 const band=n=>n==null?null:n<=-5?-2:n<=-2?-1:n>=5?2:n>=2?1:0;
 function baseline(answers){
  return dimensions.map((_,i)=>{
   const pair=answers?.slice(2*i,2*i+2);
   if(pair?.length!==2||!pair.every(x=>['A','B','C'].includes(x)))return null;
   return pair.reduce((sum,x)=>sum+({A:-2,B:0,C:2})[x],0)*2
  })
 }
 const feeling=(s,r,k)=>s.checkin?.[k]?.id===r.id?s.checkin[k].value:r.answer[k];
 function observations(s){
  return s.path.map(r=>{
   const key=r.answer.keys.join(''),id=r.id,entry=evidence[id]?.[key];
   const [axis,weight,act]=entry||[null,null,litigation[id]?.[R.letters.indexOf(key)]];
   const will=feeling(s,r,'will'),cost=feeling(s,r,'cost');
   return {id,key,axis,weight,act,will,cost,scene:cases[id].title,paused:(r.first||r.answer).elapsed>8000}
  })
 }
 function aside(s,profile){
  const key=s.draft.keys.join(''),line=GuideNotes.after[s.id]?.[key];
  if(!line)return '';
  const [axis,value]=evidence[s.id][key],tone=band(baseline(profile?.answers)[axis]);
  if(!tone||!value)return line;
  if(tone*value<0)return line+(Math.abs(tone)===2?'这次换了个做法，感觉如何？':'这步和平常有点不同呢。');
  return line+(Math.abs(tone)===2?'这样做是不是挺顺手？':'')
 }
 // Keep feedback conversational. Only observations the player actually made
 // can trigger a contrast. A change of method is a question, never a verdict.
 function farewell(s,profile){
  const events=observations(s),base=baseline(profile?.answers);
  const signals=events.filter(x=>x.weight);
  const shifts=signals.filter(x=>band(base[x.axis])*x.weight<0);
  for(const x of shifts){
   const y=shifts.find(y=>y!==x&&y.axis===x.axis);
   if(y)return '「'+x.scene+'」和「'+y.scene+'」里，你两次换了平时的做法。哪一次最想再来？'
  }
  const focus=shifts.find(x=>Math.abs(base[x.axis])>=5||x.paused);
  if(focus)return '「'+focus.scene+'」时，你'+(focus.paused?'想了一会儿，':'')+'换了一种做法。当时觉得过瘾，还是有点累？';
  if(signals.some(x=>signals.some(y=>y.axis===x.axis&&x.weight*y.weight<0)))
   return '我看见你在不同场合换了做法。哪一幕最让你左右为难？';
  if(events.filter(x=>x.paused).length>=3)return '有几次你停下来想了好一会儿。还记得当时在权衡什么吗？';
  if(signals.length>=2&&signals.every(x=>base[x.axis]!=null&&Math.abs(base[x.axis]-4*x.weight)<=2))
   return '今天的做法和你开场说的很接近。哪件事最顺手？哪件事最费劲？';
  return R.debrief(s)
 }
 // One observation per node. The mean is put on the same -8…8 scale as the
 // paired questions. Never pool opposite signs, correct answers or missing data.
 function compare(base,events){
  return dimensions.map(([name,left,right],axis)=>{
   const before=base[axis],tone=band(before);
   const list=events.filter(x=>x.axis===axis&&x.weight);
   const direction=list.length?Math.sign(list[0].weight):0;
   const mixed=list.some(x=>Math.sign(x.weight)!==direction);
   const observed=list.length?4*list.reduce((n,x)=>n+x.weight,0)/list.length:null;
   const gap=before==null||observed==null?null:Math.abs(observed-before);
   // A tiring lunch alone (the v2 example) is not a refusal to collaborate.
   const conflict=list.some(x=>x.will&&x.will<=2||x.cost===5&&!(x.will>=4));
   const opposite=!!tone&&direction*before<0;
   let kind='clue';
   if(!list.length)kind='missing';
   else if(!mixed&&!conflict&&list.length>=2){
    if(opposite&&gap>=3)kind='other';
    else if(tone&&direction*before>0&&gap<=2)kind='match';
    else if(!tone)kind='pattern'
   }
   const pref=before==null?'':!tone?'开场时，两种方式你都能接受。':
    '开场你'+(Math.abs(tone)===2?'更喜欢':'略偏向')+(tone<0?left:right)+'。';
   const shown=list.map(x=>x.act).join('、');
   const [question,...clues]=Pathways.prompts[axis];
   const moment=events.find(x=>clues.includes(x.id)&&x.act);
   const label={missing:moment?'现场片段':'下次留意',other:'或许还有另一面',match:'说的和做的一样',pattern:'行动里的偏好',clue:'值得再试'}[kind];
   const story=kind==='missing'?(axis===3&&events.some(x=>x.id==='M07'&&x.key==='B')?
    '午间你挤出了一刻钟记要点。'+question:axis===4&&events.some(x=>x.id==='M20'&&x.key==='E')?
    '今天你给自己留了下班时间。'+question:(moment?'你选择了'+moment.act+'。':'')+question):
    '你选择了'+shown+'。'+(kind==='other'?'也许一遇到具体难题，你就愿意试试'+(direction<0?left:right)+'。':
    kind==='match'?'这和你一开始说的很接近。':kind==='pattern'?'在这些场合，你几次都用了'+(direction<0?left:right)+'的方式。':
    mixed?'你在不同情境下换过做法，再看看什么条件起了作用。':conflict?'下次可以换种节奏，比较哪种做法更省心。':
    list.length===1?question:'和开场说法有些距离，等下次再验证。');
   return {name,kind,label,text:pref+story,events:list}
  })
 }
 function energy(events){
  const comments=[];
  for(const x of events.filter(x=>x.will||x.cost)){
   const high=x.will>=4,low=x.will!=null&&x.will<=2,hard=x.cost>=4,light=x.cost!=null&&x.cost<=2;
   const msg=high&&light?'愿意再试，也不太累。下次可以争取一段完整的时间再做。':
    high&&hard?'很想再做，也确实耗力。试试缩短单次任务，做完找带教一起复核。':
    low&&hard?'又累又不想重复。可以换个搭档，看看是任务本身还是缺少支持。':
    low&&light?'做着不累，但暂时不太想重复。面试时不妨问问它占一天的多少时间。':
    hard?'这段让你很累。下次能不能在开始前约好谁来帮你看第一稿？':
    high?'你还愿意再试一次。不妨留意自己喜欢的是过程还是做完的感觉。':
    low?'暂时不想重复，先试试别的工作内容。':light?'你觉得这段比较轻松。下次再留意自己愿不愿意常做。':
    '你的感受在中间。熟悉做法以后，也许会有不同体验。';
   comments.push({line:'「'+x.scene+'」'+msg,priority:(x.will&&x.cost?3:0)+(high||low?2:0)+(hard||light?1:0)})
  }
  return comments.sort((a,b)=>b.priority-a.priority).map(x=>x.line)
 }
 const interests=[
  [/编程|软件|程序|技术|算法|科技|代码|数据|计算机|人工智能|\bAI\b/i,'tech'],
  [/产品设计|视觉|美术|传媒|设计|写作/,'design'],
  [/调解|公益|助人|社会工作|心理/,'mediation'],
  [/并购|非诉|文字|合同|尽调/,'deal'],
  [/辩论|辩护|诉讼|庭审|争议/,'dispute'],
  [/企业|商业|经济|金融|管理|沟通|法务/,'business'],
  [/研究|检察|公职|法官/,'review']
 ];
 function paths(events,context,axes,track){
  const pick=Object.fromEntries(events.map(x=>[x.id,x.key]));
  const votes=new Map(),ties={};
  function endorse(job,ids,value){
   const links=events.filter(x=>ids.includes(x.id)&&x.act);
   if(!links.length)return;
   // Route assembly is separate from the five dimensions. Do not punish
   // boundaries or fatigue; favour episodes the player explicitly wants again.
   const repeat=links.some(x=>x.will>=4);
   const aligns=axes.some(a=>a.kind==='match'&&a.events.some(x=>links.includes(x)));
   const bonus=(repeat?2:0)+(aligns?1:0);
   votes.set(job,(votes.get(job)||0)+value+bonus);
   ties[job]=[...new Set([...(ties[job]||[]),...links])]
  }
  const a=pick.M04,b=pick.M07,c=pick.M08,d=pick.M10,e=pick.M16,f=pick.M20;
  if(a==='C'||b==='C'||d==='C')endorse('business',['M04','M07','M10'].filter(id=>pick[id]==='C'),e==='A'?6:2);
  if(a==='A')endorse('dispute',['M04'],e==='B'?6:2);
  if(a==='B')endorse('review',['M04'],e==='C'&&f==='D'?7:2);
  if(b==='A'||b==='B')endorse('deal',['M07'],c==='B'||['A','B'].includes(f)?4:1);
  if(c==='B')endorse('deal',['M08'],2);
  if(c==='A')endorse('tech',['M08'],d==='B'?4:2);
  if(d==='B')endorse('tech',['M10'],e==='B'?4:1);
  if(d==='A')endorse('deal',['M10'],2);
  if(e==='A'||e==='C')endorse('business',['M16'],2);
  if(e==='B')endorse('deal',['M16'],1);
  if(f==='A'||f==='B')endorse('deal',['M20'],2);
  if(f==='D')endorse('review',['M20'],1);
  if(track==='L'){
   endorse('dispute',['L02','L04','L13','L15','L16'],2);
   endorse('business',['L10','L11','L17'],2);
   endorse('review',['L05','L08','L14'],2);
   if(pick.L01==='B'||pick.L09||pick.L18==='A')endorse('mediation',['L01','L09','L18'].filter(id=>id==='L09'||id==='L01'&&pick[id]==='B'||id==='L18'&&pick[id]==='A'),2)
  }
  const subject=value=>interests.find(([rx])=>rx.test(value||''))?.[1];
  const stated=subject(context.interest),focus=stated||subject(context.background);
  const natural=[...votes.keys()].sort((a,b)=>votes.get(b)-votes.get(a))[0]||focus||(track==='L'?'dispute':'deal');
  const alt=axes.some(x=>x.kind==='other'&&x.events[0].weight>0)&&natural!=='business'?'business':
    ({business:'review',tech:'business',deal:'dispute',dispute:'deal',review:'business',mediation:'review',design:'deal'})[natural];
  const extra=[focus,'tech','mediation','design'].find(id=>id&&id!==natural&&id!==alt);
  return [natural,alt,extra].map((id,i)=>{
   const job=jobs[id],linked=ties[id]?.map(x=>x.act).slice(0,2);
   const whyInterest=stated===id?'你开场提到「'+context.interest+'」。':'';
   const hook=linked?.length?whyInterest+'今天你试过'+linked.join('、')+'。':
    focus===id?whyInterest+'开场聊过的经验或兴趣，在这里也能用上。':
    i===0?'手里的线索还少，先拿这项工作当一次尝试。':
    i===1?'换个位置，和「'+jobs[natural].short+'」对照着试，留意自己的感受。':
    '如果先不限定专业，换到做工具或帮助使用者的一边，会有什么不同？';
   return {tag:['顺着今天的选择','换个视角','留给好奇心'][i],id,...job,hook}
  })
 }
 function build(s,profile){
  const ctx=profile||{},base=baseline(ctx.answers),events=observations(s);
  const axes=compare(base,events),routes=paths(events,ctx,axes,s.track);
  const highlights=[],energyLines=energy(events);
  const has=k=>events.find(x=>x.id===k);
  const contrast=axes.find(a=>a.kind==='other'),pause=contrast?.events.find(x=>x.paused)||events.find(x=>x.paused&&x.act);
  const leave=has('M20')?.key==='E',early=has('L18')?.key==='B';
  const anchor=events.find(x=>x.will>=4&&x.act)||events.find(x=>x.act);
  const snapshot=anchor?'你在「'+anchor.scene+'」选择了'+anchor.act+'。':'';
  if(contrast)highlights.push(contrast.name+'上，开场的偏好和现场的做法有些不同。'+contrast.events.map(x=>x.act).join('、')+'，也值得再试。');
  if(pause)highlights.push('在「'+pause.scene+'」你停了一会儿，最后选择'+pause.act+'。当时你在权衡什么？');
  if(leave)highlights.push('你按时下班了。约好明天再做，给自己留一段完整的晚上，也是安排工作。');
  if(early)highlights.push('你把回电约到明早，给对方一个明确的时间，也给自己留了休息的空间。');
  if(snapshot&&pause!==anchor&&!contrast?.events.includes(anchor))highlights.push(snapshot);
  for(const x of [...events].reverse()){
   if(highlights.length>=3)break;
   if(x.act&&x!==anchor&&x!==pause&&!contrast?.events.includes(x)&&!(leave&&x.id==='M20')&&!(early&&x.id==='L18'))highlights.push('「'+x.scene+'」里，你选择'+x.act+'。')
  }
  const work=s.path.filter(x=>R.learn(x.id)),revised=work.filter(x=>x.first&&R.answer({id:x.id,draft:x.first})!==R.answer({id:x.id,draft:x.answer}));
  const pending=work.find(x=>!R.feedback({id:x.id,draft:x.answer}).ok);
  const docs=s.path.find(r=>r.answer.clips.length||r.answer.memo);
  const practices=[];
  if(revised.length)practices.push('你读过批注，又改了一次「'+cases[revised[0].id].title+'」。想想哪一句提示帮到了你。');
  if(docs)practices.push('你在「'+cases[docs.id].title+'」留下了'+(docs.answer.clips.length?'原文摘录':'复核便签')+'，可以从工作记录找回当时的依据。');
  if(pending)practices.push('想再练一处，可以回看「'+cases[pending.id].title+'」：'+R.feedback({id:pending.id,draft:pending.answer}).text);
  else if(work.length)practices.push((work[0].answer.demo?'参考示范后，':'')+'「'+cases[work[0].id].title+'」最后交出的选择与带教核对要点一致。');
  if(s.again!=null)practices.push('多出一小时，你愿意试试：'+(s.track==='L'?ROTATION_TEXT.reflection:ROTATION.closing)[s.again]+'。');
  if(s.support)practices.push('你希望有这样的支持：「'+s.support+'」。');
  if(!energyLines.length)energyLines.push((anchor?'回想「'+anchor.scene+'」的最后一分钟。':'想一个刚忙完的时刻。')+'你是想多待一会儿，还是很想出去透口气？');
  if(s.reflection)energyLines.push('你想再试：「'+s.reflection+'」。');
  if(s.tiring)energyLines.push('你不想每周重复：「'+s.tiring+'」。');
  if(s.followUp)energyLines.push('你给小饼的回答：「'+s.followUp+'」。');
  const heading=contrast?'遇到难题时，你换了一种走法':!events.length?'还没走过的路，先留白':
   leave?'把未完的事留给明天':early?'约好下一通电话的时间':anchor?'从「'+anchor.act+'」说起':'从你亲手做过的工作说起';
  const opening=[
   ctx.background?'开场你说自己是「'+ctx.background+'」。':'',
   ctx.interest?'你提到对「'+ctx.interest+'」感兴趣。':'',
   ctx.experience==='yes'?'你有一段全职经历，可以把今天和熟悉的工作日比较。':'',
   events.length?'今天在湾畔律所，你跟了'+(s.track==='L'?'诉讼组的加急费案。':'非诉组的机器人收购项目。'):'今天先从几种工作的日常说起，挑一件你想试试的事。',
   s.gaps?.length&&events.length?'我挑了你接手之后的几幕，写给你看。':''
  ].filter(Boolean).join('');
  const next=events.length?'我的建议：'+(anchor?.will>=4?'从你愿意重做的「'+anchor.scene+'」出发，':'接下来，')+
   '把「'+routes[0].short+'」和「'+routes[1].short+'」各试一次。比较做完以后，还想不想继续。':
   '我的建议：从时间线选一个好奇的时刻，亲手试一下，再来读这封信。';
  const sections=[
   {title:'今天的几个瞬间',lines:[...highlights.slice(0,3),...practices]},
   {title:'开场的你，行动里的你',lines:axes.map(a=>a.name+' · '+a.label+'｜'+a.text)},
   {title:'什么让你充电，什么让你累',lines:energyLines},
   {title:'三条可以试试的路',lines:routes.map(r=>r.tag+' · '+r.title+'｜'+r.hook+r.scene+r.cost+r.unknown)},
   {title:'未来 14 天的小实验',lines:[...routes.map(r=>r.short+'｜'+r.try),'每次结束都问自己：愿意明天再来吗？最累的那一刻，少了什么支持？']},
   {title:'五种法律工作的日常',lines:Object.values(jobs).slice(0,5).map(r=>r.short+'｜'+r.scene+r.cost+r.unknown)},
   {title:'下次跟岗，可以这样问',lines:interview},
   {title:'留给两周后的你',lines:['挑一项学校的实践课、模拟法庭、公益志愿服务或开源社区活动。回来后，把最想再做一次的事写在这封信旁边。',note]}
  ].filter(item=>item.lines.length);
  const salut='致'+(ctx.name||'今天来上班的你');
  return {salut,heading,opening,next,sections,axes,routes}
 }
 function plain(m){
  return ['小饼的来信 · 职业探索手记',m.salut,m.heading,m.opening,m.next,
   ...m.sections.map(part=>[part.title,...part.lines].join('\r\n')),'—— 小饼，写在湾畔'].join('\r\n\r\n')
 }
 return {baseline,band,observations,compare,aside,farewell,build,plain}
})();
