// A versioned local checkpoint, not a transcript. Only the bundled drill can be
// resumed. Free-form writing is tab-scoped unless the author explicitly opts in.
window.createJourney=function(lesson,snapshot,onSaveFailure){
 const KEY='orbit.journey.v1',PRIVATE=KEY+'.notes',OPT=KEY+'.retain';
 const slots=['chat','contract','bank'];
 const signature=JSON.stringify([lesson.id,lesson.version,lesson.evidence,lesson.ask,lesson.requests]);
 let hash=2166136261;
 for(let i=0;i<signature.length;i++)hash=Math.imul(hash^signature.charCodeAt(i),16777619)>>>0;
 const pack=lesson.id+':'+hash.toString(16);
 let task=0,dirty=false,cache=null,closing=false;
 const allowed=()=>window.LESSON===lesson&&lesson.id==='LD-01';
 function get(where,key){
  try{
   const value=window[where].getItem(key);
   return value&&value.length<850000?JSON.parse(value):null
  }catch{return null}
 }
 function put(where,key,value){
  try{
   if(value==null)window[where].removeItem(key);
   else window[where].setItem(key,JSON.stringify(value));
   return true
  }catch{return false}
 }
 let retain=get('localStorage',OPT)===true,warned=false;
 const short=r=>[r.start,r.from,r.end,r.to];
 const ranges=refs=>slots.map(k=>refs[k]?short(refs[k]):null);
 const take=(a,n)=>Array.isArray(a)?a.filter(x=>Number.isInteger(x)&&x>=0&&x<n).slice(0,n):[];
 const memo=s=>typeof s==='string'?s.slice(0,800):'';
 function stash(){
  clearTimeout(task);task=0;
  if(!dirty||!allowed())return;
  const {book,phase,pose,visited,focus,which,job,mailRead,mailExpanded,accepted,checkedIn,story,afterWork,pref,partners}=snapshot();
  if(phase==='launch')return;
  dirty=false;
  const stamp=Date.now(),route={version:1,pack,stamp,phase,pose:{...pose},visited,which,focus,job,mailRead,mailExpanded,accepted,checkedIn,story,afterWork,
   partners:phase==='compare'?partners:[],refs:ranges(book.refs),asked:[...book.asked],requests:[...book.requests],pairs:book.pairs};
  const notes={pack,stamp,text:book.note,pref,clean:!book.dirty,drafts:book.drafts.slice(-80).map(a=>({
    note:a.note,refs:ranges(a.refs),ask:a.questions.map(q=>lesson.ask.findIndex(x=>x.join(' — ')===q)),
    missing:a.missing.map(x=>lesson.requests.indexOf(x))})),
    history:book.history.slice(-120).map(a=>[a.k,a.before?short(a.before):null])};
  cache={route,notes};
  put('sessionStorage',PRIVATE,notes);
  // A full disk or denied storage must not pair old notes with a new route.
  // Keep the last complete long-term pair. Save the new route tab-locally
  // when necessary so this tab can still resume its own unsent draft.
  if(retain){
   const old=get('localStorage',PRIVATE);
   const wrote=put('localStorage',PRIVATE,notes);
   if(!wrote||!put('localStorage',KEY,route)){
    if(wrote)put('localStorage',PRIVATE,old);
    put('sessionStorage',KEY,route);
    if(!warned){warned=true;onSaveFailure?.()}
    return false
   }
   warned=false;put('sessionStorage',KEY,null)
  }else{
   put('sessionStorage',KEY,put('localStorage',KEY,route)?null:route)
  }
  return true
 }
 function mark(){
  if(closing||!allowed()||document.body.dataset.phase==='launch')return;
  dirty=true;if(!task)task=setTimeout(stash,580)
 }
 function clear(){
  closing=true;clearTimeout(task);task=0;cache=null;dirty=false;
  put('localStorage',KEY,null);put('sessionStorage',KEY,null);put('sessionStorage',PRIVATE,null);put('localStorage',PRIVATE,null)
 }
 function read(){
  if(!allowed())return null;
  const local=get('localStorage',KEY),tab=get('sessionStorage',KEY);
  const q=cache?.route||(tab&&tab.stamp>=(local?.stamp||0)?tab:local);
  if(q?.version!==1||q.pack!==pack||!Number.isSafeInteger(q.stamp)||
    !q.pose||!['x','z','yaw','pitch'].every(k=>Number.isFinite(q.pose[k]))||
    !['roam','work','read','compare','report','review','evening','brief','jobs','cover','talk','phone','journal'].includes(q.phase))return null;
  const notes=[cache?.notes,get('sessionStorage',PRIVATE),retain?get('localStorage',PRIVATE):null]
    .find(v=>v&&v.pack===pack&&v.stamp===q.stamp);
  return {route:q,notes}
 }
 function restore(book,checkpoint){
  const {route:q,notes:n}=checkpoint;
  function decode(target,entries){
   for(const [i,k] of slots.entries()){
    const a=entries?.[i];if(!Array.isArray(a)||a.length!==4)continue;
    const r=book.locate(k,...a);if(book.valid(r))target[k]=r
   }
  }
  decode(book.refs,q.refs);
  for(const i of take(q.asked,lesson.ask.length))book.asked.add(i);
  for(const i of take(q.requests,lesson.requests.length))book.requests.add(i);
  if(Array.isArray(q.pairs))for(const p of q.pairs.slice(0,3))if(Array.isArray(p))book.pair(p[0],p[1]);
  if(n){
   book.note=memo(n.text);
   if(Array.isArray(n.drafts))for(const d of n.drafts.slice(-80)){
    if(!d||!memo(d.note).trim())continue;
    const refs={};decode(refs,d.refs);
    const missing=take(d.missing,lesson.requests.length).sort((a,b)=>a-b).map(j=>lesson.requests[j]);
    if(Object.keys(refs).length&&missing.length)book.drafts.push({refs,
     questions:take(d.ask,lesson.ask.length).map(j=>lesson.ask[j].join(' — ')),missing,note:memo(d.note)})
   }
   if(Array.isArray(n.history))for(const a of n.history.slice(-120)){
    if(!Array.isArray(a)||!slots.includes(a[0]))continue;
    const before=Array.isArray(a[1])&&a[1].length===4?book.locate(a[0],...a[1]):null;
    if(!a[1]||book.valid(before))book.history.push({k:a[0],before:before||undefined})
   }
   if(n.clean===true)book.saved()
  }
  return {focus:q.focus==='material'?'material':'person',visited:q.visited===true,which:slots.concat('report','client').includes(q.which)?q.which:'',
   pref:['再追问','对照材料','都不想','还不确定','跳过'].includes(n?.pref)?n.pref:'',job:take([q.job],5)[0]||0}
 }
 for(const e of ['click','change','input','keyup'])document.addEventListener(e,mark);
 window.addEventListener('pagehide',stash);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stash()});
 // An opt-out in a second tab also stops this one writing any further notes.
 window.addEventListener('storage',e=>{
  if((e.key===OPT&&e.newValue!=='true')||e.key===null){
   retain=false;
   const opt=document.getElementById('keepMemo');if(opt)opt.checked=false
  }
 });
 return {mark,stash,clear,read,restore,allowed,get retain(){return retain},
  keep(flag){
   warned=false;
   if(!flag){
    retain=false;
    const removed=put('localStorage',PRIVATE,null),forgot=put('localStorage',OPT,null);
    mark();stash();return removed&&forgot
   }
   retain=put('localStorage',OPT,true);
   mark();const saved=stash();
   if(!retain||!saved){
    retain=false;put('localStorage',OPT,null);
    return false
   }
   return true
  }}
};
