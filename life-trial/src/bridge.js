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
