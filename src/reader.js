// Select in the original paragraphs. DOM endpoints are converted to offsets before any redraw.
window.makeReader=function({drawer,escape:esc,btn,row,show,toast,model,choose,compare,refresh}){
 const slots=['chat','contract','bank'];
 let keys=[],pending=null,active={},positions={},zoom=0,plain=false,drag=null;
 const $=s=>drawer.querySelector(s);
 const list=k=>$('[data-list="'+k+'"]');
 function savePosition(){
  for(const k of keys){const el=list(k);if(el)positions[k]=el.scrollTop}
 }
 function leave(){
  savePosition();keys=[];pending=drag=null;
  document.body.classList.remove('plain');
  getSelection()?.removeAllRanges()
 }
 function reset(){leave();active={};positions={}}
 function ink(line,i,r){
  if(!r||r.start>i||r.end<i)return esc(line);
  const start=i===r.start?r.from:0,end=i===r.end?r.to:line.length;
  return esc(line.slice(0,start))+'<mark>'+esc(line.slice(start,end))+'</mark>'+esc(line.slice(end))
 }
 function body(k){
  const b=model(),a=b.item(k),ref=b.refs[k],r=b.valid(ref)?ref:null,dual=keys.length===2;
  if(active[k]==null)active[k]=r?.start??0;
  const lines=a.lines.map((line,i)=>'<p data-line="'+i+'" tabindex="0" data-index="'+String(i+1).padStart(2,'0')+'">'+ink(line,i,r)+'</p>').join('');
  const extra=ref&&!r?'来源有变化，需重选':r?'已摘录 · '+b.place(r):'未摘录';
  return '<section data-doc="'+k+'">'+(dual?'<div class="mini">'+btn('view-'+k,a.no+'　'+a.title+'　↗')+'<span>'+esc(a.dateLong)+'</span></div>':'')+
   '<div class="byline">'+esc(a.source)+'</div>'+
   '<div class="original" data-list="'+k+'" aria-label="'+esc(a.title)+' 原文">'+lines+'</div>'+
   '<div class="selection"><span class="range">'+esc(extra)+'</span>'+
   (ref?btn('remove-'+k,'移除','link'):'')+'</div>'+
   '<div class="take">'+btn('take-'+k,ref?'替换摘录':'摘入底稿','prime')+
   (k==='contract'||studio.page(k).count>1?btn('page-'+k,'翻页 '+(studio.page(k).index+1)+'/'+studio.page(k).count,'secondary'):'')+
   (dual?'':btn('compare','双件对照'))+'</div></section>'
 }
 function render(items,attachments='',reveal=false){
  savePosition();const old=drawer.scrollTop;
  keys=items.slice();drag=null;
  if(!items.includes(pending?.slot))pending=null;
  const [k]=keys,b=model(),a=b.item(k),dual=keys.length===2;
  const receipt=reveal==='receipt'?b.drafts.at(-1):null;
  const target=receipt?receipt.refs[k]:b.refs[k];
  if(reveal&&b.valid(target)){
   active[k]=target.start;studio.reveal(k,target)
  }
  const tools='<div class="readerTools">'+btn('zoom',zoom?'标准字号':'放大字')+
   (dual?'':btn('plain',plain?'实物阅读':'简洁阅读'))+btn('undo','撤销')+
   (dual?btn('single','退出对照'):'')+btn('view-report','底稿 '+Object.keys(b.refs).length+'/3')+'</div>';
  const hint='<div class="guide">划选原话，或点一段选整段。可拖进收件区。</div>';
  const zone='<div class="drop" data-drop="1">＋　拖到这里，摘入底稿</div>';
  if(dual){
   drawer.innerHTML='<div class="compareHead"><strong>双件对照</strong>'+tools+zone+'</div><div class="spread">'+keys.map(body).join('')+'</div>';
   drawer.hidden=false;drawer.scrollTop=0
  }else{
   const idx=slots.indexOf(k);
   show(a.title,'结构化摘录　/　'+a.no+'　·　'+a.dateLong,
    (receipt?'<div class="sourceVisit">'+btn('review','‹ 回看第 '+b.drafts.length+' 稿','link')+
      (target?'<span>交件出处 · '+esc(b.place(target))+'</span>':'')+'</div>':'')+
    tools+hint+body(k)+zone+
    '<div id="partners" hidden><span class="sub">与哪一份并排？</span>'+row(...slots.filter(x=>x!==k).map(x=>btn('pair-'+x,b.item(x).title)))+'</div>'+
    row(btn('back','放回桌面'),btn(idx===2?'view-report':'view-'+slots[idx+1],idx===2?'打开底稿':'下一份材料'))+attachments);
  }
  document.body.classList.toggle('plain',!dual&&plain);
  drawer.style.setProperty('--reading-size',zoom?'20px':'16px');
  for(const key of keys){
   const el=list(key);
   el.scrollTop=positions[key]||0;
   el.onscroll=()=>positions[key]=el.scrollTop;
   if(reveal&&key===k){
    const m=el.querySelector('mark');
    let first=m;
    if(receipt&&b.valid(target)){
     // The frame is the submitted passage. Normal ink remains the editable
     // draft, even when its quote now comes from another page.
     for(let i=target.start;i<=target.end;i++)el.children[i].classList.add('reference');
     first=el.children[target.start]
    }
    if(first)el.scrollTop=first.getBoundingClientRect().top-el.getBoundingClientRect().top+el.scrollTop-32;
    if(m&&target===b.refs[k])m.classList.add('trace')
   }
  }
  if(!reveal&&!dual)drawer.scrollTop=old;
  paintRange()
 }
 function paintRange(){
  for(const k of keys){
   const el=list(k);if(!el)continue;
   const next=$('[data-a="page-'+k+'"]');
   if(next){const info=studio.page(k);next.textContent='翻页 '+(info.index+1)+'/'+info.count}
   const curr=pending?.slot===k?pending:null;
   el.querySelectorAll('[data-line]').forEach(p=>p.classList.toggle('current',+p.dataset.line===active[k]));
   const msg=el.parentElement.querySelector('.range'),b=model(),r=b.refs[k];
   msg.textContent=curr?'选中 · '+b.place(curr):r?(b.valid(r)?'已摘录 · '+b.place(r):'来源有变化，需重选'):'未摘录 · 点段落或划选文字'
  }
 }
 function endpoint(node,offset,last){
  const el=node.nodeType===1?node:node.parentElement;
  let line=el.closest('[data-line]');
  if(!line&&el.matches('[data-list]')){
   line=el.children[last?offset-1:offset];if(!line)return;
   node=line;offset=last?line.childNodes.length:0
  }
  if(!line||!drawer.contains(line))return;
  const r=new Range();r.setStart(line,0);r.setEnd(node,offset);
  return {k:line.parentElement.dataset.list,i:+line.dataset.line,n:r.toString().length}
 }
 function selected(){
  const s=getSelection();if(!s.rangeCount||s.isCollapsed)return null;
  const r=s.getRangeAt(0);
  const a=endpoint(r.startContainer,r.startOffset,false),z=endpoint(r.endContainer,r.endOffset,true);
  if(!a||!z||a.k!==z.k||!keys.includes(a.k))return null;
  return model().locate(a.k,a.i,a.n,z.i,z.n)
 }
 function select(r){
  pending=r;
  if(r){active[r.slot]=r.start;studio.reveal(r.slot,r)}
  paintRange()
 }
 document.addEventListener('selectionchange',()=>{
  if(!keys.length||drag)return;
  const r=selected();if(r){pending=r;active[r.slot]=r.start;paintRange()}
 });
 drawer.addEventListener('pointerup',e=>{
  if(!keys.length||e.button!==0)return;
  const s=selected(),p=e.target.closest('[data-line]');
  if(s)select(s);
  else if(p&&getSelection().isCollapsed)select(model().whole(p.parentElement.dataset.list,+p.dataset.line));
  else if(!getSelection().isCollapsed&&p)select(null)
 });
 drawer.addEventListener('keydown',e=>{
  const p=e.target.closest('[data-line]');
  if(p&&(e.key==='Enter'||e.key===' ')){
   e.preventDefault();getSelection().removeAllRanges();select(model().whole(p.parentElement.dataset.list,+p.dataset.line))
  }
 });
 function commit(k,r){
  const b=model();
  if(!r||!b.valid(r)){toast('未选中有效原文，请在同一份材料内划选。');return}
  if(!b.update(k,r)){toast('这段原文已经在底稿里了。');return}
  pending=null;studio.reveal(k,r);studio.sync(b,k);refresh(k);chime(690);
  toast(r.no+' · 已摘入底稿，可从底稿回到原句')
 }
 function undo(){
  const b=model(),k=b.undo();
  pending=null;
  if(!k)return toast('没有可撤销的摘录。');
  if(b.refs[k])studio.reveal(k,b.refs[k]);
  studio.sync(b,k);refresh(k);toast('已撤销 · '+b.item(k).title)
 }
 drawer.addEventListener('dragstart',e=>{
  drag=selected();
  if(!drag){e.preventDefault();return}
  e.dataTransfer.clearData();e.dataTransfer.setData('application/x-trial','selection');
  e.dataTransfer.effectAllowed='copy';drawer.classList.add('dragging')
 });
 function endDrag(){drag=null;drawer.classList.remove('dragging')}
 drawer.addEventListener('dragend',endDrag);
 drawer.addEventListener('dragover',e=>{
  if(drag&&e.target.closest('[data-drop]')){e.preventDefault();e.dataTransfer.dropEffect='copy'}
 });
 drawer.addEventListener('drop',e=>{
  e.preventDefault();const r=drag;endDrag();
  if(r&&keys.includes(r.slot)&&e.target.closest('[data-drop]'))commit(r.slot,r)
 });
 function action(a){
  if(a==='undo'){undo();return}
  const [type,k]=a.split('-');
  if(type==='remove'){
   const b=model();if(!b.update(k,null))return;
   pending=null;studio.sync(b,k);refresh(k);toast('已移除 · 可以撤销');return
  }
  if(!keys.length)return;
  if(a==='compare'){
   const el=$('#partners');el.hidden=!el.hidden;
   if(!el.hidden)el.scrollIntoView({block:'nearest'})
  }else if(type==='pair')compare(keys[0],k);
  else if(a==='single')choose(keys[0]);
  else if(a==='plain'||a==='zoom'){
   if(a==='plain')plain=!plain;else zoom=1-zoom;
   drawer.style.setProperty('--reading-size',zoom?'20px':'16px');
   document.body.classList.toggle('plain',keys.length===1&&plain);
   $('[data-line].current')?.scrollIntoView({block:'nearest'})
  }else if(type==='page'&&keys.includes(k)){
   if(studio.moving)return toast('等材料放稳再翻页。');
   studio.flip(k);
   const {index,count}=studio.page(k),first=studio.targets[k].pages[index][0];
   if(count>1){
    getSelection().removeAllRanges();pending=null;
    active[k]=first.i;list(k).children[first.i].scrollIntoView({block:'nearest'});paintRange()
   }
   chime(396);toast(count===1?'节选仅一面 · 原件位置以来源为准':'节选 '+(index+1)+' / '+count+' · 不是原件页码')
  }else if(type==='take'&&keys.includes(k)){
   const r=selected()||pending;
   if(r&&r.slot!==k)return toast('选区在另一份材料里。请先选本件的原话。');
   commit(k,r||model().whole(k,active[k]))
  }
 }
 return {render,leave,reset,action,undo,partners(){return keys.slice()}}
};
