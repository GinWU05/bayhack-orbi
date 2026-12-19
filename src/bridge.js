// v1 / same-window messages only. No recording, credential, inference or network.
(function(){
  let session='',phase='idle',timeout=0;
  const emit=(type,payload={},sid=session)=>window.dispatchEvent(new CustomEvent('trial:game',{detail:{version:1,session:sid,type,payload}}));
  const paint=(type,payload={})=>window.dispatchEvent(new CustomEvent('trial:view',{detail:{type,payload}}));
  const end=()=>{
    const old=session;clearTimeout(timeout);phase='idle';session='';
    // A synchronously responding adapter must see an already closed conversation.
    if(old)emit('call.stop',{},old);
    return old;
  };
  const small=(s,n)=>typeof s==='string'?s.slice(0,n):'';
  const direction=k=>k==='material'?'material':'person';
  window.addEventListener('trial:voice',event=>{
    const d=event.detail;
    if(!d||!session||d.session!==session||d.version!==1||!['dial','live'].includes(phase))return;
    const p=d.payload||{};
    if(d.type==='call.ready'&&phase==='dial'){clearTimeout(timeout);phase='live';paint('live');return}
    if(d.type==='call.error'){end();paint('fallback');return}
    if(phase!=='live')return;
    if(d.type==='call.caption'&&typeof p.text==='string')paint('caption',{text:small(p.text,170)});
    if(d.type==='context.ready'){
      phase='review';
      paint('review',{startAt:direction(p.startAt),summary:small(p.summary,90),packId:small(p.packId,40),
        recommendations:Array.isArray(p.recommendations)?p.recommendations.slice(0,3).map(v=>small(v,28)):[]});
    }
  });
  window.futurePort={
    start(opening='future_monday'){
      if(phase!=='idle')return;
      session=crypto.randomUUID?.()||String(Date.now())+'-'+Math.random();phase='dial';
      const id=session;
      timeout=setTimeout(()=>{if(phase==='dial'&&id===session){end();paint('fallback')}},1800);
      emit('call.request',{opening:opening==='orbi'?'orbi':'future_monday',packId:LESSON.id,available:['person','material']});
    },
    freeze(){if(session){clearTimeout(timeout);phase='review'}},
    cancel:end,
    // Stop any audio now, but only report an entry when the player actually sits down.
    // The walking controller discards the callback on a cancelled or replaced route.
    deferEntry(startAt){
      const pack=LESSON,s=end();let pending=true;
      return ()=>{
        if(!pending||pack!==LESSON)return false;
        pending=false;
        emit('scene.enter',{packId:pack.id,startAt:direction(startAt)},s);return true
      }
    },
    enter(startAt){const s=end();emit('scene.enter',{packId:LESSON.id,startAt:direction(startAt)},s)},
    mute(muted){if(session)emit('call.mute',{muted:!!muted})},
    notify(kind,data){if(['scene.focus','scene.handoff','scene.question','scene.exit','scene.reflect'].includes(kind))emit(kind,data)}
  };
})();

// Optional, versioned, read-only snapshots supplied by the host. No fetch,
// player identifier, transcript or outbound event is needed for local matching.
window.CareerBridge=(()=>{
 let data={policies:[],vacancies:[]};
 const value=(v,n=56)=>typeof v==='string'?v.trim().slice(0,n):'';
 function rows(list,policy){
  if(!Array.isArray(list))return [];
  const result=[];
  for(const r of list.slice(0,500)){
   if(!r||typeof r!=='object'||!Array.isArray(r.skills))continue;
   const row={route:value(r.route,18),title:value(r.title),source:value(r.source),verifiedAt:value(r.verifiedAt,10),
    skills:[...new Set(r.skills.map(x=>value(x,10)).filter(k=>window.CareerMap?.skills.some(s=>(s.id??s[0])===k)))],
    learn:value(r.learn,96),url:''};
   if(!row.title||!row.source||!row.skills.length||!Object.hasOwn(window.Pathways?.jobs||{},row.route)||
    !/^\d{4}-\d{2}-\d{2}$/.test(row.verifiedAt)||!Number.isFinite(Date.parse(row.verifiedAt))||
    new Date(row.verifiedAt).toISOString().slice(0,10)!==row.verifiedAt||policy&&!row.learn)continue;
   try{
    const link=new URL(value(r.url,512));
    if(link.protocol==='https:'&&!link.username&&!link.password)row.url=link.href
   }catch{}
   if(!row.url)continue;
   result.push(row)
  }
  return result
 }
 function replace(v){
  if(v?.version!==1)return false;
  data={policies:rows(v.policies,true),vacancies:rows(v.vacancies,false)};
  return true
 }
 window.addEventListener('trial:careers',event=>replace(event.detail));
 return {replace,read:()=>structuredClone(data)}
})();
