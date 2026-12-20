// The printed page and TXT export use the same set of observations and confirmed visits.
window.CareerLetter=(()=>{
 const R=RotationCore;
 function build(s,profile){
  const ctx=OpeningCard.clean(profile),atlas=CareerAtlas.build(s,ctx);
  const current=s.visits.at(-1),previous=s.visits.at(-2);
  const track=ROTATION.tracks[s.track],salut='致'+(ctx.name||'今天来上班的你');
  const self=[ctx.background?'你说自己是「'+ctx.background+'」':'',ctx.interest?'对「'+ctx.interest+'」感兴趣':'',
   ctx.goal?'想试试「'+ctx.goal+'」':''].filter(Boolean).join('，');
  const outcome=R.outcome(s);
  const survey=R.surveyLines(s);
  const origin=PairNotes.reference({...s,visits:[]},ctx);
  const opening=origin||'先从一段你感兴趣的工作开始。还没有亲自做过的事，暂时留白。';
  const highlight=atlas.axes.flatMap(x=>x.examples).find(x=>x.feel[2]===2);
  const cost=atlas.axes.flatMap(x=>x.examples).find(x=>x.feel[1]===2);
  const insight=R.insights(s)[0]||
   (highlight?'你在「'+highlight.scene+'」时很投入。':s.feel?.[2]===2?'你对今天的并购实务很有投入感。':'')+
   (cost?'「'+cost.scene+'」让你很累，下次留出一点恢复时间。':s.feel?.[1]===2?'今天整体节奏让你觉得有点累，下次留出一点恢复时间。':'')||
   (s.path.length?'一次选择，只能说明那一刻你试了什么。再换个环境，看看哪些做法依然顺手。':'时间线里跳过的部分，不算成你的经历。');
  const next=current?current.action:atlas.plans[0].try;
  const note=[self?self+'。':'',opening,insight,current?'这次你补充了：“'+current.text+'”':'',current?.advice,
   '下一步，'+next,'等你再回来时，我们就从这一步聊起。'].filter(Boolean);
  const decisions=R.observed(s).map(a=>({...a,tags:(R.selected(s,a.id).skills||[]).join(' · ')}));
  return {decisions,salut,opening,next,note,atlas,track:track.title,group:track.group,insight,outcome,survey,
   current,previous,visits:s.visits.slice(),version:PairNotes.version(s),count:s.path.length,archive:false}
 }
 function plain(m){
  const a=m.atlas,lines=['小饼的来信 · 职业探索手记　/　第 '+m.version+' 版',m.salut,m.track,m.outcome.title,...m.outcome.lines,
   '',...m.note,'','可能的自己',...a.possible.map(x=>x.title+' · '+x.sample.id+' '+x.sample.choice),
   '','工作偏好（自述与多次同向观察，不是评分）',...a.traits.map(x=>x.name+'：'+x.lean+' '+x.source),'','能力足迹'];
  for(const x of a.axes){
   lines.push('',x.name+' · '+x.tag,x.message);
   for(const v of x.examples)lines.push(v.id+' '+v.scene+'　'+v.choice,v.effect,...v.feelings);
   lines.push('可以试试：'+x.advice)
  }
  lines.push('','我的决定',...m.decisions.map(d=>d.id+' '+d.scene+' '+d.choice+' '+d.tags),'','当时的体感',...m.survey,'','三条并行的路径');
  for(const r of a.plans)lines.push('',r.label+' · '+r.name,r.do,'线索：'+r.why,'未知：'+r.unknown,'上限：'+r.limit,'模拟工作练习：'+r.try,'复盘：'+r.review);
  for(const r of [a.policy,...a.openings].filter(Boolean))lines.push('',r.title,r.source+' · '+r.verifiedAt,r.url,r.learn);
  if(m.visits.length)lines.push('','回访记录'+(m.version>25?'（最近 24 次）':''));
  for(const v of m.visits)lines.push('',v.date,'我的近况：'+v.text,'小饼的建议：'+v.advice,'约好的下一步：'+v.action);
  lines.push('','这封信只供个人探索，不作招聘筛选。');
  return lines.join('\r\n')+'\r\n'
 }
 return {build,plain}
})();
