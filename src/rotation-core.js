// 两条相互独立的单选路线。只归档真正交付过的节点，跳过的节点不会替玩家作答。
window.RotationCore=(()=>{
 const {cases,survey}=ROTATION_TEXT,{scenes,tracks,brief}=ROTATION;
 const blank=()=>({keys:[],extra:'',seen:[],clips:[],elapsed:0,feel:Array(5).fill(null)});
 const emptySurvey=()=>({...Object.fromEntries(survey.map(row=>[row[5],null])),anchor_favorite:'',anchor_drain:'',self_note:''});
 function fresh(){
  return {stage:'morning',track:'',id:'',view:'',mode:'task',path:[],draft:blank(),first:null,gaps:[],
   survey:emptySurvey(),feel:Array(5).fill(null),replies:{},confirm:{},visits:[],visitOffset:0,letterId:'',walk:false,pose:null}
 }
 function to(s,id,introduce=false){
  s.id=id;s.view='';s.mode=introduce?'brief':'task';s.draft=blank();s.first=null
 }
 function start(s,track){
  if(!Object.hasOwn(tracks,track)||s.stage!=='desk'||s.id)return false;
  s.track=track;s.stage='play';to(s,track+'01',true);return true
 }
 const choice=(s,id)=>s.path.find(a=>a.id===id)?.answer.keys[0]||'';
 const option=(id,key)=>cases[id]?.options.find(q=>q.key===key);
 const selected=(s,id)=>option(id,choice(s,id));
 const scene=(s,id=s.id)=>s.mode==='brief'&&id===s.id?{id,...brief[s.track]}:scenes[id];
 const order=s=>s.track?Object.keys(scenes).filter(id=>id.startsWith(s.track)).sort():[];
 const skipped=s=>order(s).filter(id=>(s.id==='END'||id<s.id)&&!s.path.some(a=>a.id===id));
 const complete=(id,d)=>!!(d&&d.keys.length===1&&option(id,d.keys[0]));
 const submitted=s=>s.stage==='play'&&s.mode==='echo'&&complete(s.id,s.draft)?
  [...s.path,{id:s.id,answer:s.draft,first:s.first}]:s.path;
 const rules=rotationRules({choice,selected,submitted});
 function seek(s,kind,target){
  const out=fresh();
  if(['morning','mail','desk'].includes(target)){out.stage=target;return out}
  out.stage='desk';
  if(!start(out,kind))return null;
  if(target==='brief')return out;
  if(['night','leave','reflect'].includes(target)){
   out.stage=target;to(out,'END')
  }else{
   if(!Object.hasOwn(scenes,target)||target[0]!==kind)return null;
   to(out,target)
  }
  if(s.track===kind){
   out.path=structuredClone(submitted(s).filter(a=>out.id==='END'||a.id<out.id));
   if(target==='reflect'&&s.id==='END'){
    for(const key of ['survey','feel','confirm','replies','visits','visitOffset','letterId'])out[key]=structuredClone(s[key])
   }
  }
  out.gaps=skipped(out);return out
 }
 function answer({id,draft}){
  return option(id,draft.keys[0])?.label||''
 }
 function submit(s){
  if(s.stage!=='play'||s.mode!=='task'||s.view||!complete(s.id,s.draft))return false;
  s.first=structuredClone(s.draft);s.mode='echo';return true
 }
 function advance(s){
  if(s.stage!=='play'||s.mode!=='echo'||!complete(s.id,s.draft))return false;
  const sequence=order(s),id=sequence[sequence.indexOf(s.id)+1]||'END';
  s.path.push({id:s.id,answer:s.draft,first:s.first});
  to(s,id);
  if(id==='END')s.stage='leave';
  return true
 }
 function back(s){
  if(s.stage!=='play'||s.view)return false;
  if(s.mode==='echo'){
   s.mode='task';s.draft={...s.draft,keys:[]};s.first=null;return true
  }
  if(s.mode!=='task')return false;
  const sequence=order(s),idx=sequence.indexOf(s.id);
  if(idx<=0)return false;
  const prevId=sequence[idx-1];
  const prev=s.path.at(-1)?.id===prevId?s.path.pop():null;
  to(s,prevId);
  if(prev){
   s.draft=structuredClone(prev.answer);
   s.draft.keys=[]
  }
  return true
 }
 function archive(s,i){
  const r=s.path[i];if(!r)return null;
  const past={...s,stage:'play',mode:'task',id:r.id,path:s.path.slice(0,i),draft:r.answer};
  const papers=rotationPapers(past);
  const traces=r.answer.clips.map(clip=>{
   const match=/^(.+?) · 第 (\d+) 段：([\s\S]+)$/.exec(clip);if(!match)return null;
   const key=Object.keys(papers).find(k=>papers[k].title===match[1]);
   const index=Number(match[2])-1,line=papers[key]?.lines[index],excerpt=match[3];
   return excerpt&&line?.includes(excerpt)?{key,index,excerpt}:null
  });
  return {papers,traces,past}
 }
 function surveyLines(s){
  if(s.track!=='L'){
   const feels=rules.feelings(s);
   const note=s.survey.self_note?['你对今天实习体验感受如何？ '+s.survey.self_note]:[];
   const legacy=rules.questions(s).flatMap(q=>s.replies[q.id]?[q.prompt+' '+s.replies[q.id]]:[]);
   return [...feels,...note,...legacy];
  }
  const lines=survey.flatMap(([,name,,left,right,key])=>{
   const value=s.survey[key];return value==null?[]:[name+'：'+['',left,'偏低','一般','偏高',right][value]]
  });
  for(const [field,label] of [['anchor_favorite','想再试'],['anchor_drain','最耗神']]){
   const id='L0'+s.survey[field].slice(1);
   if(choice(s,id))lines.push(label+'：'+id+' '+scenes[id].short)
  }
  return [...lines,s.survey.self_note,...rules.insights(s)].filter(Boolean)
 }
 function report(s){
  if(!s.track)return '';
  const t=tracks[s.track],o=rules.outcome(s),out=['湾畔律所  /  '+t.title,'见习工作手记',t.role,t.scope,''];
  if(s.gaps.length)out.push('时间线略过：'+s.gaps.join('、')+'，不计为你的经历。');
  for(const {id,answer:v} of submitted(s)){
   out.push('',id+' '+scenes[id].day+' '+scenes[id].time+' '+cases[id].title,scenes[id].ask,
    answer({id,draft:v}),rules.feedback({...s,id,draft:v}).text,...v.clips);
   if(v.extra)out.push('便签：'+v.extra);
   if(id.startsWith('M'))out.push(...rules.feelings(v))
  }
  if(s.id==='END')out.push('',o.title,...o.lines,'',...surveyLines(s));
  for(const v of s.visits)out.push('',v.date+' · 回访',v.text,v.advice,'下一步：'+v.action);
  return out.join('\r\n')+'\r\n'
 }
 return {fresh,blank,start,to,choice,selected,option,complete,answer,submit,advance,back,report,archive,surveyLines,
  route:s=>s.track,scene,order,skipped,submitted,seek,...rules}
})();
