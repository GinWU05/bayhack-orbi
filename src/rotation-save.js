// 本机存档。读取时按选项重放节点，不从存档接受跳转、条件、HTML 或金额。
window.RotationSave=(()=>{
 const R=RotationCore,version=ROTATION_TEXT.sources.map(a=>a.slice(0,8)).join('-')+'-1';
 const key='orbit.rotation.'+version;
 const allowed=['morning','mail','outbound','desk','play','leave','homebound','night','reflect','journal'];
 const slots=['work','chat','client','bank','contract','report','compare'];
 const text=(v,l=600)=>typeof v==='string'?v.slice(0,l):'';
 const list=a=>Array.isArray(a)?a:[];
 function clean(a,id){
  const d=R.blank();if(!a||typeof a!=='object')return d;
  if(Array.isArray(a.keys)&&R.complete(id,a))d.keys=a.keys.slice();
  d.elapsed=Number.isInteger(a.elapsed)?Math.max(0,Math.min(3600000,a.elapsed)):0;
  d.extra=text(a.extra);d.seen=[...new Set(list(a.seen).filter(k=>slots.includes(k)))];
  d.clips=list(a.clips).slice(0,12).map(x=>text(x,320)).filter(Boolean);
  if(id.startsWith('M'))d.feel=d.feel.map((_,i)=>[0,1,2].includes(a.feel?.[i])?a.feel[i]:null);
  return d
 }
 function restore(q){
  if(!q||!allowed.includes(q.stage))return null;
  const s=R.fresh();s.stage=q.stage;
  if(['L','M'].includes(q.clockTrack))s.clockTrack=q.clockTrack;
  if(!['morning','mail','outbound','desk'].includes(s.stage)){
   if(!['L','M'].includes(q.track)||!Array.isArray(q.path)||q.path.length>8)return null;
   s.track=q.track;
   const ids=R.order(s);
   if(s.stage==='play'?!ids.includes(q.id):q.id!=='END')return null;
   s.id=q.id;
   for(const r of q.path){
    if(!r||!ids.includes(r.id)||r.id<=(s.path.at(-1)?.id||'')||s.id!=='END'&&r.id>=s.id)return null;
    const answer=clean(r.answer,r.id);if(!R.complete(r.id,answer))return null;
    s.path.push({id:r.id,answer,first:structuredClone(answer)})
   }
   s.gaps=R.skipped(s);
   if(s.stage==='play'){
    s.draft=clean(q.draft,s.id);
    if(q.mode==='echo'&&R.complete(s.id,s.draft)){
     s.mode='echo';s.first=structuredClone(s.draft)
    }else if(q.mode==='brief'&&s.id===ids[0])s.mode='brief';
    else s.draft.keys=[]
   }
  }
  if(['journal','reflect'].includes(s.stage)){
   if(s.track==='L'){
    for(const [,,,,,key] of ROTATION_TEXT.survey){
     const n=q.survey?.[key];if([1,2,3,4,5].includes(n))s.survey[key]=n
    }
    for(const key of ['anchor_favorite','anchor_drain']){
     const raw=q.survey?.[key];
     if(typeof raw==='string'&&/^S[1-8]$/.test(raw)&&R.choice(s,'L0'+raw[1]))s.survey[key]=raw
    }
    s.survey.self_note=text(q.survey?.self_note)
   }else{
    s.feel=s.feel.map((_,i)=>[0,1,2].includes(q.feel?.[i])?q.feel[i]:null);
    s.survey.self_note=text(q.survey?.self_note);
    for(const {id,power} of R.questions(s)){
     s.replies[id]=text(q.replies?.[id]);
     if(q.confirm?.[power]===true)s.confirm[power]=true
    }
   }
   s.letterId=typeof q.letterId==='string'&&/^[a-z0-9-]{8,64}$/.test(q.letterId)?q.letterId:'';
   s.visitOffset=Number.isSafeInteger(q.visitOffset)&&q.visitOffset>0&&q.visitOffset<1000000?q.visitOffset:0;
   s.visits=list(q.visits).slice(-24).flatMap(v=>{
    if(!v||!/^\d{4}-\d{2}-\d{2}$/.test(text(v.date,20))||!text(v.text)||!text(v.action)||!text(v.advice))return [];
    return [{date:v.date,text:text(v.text),action:text(v.action,180),advice:text(v.advice,800)}]
   })
   if(s.visits.length!==24)s.visitOffset=0
  }
  if(s.stage==='journal'&&['movie','letter'].includes(q.post))s.post=q.post;
  // Free movement is a pause over any scene, including a draft or a night call.
  s.walk=['outbound','homebound'].includes(s.stage)||q.walk===true;
  s.free=s.walk&&(q.free===true||!['outbound','homebound'].includes(s.stage));
  if(s.walk)s.post='';
  s.pose=q.pose&&['x','z','yaw','pitch'].every(k=>Number.isFinite(q.pose[k]))?
   {x:q.pose.x,z:q.pose.z,yaw:q.pose.yaw,pitch:q.pose.pitch}:null;
  if(s.stage==='play'&&s.mode!=='brief'&&slots.includes(q.view))s.view=q.view;
  if(s.stage==='desk'&&q.view==='work')s.view=q.view;
  s.stop=!!q.stop;
  return s
 }
 function open(warn){
  const mem='sessionStorage',disk='localStorage';
  let cache=null,task=0,flag=false,failed=false;
  function get(storage,k){
   try{return window[storage].getItem(k)}catch{return null}
  }
  function put(storage,k,value){
   try{
    if(value==null)window[storage].removeItem(k);
    else window[storage].setItem(k,value);
    return true
   }catch{return false}
  }
  function parse(value){
   if(!value||value.length>680000)return null;
   try{
    const q=JSON.parse(value);
    if(q.version!==version||!Number.isSafeInteger(q.stamp))return null;
    const s=restore(q.s);return s?{s,stamp:q.stamp}:null
   }catch{return null}
  }
  flag=get(disk,key+'.keep')==='1';
  const saved=[parse(get(mem,key)),flag&&parse(get(disk,key))].filter(Boolean).sort((a,b)=>b.stamp-a.stamp)[0];
  let current=saved?.s||null;
  function flush(){
   clearTimeout(task);task=0;
   if(!current)return;
   const stamp=Date.now(),data=JSON.stringify({version,stamp,s:current});
   // The report shelf has separate consent; long-lived game saves must not duplicate its conversation.
   cache=JSON.stringify({version,stamp,s:{...current,visits:[],visitOffset:0}});
   const a=put(mem,key,data),b=flag&&put(disk,key,cache);
   if((!a&&!b||flag&&!b)&&!failed){failed=true;warn('浏览器无法保存最新进度。请在本页继续并下载手记。')}
   return a||b
  }
  function mark(s,now=false){
   current=s;
   if(now)return flush();
   if(!task)task=setTimeout(flush,420)
  }
  function keep(on){
   if(on){
    flush();
    if(!put(disk,key+'.keep','1')||(cache&&!put(disk,key,cache))){
     put(disk,key+'.keep',null);flag=false;warn('这台电脑无法保存，请在当前页继续。');return false
    }
    flag=true;failed=false
   }else{
    flag=false;
    const a=put(disk,key,null),b=put(disk,key+'.keep',null);
    if(!a||!b)warn('无法移除长期存档，请检查浏览器的本机存储。')
   }
   return flag
  }
  function wipe(){
   clearTimeout(task);task=0;current=null;cache=null;flag=false;failed=false;
   put(mem,key,null);put(disk,key,null);put(disk,key+'.keep',null)
  }
  addEventListener('storage',e=>{if(e.key===null||e.key===key+'.keep'&&e.newValue!=='1')flag=false});
  addEventListener('pagehide',()=>{if(task)flush()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&task)flush()});
  return {mark,flush,keep,wipe,get retained(){return flag},get current(){return current}}
 }
 return {restore,open,key}
})();
