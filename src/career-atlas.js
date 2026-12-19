// Evidence ledger: a claim links to the work that produced it, not a score.
window.CareerAtlas=(()=>{
 const R=RotationCore,{skills,patterns,actions,selves}=CareerMap;
 function pattern(s,power){
  const events=s.track==='M'?s.path.filter(r=>ROTATION_TEXT.cases[r.id].power.endsWith(power)):[];
  const samples=events.map(r=>patterns[r.id]?.['ABC'.indexOf(R.choice(s,r.id))]).filter(Boolean);
  const repeat=samples.length>1&&new Set(samples).size===1?samples[0]:'';
  const conflict=samples.length>1&&!repeat;
  return {repeat,conflict,confirmed:!!(repeat&&s.confirm[power])}
 }
 function lookup(s,skill){
  if(s.track==='M')return R.questions(s).find(q=>q.power===skill.name)?.id;
  return ''
 }
 function footprint(s){
  const work=R.observed(s);
  return skills.map(skill=>{
   const examples=work.filter(item=>{
    if(s.track==='M')return item.skill.endsWith(skill.name);
    const tags=R.selected(s,item.id).skills;
    return tags.some(tag=>actions[tag][1]===skill.id)||
     skill.id==='team'&&(item.id==='L02'||item.id==='L05'&&R.choice(s,item.id)==='C'||item.id==='L08'&&R.choice(s,item.id)==='D')
   }).map(item=>{
    const row=s.path.find(r=>r.id===item.id);
    return {...item,feelings:R.feelings(row.answer),tags:(R.selected(s,item.id).skills||[]).map(tag=>actions[tag][0])}
   });
   const {repeat,conflict,confirmed}=pattern(s,skill.name);
   const tag=confirmed?'本人确认':conflict?'待验证':repeat?'待确认':examples.length?'行动线索':'未观察';
   const message=confirmed?'两次选择都指向「'+repeat+'」，你也确认这符合你的体验。':
    conflict?'你在两个情境中用了不同方法。先保留差异，等下次再看。':
    repeat?'两次出现相似做法，但还没有你的确认。':
    examples.length?'这是当时的行动记录，并不代表能力高低。':'这次没有相关的行动记录。';
   return {...skill,tag,message,examples,personal:s.replies[lookup(s,skill)]||''}
  })
 }
 function preferences(s,profile){
  return Internship.dimensions.map(([name,left,right],i)=>{
   const key=CareerMap.dimensions[i],skill=skills.find(x=>x.dimension===i);
   const self=profile?.answers?.slice(i*2,i*2+2)||[];
   const baseline=self.length===2&&self.every(Boolean)?self.map(x=>({A:-1,B:0,C:1})[x]):[];
   const events=s.path.flatMap(({id})=>{
    const delta=R.selected(s,id).axes?.[key];
    return delta==null?[]:[{id,value:Math.sign(delta)}]
   });
   const values=events.map(x=>x.value),both=vs=>vs.includes(-1)&&vs.includes(1);
   const observed=values.filter(Boolean);
   const conflict=both([...baseline,...observed]);
   const repeated=!conflict&&observed.length>=2;
   const stated=!conflict&&baseline.length===2;
   const direction=repeated?observed[0]:stated?Math.sign(baseline[0]+baseline[1]):null;
   const lean=conflict?'情境有别':direction==null?(events.length?'单次线索':'待体验'):direction===0?'兼顾两端':direction>0?right:left;
   return {id:skill.id,power:skill.name,name,lean,source:conflict?'待验证':repeated?events.map(x=>x.id).join('、'):stated?'开场自述':'',
    value:direction==null?null:direction===0?.3:1}
  })
 }
 function pathways(s,profile,axes){
  const {jobs,labels,questions,revisit}=Pathways;
  const {id:change,note,no}=PairNotes.direction(s.visits.map(v=>v.text));
  const interest=PairNotes.topic([profile?.interest,profile?.goal].filter(Boolean).join('。'));
  const home=s.track==='L'?'dispute':'deal';
  const first=s.track==='L'&&s.survey.self_engagement!=null&&s.survey.self_engagement<=2&&
   (s.survey.self_pressure>=4||s.survey.self_drain>=4)?'review':home;
  const transfer=axes.find(x=>x.id==='listen'&&x.examples.length)?'mediation':'business';
  const curiosity=s.track==='L'?'design':'tech';
  const candidates=[first,change||interest,transfer,curiosity,home,'tech','design','review',...Object.keys(jobs)];
  const ids=[...new Set(candidates.filter(id=>id&&!no.has(id)))];
  // Don't keep prescribing a role someone has just said no to.
  const selected=ids.slice(0,3);
  if(!no.size&&!change&&!interest)selected[2]=curiosity;
  const evidence=R.observed(s);
  const pick=(skill,fallback)=>axes.find(x=>x.id===skill)?.examples[0]||fallback;
  while(selected.length<3)selected.push('');
  return selected.map((id,i)=>{
   if(!id){
    const [name,scene,unknown,task]=Pathways.alternatives[i];
    return {id:'explore'+i,label:labels[i],name,do:scene,why:'你想换个方向，先不限定职位。',unknown,
     limit:'不超过 1 小时，不花钱，不作长期承诺。',try:task,review:revisit[i]}
   }
   const work=jobs[id];
   const sample=pick(({mediation:'listen',review:'verify',deal:'risk',dispute:'verify',business:'risk',design:'write',tech:'team'})[id],evidence[i]||evidence[0]);
   const why=id===change?'回访时你说：“'+PairNotes.cut(note,45)+'”':id===interest?'开场时提到：'+PairNotes.cut(PairNotes.topic(profile.goal)===id?profile.goal:profile.interest):
    sample?sample.id+' · '+sample.choice:'这次还没有相关行动，先做一次小试验。';
   return {id,label:labels[i],name:work.short,do:work.scene,why,unknown:questions[id],limit:'不超过 1 小时，不花钱，不作长期承诺。',try:work.try,review:revisit[i]}
  })
 }
 function build(s,profile){
  const axes=footprint(s),traits=preferences(s,profile),plans=pathways(s,profile,axes);
  const possible=axes.filter(x=>x.examples.length).map(x=>({id:x.id,title:selves[x.id],sample:x.examples[0]}));
  const input=window.CareerBridge?.read()||{policies:[],vacancies:[]};
  const match=list=>list.filter(item=>plans.some(p=>p.id===item.route)).map(item=>({
   ...item,need:axes.filter(a=>item.skills.includes(a.id))
  }));
  return {axes,traits,plans,possible,policy:match(input.policies)[0],openings:match(input.vacancies).slice(0,3)}
 }
 return {build,pattern,footprint,preferences}
})();
