// 选项后的即时变化；不向上游打分。M 线的解释转成当下能看见的工作结果。
window.rotationRules=function({choice,selected,submitted}){
 const {cases,endings,review,maFeel}=ROTATION_TEXT;
 const {scenes}=ROTATION;
 const merger={
  M01:['你把开源模块的名字念给许工听，想请他当面区分自研和引用的部分。','你翻到技术资料的依赖清单，给每个待核模块留下一行对照。','疑点进入待核清单。访谈继续，你还需要找到对应的许可文件。'],
  M02:['你把问题缩到“哪些代码是团队写的”，等许工先讲技术事实。','你记下法务的对接需求，研发访谈先告一段落。','你向许工发出三方核对的邀请，准备当面厘清技术和许可两类问题。'],
  M03:['你翻到决议的签字页，财务需要进一步解释担保有没有实际签署。','你把决议日期和贷款资料并排放好，给尚未核实的执行情况留了空。','你把担保合同和履行材料列进后续索取清单。'],
  M04:['团队模板到了。你把通用问题换成开源许可和关联担保两项。','你按上午访谈的顺序从空白页搭起清单，每项后面预留一栏材料来源。','公开范本给了你一个骨架。你正把和这笔交易无关的条目划掉。'],
  M05:['第一份核心材料已经有了逐段批注，其余材料还等着分配时间。','你先给 124 份文件排出目录，圈出优先复核的几类。','你在项目群里提出分工，建议大家用一张表汇总各自的疑点。'],
  M06:['风险和可能后果被放在段首，周律师可以一眼看到需要向客户解释的地方。','你分开列出已知事实、缺失材料和判断边界，暂时没有写死结论。','你把补拿文件和核实履行情况写成了下一步动作。'],
  M07:['你标出必须先回答的问题。陈总知道哪些材料会影响签约时间。','你把未决事项移到交割条件草案，接下来要谈清楚谁来补、何时补。','你把风险拆成两列：签约前必须查清的，以及可以留在合同里处理的。'],
  M08:['你向林律师解释书面同意为什么重要，保留了这项要求。对方仍在等一个期限。','你先请林律师说清最难控制的环节，把客户不回复的情况单列出来。','你提出约定等待期限和替代处理办法，交给双方继续商量。']
 };
 function outcome(s){
  if(s.track==='M')return {code:'',title:choice(s,'M08')?'视频会议结束，下一轮条件待确认':'项目交接',lines:[]};
  return {
   code:'E1',
   title:'案件告一段落：当天调解到账 5 万元',
   lines:[
    '钱和店：当天 17:00 前，5 万元转到了周明卡里，月底的店面续租和货款交上了，面包店顺利保住。',
    '没解决的事：放弃了另外 5 万元；阿杰没有在老同学群公开澄清。周明说，当下最要紧的是先把店保住。'
   ]
  }
 }
 function carry(s){
  const {id}=s,a=cases[id];
  if(id==='L05'&&a.effects?.[0])return [a.effects[0]];
  if(id==='L06'&&a.effects?.[0])return [a.effects[0]];
  if(id==='L07'&&a.effects?.[1])return [a.effects[1]];
  if(id==='L08'){
   const o=outcome(s);return [o.title,...o.lines]
  }
  return []
 }
 function lines(s){
  const rows=cases[s.id]?.lines.slice()||[],extra=carry(s);
  if(s.id==='L06'){rows.splice(-1,0,...extra);return rows}
  return [...extra,...rows]
 }
 function feedback(s){
  const id=s.id,key=s.draft.keys[0];
  const row=cases[id]?.options.find(o=>o.key===key);
  const text=row?.echo||merger[id]?.['ABC'.indexOf(key)]||'';
  return {text,transition:cases[id]?.transition||''}
 }
 const observed=s=>s.path.map(({id,answer})=>({
  id,scene:scenes[id].short,choice:selected(s,id).label,skill:cases[id].power,
  effect:feedback({...s,id,draft:answer}).text,elapsed:answer.elapsed,
  hesitation:answer.elapsed>8000,feel:answer.feel.slice()
 }));
 function questions(s){
  if(s.track==='L')return [];
  const work=observed(s);
  return review.flatMap(([,prompt,power])=>{
   const all=work.filter(x=>x.skill.endsWith(power));
   if(!all.length)return [];
   const point=all.find(x=>x.feel[1]===2||x.feel[2]===2)||all.at(-1);
   return [{id:point.id,power,prompt,choice:point.choice}]
  }).sort((a,b)=>s.path.findIndex(x=>x.id===b.id)-s.path.findIndex(x=>x.id===a.id))
 }
 const debrief=s=>s.track==='L'?'这起十万块借款的小官司体验完啦。哪些时刻让你投入，哪些又让你觉得累？':ROTATION_TEXT.reviewLine;
 function insights(s){
  const a=s.survey,{self_engagement:e,self_pressure:p,self_drain:d,self_control:c}=a;
  const intense=p>=4||d>=4,lowControl=c!=null&&c<=2;
  return [
   e>=4&&intense&&'你愿意投入，也容易累。先跟着带教做一段节奏可控的工作，不急着独自扛下整案。',
   e>=4&&c>=4&&'你投入，也能稳住节奏。可以去争议解决团队试做证据梳理或调解辅助。',
   e>=4&&lowControl&&'案子吸引你，但信息模糊时不太踏实。先用模板打底，再对照一次规范的后台核查。',
   e!=null&&e<=2&&intense&&'这类高压来回让你抽离又耗神。下一次试试节奏更稳的案头研究，不必硬撑。',
   (choice(s,'L06')==='A'||choice(s,'L07')==='B')&&(p>=4||lowControl)&&'行动和体感有反差：你在争议面前顶了上去，但代价不低。试着记录连续几次之后的恢复时间。'
  ].filter(Boolean)
 }
 const feelings=v=>v.feel.map((n,i)=>n==null?'':maFeel[i][0]+'：'+maFeel[i][n+2]).filter(Boolean);
 function timeline(s){
  const log=submitted(s).map(({id})=>[scenes[id].time,scenes[id].short]);
  return log.length>4?[log[0],log[1],...log.slice(-2)]:log
 }
 return {outcome,carry,lines,feedback,observed,debrief,questions,insights,feelings,timeline}
};
