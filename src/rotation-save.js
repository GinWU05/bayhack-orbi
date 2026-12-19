// 本机存档。读取时按选项重放节点，不从存档接受跳转、条件、HTML 或金额。
window.RotationSave=(()=>{
 const R=RotationCore,version=ROTATION_TEXT.sources.map(a=>a.slice(0,8)).join('-')+'-1';
 const key='orbit.rotation.'+version;
 const allowed=['morning','mail','outbound','desk','play','leave','homebound','night','call','reflect','journal'];
 const slots=['chat','client','bank','contract','report','compare'];
 const text=(v,l=600)=>typeof v==='string'?v.slice(0,l):'';
 function clean(a,id){
  const v=R.blank(),n=R.count(id);
  if(!a||!Array.isArray(a.keys))return v;
  v.keys=[...R.letters.slice(0,n)].filter(k=>a.keys.includes(k)).slice(0,R.multi.has(id)?n:1);
  if(R.matrix.has(id)&&Array.isArray(a.rows)){
   v.rows=a.rows.slice(0,4).map(x=>Number.isInteger(x)&&x>=0&&x<(id==='M13'?2:4)?x:null)
  }
  if(id==='M09'&&Array.isArray(a.edits))v.edits=a.edits.slice(0,8).map(x=>typeof x==='string'?text(x,220):null);
  for(const k of ['will','cost'])if(Number.isInteger(a[k])&&a[k]>=1&&a[k]<=5)v[k]=a[k];
  for(const k of ['note','extra'])v[k]=text(a[k]);
  v.hints=Number.isSafeInteger(a.hints)?Math.max(0,Math.min(100,a.hints)):0;
  for(const k of ['seen','clips'])if(Array.isArray(a[k]))v[k]=a[k].map(x=>text(x,k==='clips'?320:60)).filter(Boolean).slice(0,12);
  return v
 }
 function restore(q){
  if(!q||!allowed.includes(q.stage)||!Array.isArray(q.path)||q.path.length>20)return null;
  const s=R.fresh();
  if(!q.track){
   if(!['morning','mail','outbound','desk'].includes(q.stage)||q.path.length||q.id)return null;
   s.stage=q.stage
  }else{
   s.stage='desk';
   if(!R.start(s,q.track))return null;
   for(const rec of q.path){
    if(rec?.id!==s.id||s.id==='END')return null;
    if(s.stage==='leave'&&s.id==='L18')s.stage='play';
    s.draft=clean(rec.answer,s.id);s.first=clean(rec.first,s.id);
    if(!R.complete(s.id,s.first))s.first=structuredClone(s.draft);
    s.mode='echo';if(!R.advance(s))return null
   }
   if(q.id!==s.id)return null;
   if(s.stage==='leave'){
    if(!['leave','homebound','night',...(s.track==='L'?['play']:['call','reflect','journal'])].includes(q.stage))return null
   }else if(s.stage==='reflect'){
    if(!['reflect','journal'].includes(q.stage))return null
   }else if(q.stage!=='play')return null;
   s.stage=q.stage;
   if(s.stage==='play'){
    s.draft=clean(q.draft,s.id);
    if(q.first){
     const proposal=clean(q.first,s.id);
     if(R.complete(s.id,proposal))s.first=proposal
    }
    s.mode=q.mode==='echo'&&R.complete(s.id,s.draft)&&s.first?'echo':
      q.mode==='write'&&ROTATION_TEXT.cases[s.id].prompt?'write':'task'
   }
  }
  for(const k of ['followUp','reply','postscript','reflection','tiring'])s[k]=text(q[k]);
  if(Number.isInteger(q.again)&&q.again>=0&&q.again<5)s.again=q.again;
  s.walk=q.walk===true&&s.stage!=='journal'&&s.stage!=='reflect';
  s.pose=q.pose&&['x','z','yaw','pitch'].every(k=>Number.isFinite(q.pose[k]))?
   {x:q.pose.x,z:q.pose.z,yaw:q.pose.yaw,pitch:q.pose.pitch}:null;
  if(s.stage==='play'&&slots.includes(q.view))s.view=q.view;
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
   const data=JSON.stringify({version,stamp:Date.now(),s:current});
   cache=data;
   const a=put(mem,key,data),b=flag&&put(disk,key,data);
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
  addEventListener('storage',e=>{if(e.key===null||e.key===key+'.keep'&&e.newValue!=='1')flag=false});
  addEventListener('pagehide',()=>{if(task)flush()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&task)flush()});
  return {mark,flush,keep,get retained(){return flag},get current(){return current}}
 }
 return {restore,open,key}
})();
