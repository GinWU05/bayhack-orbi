// 无 DOM 的剧本状态机。只保存玩家实际到达的节点；分支、后果与金额从路径重算。
window.RotationCore=(()=>{
 const {cases}=ROTATION_TEXT,{scenes,tracks,closing,compact,briefScenes,background}=ROTATION;
 const letters='ABCDEFGH';
 const multi=new Set(['M02','M03','M09','M11','M18']);
 const matrix=new Set(['M13','M15']);
 const learn=id=>!!cases[id]?.correct||matrix.has(id)||id==='M09'||id==='M11';
 const blank=()=>({keys:[],rows:[],edits:[],note:'',extra:'',supplement:'',memo:'',will:null,cost:null,hints:0,diff:false,seen:[],clips:[],elapsed:0});
 function fresh(){
  return {stage:'morning',track:'',id:'',mode:'task',path:[],draft:blank(),first:null,compact:false,court:false,
          checkin:{will:null,cost:null},gaps:[],
          followUp:'',postscript:'',again:null,reflection:'',tiring:'',reply:'',support:'',walk:false,pose:null}
 }
 function start(s,route){
  const track=route==='Q'?'M':route;
  if(!Object.hasOwn(tracks,track)||s.stage!=='desk'||s.id)return false;
  s.compact=route==='Q';s.track=track;s.stage='play';to(s,s.compact?compact[0]:track+'01');return true
 }
 function to(s,id){
  s.id=id;s.view='';s.mode=cases[id]?.prompt?'write':'task';s.draft=blank();s.first=null
 }
 const choice=(s,id)=>s.path.find(a=>a.id===id)?.answer.keys.join('')||'';
 const option=(id,key)=>cases[id]?.options.find(q=>q.key===key);
 const selected=(s,id)=>option(id,choice(s,id));
 const route=s=>s.compact?'Q':s.track;
 const scene=(s,id=s.id)=>s.compact&&briefScenes[id]?{...scenes[id],...briefScenes[id]}:scenes[id];
 const ids=track=>Object.keys(scenes).filter(id=>id.startsWith(track)).sort();
 const order=s=>s.compact?compact:s.track==='M'?ids('M'):
  s.track==='L'?ids('L').filter(id=>id<'L12'||id>='L18'||(s.court?id!=='L12':id==='L12')):[];
 const prior=s=>order(s).filter(id=>s.id==='END'||id<s.id);
 const skipped=s=>prior(s).filter(id=>!s.path.some(r=>r.id===id));
 // The green Next button is a scene transition, not a second submission.
 // Leaving during feedback should keep the answer the player just handed in.
 const submitted=s=>s.stage==='play'&&s.mode==='echo'&&complete(s.id,s.draft)?
  [...s.path,{id:s.id,answer:s.draft,first:s.first}]:s.path;
 // Seeking constructs a new prefix; only submitted work on the same path
 // survives. The caller keeps one undo point outside this playable state.
 function seek(s,kind,target){
  const out=fresh();
  if(['morning','mail','desk'].includes(target)){out.stage=target;return out}
  out.stage='desk';
  if(!start(out,kind))return null;
  const same=route(s)===kind,law=kind==='L';
  if(['night','leave','reflect'].includes(target)){
   out.stage=target;to(out,law&&target!=='reflect'?'L18':'END')
  }else{
   if(!Object.hasOwn(scenes,target)||target[0]!==out.track||out.compact&&!compact.includes(target))return null;
   to(out,target)
  }
  const records=same?submitted(s):[];
  const trial=law&&same&&(s.id==='L11'&&s.mode==='echo'?next('L11',s.draft.keys[0],s)==='L13':s.court);
  if(law)out.court=out.id==='END'||out.id>='L18'?trial:out.id>='L13';
  const allowed=prior(out),switching=law&&same&&trial!==out.court;
  if(same)out.path=structuredClone(records.filter(r=>allowed.includes(r.id)&&(!switching||r.id<'L11')));
  out.gaps=skipped(out);
  if(out.stage==='reflect'&&same&&s.id==='END'){
   for(const k of ['reply','postscript','followUp','again','reflection','tiring','support','checkin'])out[k]=structuredClone(s[k])
  }
  return out
 }
 function flags(s){
  const set=new Set();
  if(s.track!=='L')return set;
  for(const id of prior(s)){
   const flag=selected(s,id)?.flag||(id==='L11'?(s.court?'fight':'cash'):background[id]);
   if(flag)set.add(flag);
   if(flag==='fight')set.add(set.has('ticket')||set.has('log')?'found':'missing')
  }
  return set
 }
 const matches=(set,k)=>!k||k.split('+').every(x=>set.has(x));
 function lines(s){
  const set=flags(s);
  return (cases[s.id]?.lines||[]).filter(([k])=>matches(set,k)).map(([,line])=>line)
 }
 function next(id,key,s){
  if(id[0]==='L')return option(id,key)?.jump||null;
  if(s?.compact)return compact[compact.indexOf(id)+1]||'END';
  return id==='M20'?'END':'M'+String(Number(id.slice(1))+1).padStart(2,'0')
 }
 function count(id){
  return cases[id]?.rows?.length||cases[id]?.options.length||0
 }
 const listSize=v=>v.keys.length+Number(!!v.supplement?.trim());
 function complete(id,v){
  if(!cases[id])return false;
  if(matrix.has(id))return cases[id].rows.every((_,i)=>Number.isInteger(v.rows[i])&&v.rows[i]>=0&&v.rows[i]<(id==='M13'?2:4));
  if(id==='M09'&&!v.keys.length)return listSize(v)>0;
  return v.keys.length>0&&(multi.has(id)||v.keys.length===1)&&v.keys.every(k=>letters.slice(0,count(id)).includes(k))&&
    (id!=='M09'||v.keys.every(k=>{const item=v.edits[letters.indexOf(k)];return item==null||item.trim()}))
 }
 function answer(s){
  const {id,draft:v}=s,a=cases[id];
  if(!a)return '';
  if(id==='M09')return v.keys.map(k=>{
   const i=letters.indexOf(k),row=a.rows[i];
   return row[1]+'：'+(v.edits[i]??row[2])
  }).concat(v.supplement?.trim()?['另行补充：'+v.supplement.trim()]:[]).join('\n');
  if(id==='M11')return v.keys.map(k=>a.rows[letters.indexOf(k)]).join('\n');
  if(matrix.has(id))return a.rows.map(([label],i)=>{
   const n=v.rows[i];return label+'：'+(Number.isInteger(n)?(id==='M13'?a.rows[i][1+n]:a.rows[n][1]):'未选')
  }).join('\n');
  return v.keys.map(k=>k+'  '+option(id,k)?.label).join('\n')
 }
 function submit(s){
  if(s.stage!=='play'||s.mode!=='task'||!complete(s.id,s.draft))return false;
  if(!s.first)s.first=structuredClone(s.draft);
  s.mode='echo';return true
 }
 function demonstrate(s){
  if(s.stage!=='play'||s.view||s.mode!=='task'||!learn(s.id))return false;
  const {id,draft}=s;
  if(matrix.has(id)){
   cases[id].rows.forEach((_,i)=>{if(!Number.isInteger(draft.rows[i]))draft.rows[i]=id==='M13'?0:i})
  }else if(multi.has(id)){
   const shown=cases[id].correct||({M09:'ABD',M11:'D'})[id];
   draft.keys=[...new Set([...draft.keys,...shown])].sort()
  }
  if(!draft.demo)draft.hints++;
  draft.demo=true;
  return true
 }
 function advance(s){
  if(s.stage!=='play'||s.mode!=='echo'||!complete(s.id,s.draft))return false;
  const id=next(s.id,s.draft.keys[0],s);if(!id)return false;
  if(s.id==='L11')s.court=id==='L13';
  s.path.push({id:s.id,answer:s.draft,first:s.first});
  to(s,id);
  if(id==='L18'||(id==='END'&&s.track==='M'))s.stage='leave';
  else if(id==='END')s.stage='reflect';
  return true
 }
 // Rebuild the papers with only the facts known *before* this decision.
 // No file is looked up by a player-supplied path or a stored HTML fragment.
 function archive(s,i){
  const r=s.path[i];
  if(!r)return null;
  const past={...s,stage:'play',id:r.id,path:s.path.slice(0,i),draft:r.answer};
  const papers=rotationPapers(past);
  const traces=r.answer.clips.map(clip=>{
   const match=/^(.+?) · 第 (\d+) 段：([\s\S]+)$/.exec(clip);
   if(!match)return null;
   const key=Object.keys(papers).find(k=>papers[k].title===match[1]);
   const index=Number(match[2])-1,line=papers[key]?.lines[index],excerpt=match[3];
   return line?.includes(excerpt)?{key,index,excerpt}:null
  });
  return {papers,traces,past}
 }
 const rules=rotationRules({flags,matches,choice,selected,option,answer,letters,lines,matrix,listSize});
 const {outcome,feedback,carry,debrief}=rules;
 function report(s){
  if(!s.track)return '';
  const t=tracks[s.track],o=outcome(s);
  const out=['湾畔律所  /  '+t.title,'见习工作手记 · 湾畔的一天',t.role,t.scope,''];
  if(s.compact)out.push('并购精华 · 六幕');
  if(skipped(s).length)out.push('时间线跳转：'+skipped(s).join('、')+' 由团队交接。');
  if(s.id==='END'&&o){
   out.push('项目回顾',o.title,o.text);
   if(s.track==='L')out.push('一审支持：'+(o.award==null?'调解':o.award+' 元')+'；回款：'+o.received+' 元；欠薪余额：'+o.unpaid+' 元',o.fees,o.handover)
  }
  if(s.id==='END'&&s.stage==='journal'){
   const recap=rules.practice(s);
   out.push('','工作表现 · '+recap.skills,'再做意愿 · '+recap.will,'主观消耗 · '+recap.cost);
   if(recap.support)out.push('可尝试的支持 · '+recap.support);
   out.push('下一步 · '+recap.next)
  }
  out.push('','我的工作记录');
  const list=s.path.slice();
  if(s.stage==='play'&&cases[s.id])list.push({id:s.id,answer:s.draft,first:s.first,current:true});
  for(const [i,r] of list.entries()){
   const v=r.answer,rows=ans=>[answer({id:r.id,draft:ans}),ans.note,ans.extra].filter(Boolean).join('\n');
   out.push('',r.id+'  '+cases[r.id].title+' / '+scene(s,r.id).day+' '+scene(s,r.id).time+(r.current?'（进行中）':''));
   const at={...s,id:r.id,path:s.path.slice(0,i),draft:v},papers=rotationPapers(at);
   out.push('现场：'+scene(s,r.id).place+' · '+scene(s,r.id).ask);
   if(r.first&&rows(r.first)!==rows(v))out.push('首稿：'+rows(r.first));
   out.push('我的记录：'+(rows(v)||'未填写'));
   if(v.memo)out.push('给主办的便签：'+v.memo);
   if(v.demo)out.push('本幕参考了带教示范。');
   if(v.seen.length)out.push('查看：'+v.seen.map(k=>papers[k]?.title).filter(Boolean).join(' / '));
   const follow=carry(at);
   if(follow.length)out.push('前情跟进：'+follow.join(' '));
   for(const excerpt of v.clips)out.push('摘录：'+excerpt);
   if(!r.current||s.mode==='echo')out.push('回音：'+feedback(at).text);
   const feel=k=>(s.checkin?.[k]?.id===r.id?s.checkin[k].value:v[k])||'未填';
   out.push('使用提示 '+v.hints+' 次；再做意愿 '+feel('will')+'；消耗感 '+feel('cost'))
  }
  out.push('','夜间与复盘');
  if(s.reply)out.push('晚间回复：'+s.reply);
  if(s.postscript)out.push('给明早的便签：'+s.postscript);
  if(s.followUp)out.push('小饼：'+debrief(s),s.followUp);
  if(s.again!==null)out.push('带薪一小时：'+(s.track==='L'?ROTATION_TEXT.reflection:closing)[s.again]);
  if(s.reflection)out.push('最想再做：'+s.reflection);
  if(s.tiring)out.push('不想每周重复：'+s.tiring);
  if(s.support)out.push('需要的支持：'+s.support);
  return out.join('\r\n')+'\r\n'
 }
 return {fresh,blank,start,to,choice,selected,flags,lines,next,complete,answer,submit,advance,
  report,archive,learn,matrix,multi,letters,count,listSize,route,scene,order,skipped,submitted,seek,demonstrate,...rules}
})();
