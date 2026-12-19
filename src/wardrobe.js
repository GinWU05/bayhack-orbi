// Local portraits are inert WebP, not user-supplied markup. Only the style id is persisted.
window.OrbiLooks=(()=>{
 const $=id=>document.getElementById(id),room=$('wardrobe'),rail=$('lookRail');
 const looks=[
  ['idle','原味小饼','一颗芝麻，一声早安。','art/orbi/pair/idle.webp'],
  ['jobseeker','求职小饼','带上简历，陪你敲开第一扇门。','art/orbi/pair/jobseeker.webp'],
  ['lawyer','律师小饼','戴好礼帽，和你一起去开庭。','art/orbi/pair/lawyer.webp'],
  ['legal','法务小饼','戴上眼镜，陪你细读每一行。','art/orbi/pair/legal.webp'],
  ['compliance','合规小饼','别好小盾牌，帮你留意细节。','art/orbi/pair/compliance.webp'],
  ['listening','倾听小饼','不急着回答，先听你说完。','art/orbi/pair/listening.webp'],
  ['speaking','话痨小饼','想法卡住时，陪你聊两句。','art/orbi/pair/speaking.webp'],
  ['sleeping','瞌睡小饼','忙完这一阵，记得歇一会儿。','art/orbi/pair/sleeping.webp']
 ];
 const art={litigation:'art/orbi/pair/litigation.webp',merger:'art/orbi/pair/merger.webp',
  envelope:'art/orbi/pair/envelope.webp',mic:'art/orbi/pair/mic.webp'};
 const storageKey='orbi.portrait.v1',count=looks.length;
 let selected=-1,index=0,done=null,drag=null,scrolled=0,suppress=false;
 try{selected=looks.findIndex(row=>row[0]===localStorage.getItem(storageKey))}catch{}
 const current=()=>looks[Math.max(0,selected)];
 function apply(){
  const [id,name,,url]=current();
  document.body.dataset.look=id;
  for(const el of document.querySelectorAll('img[data-look-image]')){
   if(el.dataset.look!==id||!el.hasAttribute('src')){el.src=url;el.dataset.look=id}
  }
  $('looksButton').title='当前：'+name+' · 更换形象';
  window.orbi?.controller?.command('wear',id)
 }
 const slides=looks.map(([id,name])=>{
  const b=document.createElement('button');
  b.type='button';b.className='look';b.tabIndex=-1;b.dataset.key=id;
  b.setAttribute('aria-label',name);
  const img=document.createElement('img');
  img.alt='';img.draggable=false;img.decoding='async';b.append(img);
  b.onclick=()=>{if(!suppress&&+b.dataset.offset)select(looks.findIndex(l=>l[0]===id))};
  rail.append(b);return b
 });
 const dots=looks.map(([,name],i)=>{
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',name);
  b.onclick=()=>select(i);$('lookDots').append(b);return b
 });
 function select(i){
  if(room.open&&rail.contains(document.activeElement))$('chooseLook').focus({preventScroll:true});
  index=(i+count)%count;
  const [id,name,caption]=looks[index];room.dataset.preview=id;
  $('lookName').textContent=name;$('lookCaption').textContent=caption;
  $('lookCount').textContent='0'+(index+1)+' / 0'+count;
  slides.forEach((slide,j)=>{
   const u=(j-index+count*1.5)%count-count/2;
   slide.dataset.offset=u;
   slide.setAttribute('aria-hidden',String(Math.abs(u)>1));
   if(Math.abs(u)<=2&&!slide.firstChild.hasAttribute('src'))slide.firstChild.src=looks[j][3];
   dots[j].setAttribute('aria-pressed',String(j===index))
  })
 }
 function open(callback){
  if(room.open)return;
  done=typeof callback==='function'?callback:null;
  select(Math.max(selected,0));$('chooseLook').textContent=done?'选好了，开始吧':'就选这个';
  room.showModal();$('chooseLook').focus({preventScroll:true});
  window.entryGate?.cover(true);
 }
 function finish(confirm){
  if(!room.open)return;
  if(confirm){
   selected=index;
   try{localStorage.setItem(storageKey,current()[0])}catch{}
   apply()
  }
  const callback=done;done=null;drag=null;rail.classList.remove('dragging');rail.style.removeProperty('--dx');
  room.close();window.entryGate?.cover(false);
  if(confirm)callback?.()
 }
 $('looksButton').onclick=()=>open();
 $('prevLook').onclick=()=>select(index-1);$('nextLook').onclick=()=>select(index+1);
 $('chooseLook').onclick=()=>finish(true);$('cancelLook').onclick=()=>finish(false);
 room.addEventListener('cancel',e=>{e.preventDefault();finish(false)});
 room.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();select(index+(e.key==='ArrowRight'?1:-1))}
  if(e.key==='Enter'&&e.target===room){e.preventDefault();finish(true)}
 });
 rail.addEventListener('pointerdown',e=>{
  if(e.button||!e.isPrimary)return;
  drag={x:e.clientX,id:e.pointerId};suppress=false;
  rail.classList.add('dragging');
  (e.target.closest('.look')||rail).setPointerCapture(e.pointerId)
 });
 rail.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const delta=e.clientX-drag.x;
  rail.style.setProperty('--dx',Math.max(-125,Math.min(125,delta*.77))+'px')
 });
 const release=e=>{
  if(drag?.id!==e.pointerId)return;
  const delta=e.clientX-drag.x;
  drag=null;rail.classList.remove('dragging');rail.style.removeProperty('--dx');
  if(e.type==='pointerup'&&Math.abs(delta)>36){
   suppress=true;select(index+(delta<0?1:-1));
   setTimeout(()=>{suppress=false},280)
  }
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])rail.addEventListener(event,release);
 room.addEventListener('wheel',e=>{
  if(Math.abs(e.deltaX)<Math.abs(e.deltaY)&&!e.shiftKey)return;
  e.preventDefault();
  const delta=e.deltaX||e.deltaY;
  if(performance.now()-scrolled>370&&Math.abs(delta)>8){scrolled=performance.now();select(index+Math.sign(delta))}
 },{passive:false});
 for(const img of document.querySelectorAll('img[data-envelope]'))img.src=art.envelope;
 for(const img of document.querySelectorAll('img[data-mic]'))img.src=art.mic;
 apply();
 function reset(){
  selected=-1;
  try{localStorage.removeItem(storageKey)}catch{}
  apply()
 }
 return {open,art,reset,get chosen(){return selected>=0},get id(){return current()[0]},get src(){return current()[3]},
  get active(){return room.open},apply}
})();
