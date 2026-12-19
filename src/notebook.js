// Ephemeral work product; one source-anchored quote per physical slot.
(function(host){
 const slots=['chat','contract','bank'];
 function createBook(d){
  const refs={},asked=new Set(),requests=new Set(),history=[],drafts=[],pairs=[],changes=[];
  let note='',exported='';
  const item=k=>d.evidence[slots.indexOf(k)];
  function locate(k,start,from,end,to){
   const a=item(k);
   if(!a||![start,end,from,to].every(Number.isInteger)||start<0||end>=a.lines.length||start>end)return null;
   const lines=a.lines;
   if(from<0||from>lines[start].length||to<0||to>lines[end].length||(start===end&&to<=from))return null;
   if(start<end&&from===lines[start].length){start++;from=0}
   if(start<end&&to===0){end--;to=lines[end].length}
   const parts=lines.slice(start,end+1).map((text,j)=>text.slice(j?0:from,start+j===end?to:undefined));
   const text=parts.join('\n');
   if(!text.trim())return null;
   const first=lines[start],author=k==='chat'&&first.includes('　')?first.split('　')[0].slice(0,36):'';
   // Offsets are UTF-16 and end-exclusive, matching DOM Range APIs. Display is 1-based.
   return {pack:d.id,version:d.version||'未提供',id:a.id||k,revision:a.version||'未提供',
    slot:k,no:a.no,title:a.title,kind:a.kind,date:a.dateLong,source:a.source,
    page:a.page||'',sender:author||a.sender||'',start,from,end,to,text,
    context:lines.slice(start,end+1)}
  }
  function valid(r){
   if(!r)return false;
   const q=locate(r.slot,r.start,r.from,r.end,r.to);
   return !!q&&JSON.stringify(r)===JSON.stringify(q)
  }
  function place(r){
   const a='段 '+(r.start+1)+' · 字 '+(r.from+1),b=(r.end!==r.start?'段 '+(r.end+1)+' · 字 ':'')+r.to;
   return a+' – '+b
  }
  function source(r){
   return [r.no+' '+r.title,r.kind,r.sender,r.date,r.source,
    r.page?'原件 '+r.page:(r.slot==='chat'?'消息位置见节选段号':(/第\s*\d+\s*页/.test(r.source)?'':'原件页码未提供')),
    place(r),'包 '+r.pack+' / '+r.version,'材料 '+r.id+' / '+r.revision].filter(Boolean).join('　·　')
  }
  function update(k,value,undo=false){
   const before=refs[k];
   if(!slots.includes(k)||(value&&(!valid(value)||k!==value.slot))||JSON.stringify(value)===JSON.stringify(before))return false;
   if(!undo)history.push({k,before});
   if(value)refs[k]=value;else delete refs[k];
   changes.push({k,before,value,undo});return true
  }
  function undo(){
   const prev=history.at(-1);
   if(!prev||(prev.before&&!valid(prev.before)))return false;
   history.pop();return update(prev.k,prev.before,true)?prev.k:false
  }
  function whole(k,i){return locate(k,i,0,i,item(k)?.lines[i]?.length)}
  function pair(a,b){
   if(!slots.includes(a)||!slots.includes(b)||a===b)return;
   if(!pairs.some(r=>r.includes(a)&&r.includes(b)))pairs.push([a,b])
  }
  const questions=()=>Array.from(asked,i=>d.ask[i].join(' — '));
  // Checkboxes have a stable order on paper. Toggling one off and on
  // shouldn't turn an unchanged selection into a second handoff.
  const missing=()=>d.requests.filter((_,i)=>requests.has(i));
  const snapshot=()=>({refs:Object.fromEntries(slots.filter(k=>refs[k]).map(k=>[k,refs[k]])),
   questions:questions(),missing:missing(),note});
  const same=next=>JSON.stringify(drafts.at(-1))===JSON.stringify(next);
  function problem(){
   if(!Object.keys(refs).length)return 'refs';
   if(Object.values(refs).some(r=>!valid(r)))return 'stale';
   if(!requests.size)return 'requests';
   if(!note.trim())return 'note';
   return ''
  }
  function deliver(){
   if(problem())return false;
   const next=snapshot();
   if(same(next))return false;
   drafts.push(next);return true
  }
  function diff(){
   const [prev,now]=drafts.slice(-2);
   if(!now)return [];
   const rows=[];
   for(const k of slots){
    const desc=r=>r?place(r)+'\n'+r.text:'未摘录';
    if(JSON.stringify(prev.refs[k])!==JSON.stringify(now.refs[k]))
     rows.push([item(k).title,desc(prev.refs[k]),desc(now.refs[k])])
   }
   for(const [k,label] of [['questions','追问记录'],['missing','待补材料'],['note','交接意见']]){
    if(JSON.stringify(prev[k])===JSON.stringify(now[k]))continue;
    rows.push([label,...[prev,now].map(r=>Array.isArray(r[k])?r[k].join('\n')||'无':r[k])])
   }
   return rows
  }
  function report(submitted=false){
   const next=submitted&&drafts.length?drafts.at(-1):snapshot();
   const stage=same(next)?'第 '+drafts.length+' 稿':'未交草稿';
   return [d.title+' / 初访工作底稿 · '+stage,'教学模拟 · 未对外发送',d.id+'　'+d.role+' → '+d.mentor,
    d.meeting+'　'+d.client,'当事人陈述　'+d.request,'','初访追问',...(next.questions.length?next.questions:['未追问']),
    '','摘录与位置',...slots.map(k=>{
     const r=next.refs[k];return r?(valid(r)?source(r)+'\n「'+r.text+'」':item(k).title+' · 来源有变化，需重选'):item(k).title+' · 未摘录'
    }),'','仍待提供',...next.missing,'','给带教的意见',next.note].join('\n')
  }
  return {item,refs,asked,requests,pairs,changes,drafts,history,locate,whole,valid,place,source,update,undo,pair,problem,deliver,diff,report,
   get changed(){return !same(snapshot())},
   get note(){return note},set note(v){note=v},
   saved(){exported=report()},
   get dirty(){return !!(asked.size||requests.size||note||history.length||drafts.length)&&exported!==report()}
  }
 }
 host.createBook=createBook;
})(window);
