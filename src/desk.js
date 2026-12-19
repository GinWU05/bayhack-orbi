// First-person prop choreography. Objects keep one world-space home, including on interruption.
window.dressDesk=function(J){
 const {targets,T,D,inkBands,props,tex,text,cover,interior,transcript}=J;
 const ids=['chat','contract','bank'],lerp=T.MathUtils.lerp;
 const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 let api,book;
 function cut(s,n){s=String(s);return s.length>n?s.slice(0,n-1)+'…':s}
 function layout(e,phone,bank){
  const pages=[[]],limit=phone?13:bank?6:10;
  let y=0;
  e.lines.forEach((line,i)=>{
   // Separate the opening section of a bound file from the additional clauses.
   if(i===Math.min(2,e.lines.length-1)&&i>0&&!phone&&!bank){pages.push([]);y=0}
   let from=0;
   for(const value of line.match(phone?/.{1,12}/gu:/.{1,22}[。？！、，；]?/gu)){
    if(y>=limit){pages.push([]);y=0}
    pages.at(-1).push({i,y,from,value});from+=value.length;y++
   }
   y+=phone?1.6:.53
  });
  return pages
 }
 function paint(k){
  const n=ids.indexOf(k),a=targets[k],e=D.evidence[n],t=a.print.material.map;
  const c=t.image,p=c.getContext('2d'),phone=n===0,bank=n===2;
  const rows=a.pages[a.page],r=book?.refs[k],offset=phone?211:bank?755:536;
  const ink='#32483e';
  const write=(s,x,y,sz,color=ink,weight=500)=>text(p,s,x,y,sz,color,weight);
  p.fillStyle=phone?'#f3f0e5':'#fffbed';p.fillRect(0,0,c.width,c.height);
  if(phone){
   p.fillStyle='#30574f';p.fillRect(0,0,512,146);
   write(cut(e.date||e.no,11),26,47,22,'#fff8e1');
   write(cut(e.sender||e.title,13),36,113,33,'#fff8e1',600);
   p.fillStyle='#314942';p.fillRect(168,981,176,7)
  }else{
   p.fillStyle=bank?'#507d90':'#2c655d';p.fillRect(0,0,900,22);
   write('ORBIT    /    '+e.no,59,125,32,ink,700);write(cut(e.dateLong,22),499,125,22);
   p.fillRect(60,158,780,2);write(e.title,61,267,69,ink,700);
   write(cut(e.kind,25),64,337,28);
   p.fillStyle='#e0dac7';p.fillRect(62,388,774,3);
   write(cut(e.source,31),64,447,24,'#6f6c5b');
   if(bank){write(cut(e.hero||e.title,11),62,582,61,'#245958',700);write(cut(e.caption||'',22),65,652,29)}
   p.fillStyle='#bfb5a4';p.fillRect(62,1110,777,2);
   write('实训节选     /     '+(a.page+1)+' · '+a.pages.length,61,1175,24,'#7d7059');
   write('仅按节选分页',683,1175,23,'#7d7059')
  }
  for(const row of rows){
   const {value,from,i}=row,x=phone?(i%2?43:89):63,y=offset+row.y*(phone?56:54);
   if(phone){
    const top=rows.find(v=>v.i===i)===row;
    if(top){
     p.fillStyle=i%2?'#fff':'#cce0bf';p.beginPath();
     p.roundRect(x-17,y-41,415,rows.filter(v=>v.i===i).length*56+11,18);p.fill()
    }
   }
   const size=phone?31:33;
   if(r&&r.start<=i&&i<=r.end){
    const l=i===r.start?Math.max(0,r.from-from):0;
    const h=i===r.end?Math.min(value.length,r.to-from):value.length;
    if(h>l){
     write('',0,0,size);
     const xx=p.measureText(value.slice(0,l)).width,ww=p.measureText(value.slice(l,h)).width;
     p.fillStyle='#ffdc79';p.fillRect(x+xx,y-size+1,ww,size+8)
    }
   }
   write(value,x,y,size)
  }
  t.needsUpdate=true
 }
 function summary(){
  const t=interior.material.map,p=t.image.getContext('2d');
  const write=(s,y,n=32,color='#284842',x=65)=>text(p,s,x,y,n,color,500);
  p.fillStyle='#fff9e7';p.fillRect(0,0,900,1230);
  write('初访工作底稿',120,66);write(D.id+'  /  '+D.client,192,30);
  write('已追问 '+(book?.asked.size||0)+' 项',192,30,'#95683c',598);
  p.fillRect(64,229,768,3);
  ids.forEach((k,i)=>{
   const a=D.evidence[i],r=book?.refs[k],y=308+i*144;
   write(a.no+'    '+a.title,y,35,'#955337');
   write(r?cut(r.text,22):'—  未摘录',y+53,31);
   p.fillStyle='#ded4b8';p.fillRect(62,y+89,770,2)
  });
  write('待补材料　'+(book?.requests.size||0)+' 项',779,35);
  write('给 '+D.mentor+' 的留言',866,34,'#955337');
  const note=book?.note.trim()||'—  待填写';
  (note.match(/.{1,22}/gu)||[]).slice(0,4).forEach((line,i)=>write(line,934+i*49,31));
  write('教 学 模 拟     /     未 对 外 发 送',1176,23,'#997657');
  t.needsUpdate=true;
  const m=transcript.material.map,ctx=m.image.getContext('2d');
  ctx.fillStyle='#fff0cd';ctx.fillRect(0,0,800,467);
  text(ctx,'初访记录   /   '+D.client,45,107,50,'#284841',600,true);
  for(let y=141;y<461;y+=74){ctx.fillStyle='#dbcaa5';ctx.fillRect(45,y,704,2)}
  text(ctx,D.headline,45,199,41);
  const list=Array.from(book?.asked||[]);
  text(ctx,list.length?cut(D.ask[list.at(-1)][0],18):D.note,45,272,37);
  if(list.length)text(ctx,cut(D.ask[list.at(-1)][1],20),45,346,34);
  text(ctx,'追问 '+list.length+' 项      /      '+D.meeting.slice(-5),382,423,29);
  m.needsUpdate=true
 }
 function sync(model,k=''){
  book=model;summary();
  for(const id of ids){
   inkBands[id].visible=!!book.refs[id];
   if(!k||k===id)paint(id)
  }
  api?.wake()
 }
 for(const [k,a] of Object.entries(targets)){
  const g=a.g;
  a.home=g.position.clone();a.rot=g.rotation.y;
  a.shade=g.getObjectByName('Contact');
  if(a.shade){props.attach(a.shade);a.shadowHome=a.shade.position.clone();a.opacity=a.shade.material.opacity}
  if(!ids.includes(k))continue;
  a.print=g.getObjectByName('Printing');a.page=0;
  a.pages=layout(D.evidence[ids.indexOf(k)],k==='chat',k==='bank');
  paint(k)
 }
 summary();
 function page(k){const a=targets[k];return {index:a.page,count:a.pages.length}}
 function reveal(k,r){
  const a=targets[k];
  const index=a.pages.findIndex(rows=>rows.some(v=>v.i===r.start&&v.from<=r.from&&v.from+v.value.length>r.from));
  if(index>=0&&index!==a.page){a.page=index;paint(k);api.wake()}
 }
 function flip(k,delta=1){
  const a=targets[k];if(!a?.pages||api.moving)return;
  const old=a.print,dir=delta>=0?1:-1;
  const next=(a.page+dir+a.pages.length)%a.pages.length;
  if(k==='chat'){
   a.page=next;paint(k);api.wake();return
  }
  // A flexible leaf bound to the inner margin. Only the old leaf and current print are live.
  const w=old.scale.x,d=old.scale.y;
  const map=tex(900,1230,p=>p.drawImage(old.material.map.image,0,0));
  const geometry=new T.PlaneGeometry(w,d-.025,6,30);
  const m=new T.MeshBasicMaterial({map,side:T.FrontSide,transparent:true,depthWrite:false});
  const leaf=new T.Mesh(geometry,m);
  const back=new T.MeshBasicMaterial({color:'#ffeec8',side:T.BackSide,transparent:true,depthWrite:false});
  const reverse=new T.Mesh(geometry,back);reverse.renderOrder=4;leaf.add(reverse);
  leaf.name='Turning_page';leaf.renderOrder=4;a.g.add(leaf);
  const v=geometry.attributes.position,base=v.array.slice();
  a.page=next;paint(k);
  api.animate('page',535,(s,t)=>{
   for(let j=0;j<v.count;j++){
    const u=(d-.025)/2-base[3*j+1];
    const angle=s*2.85+Math.sin(t*Math.PI)*(.66*u/d+.38*base[3*j]);
    v.setXYZ(j,base[3*j],.0153+u*Math.sin(angle),.025-d/2+u*Math.cos(angle))
   }
   v.needsUpdate=true;back.opacity=m.opacity=1-ease((t-.63)/.37)
  },()=>{leaf.removeFromParent();geometry.dispose();map.dispose();m.dispose();back.dispose()})
 }
 const modeHeight={client:.159,chat:.092,contract:.14,bank:.108,report:.132};
 // Half depths of the real leaning objects. One generic .203 m bound pushed
 // the notebook above its destination, then let it fall on the final frame.
 const support={client:.102,chat:.122,contract:.214,bank:.175,report:.197};
 const headroom={client:.191,chat:.131,contract:.205,bank:.151,report:.166};
 const tilt={client:.761,chat:.491,contract:.421,bank:.433,report:.391};
 function stage(id,prev,opt){
  api.cancel('page');
  const pair=id==='compare'?opt.keys||[]:[];
  const moves=[],spread=pair.length===2;
  const pen=props.getObjectByName('Fountain_pen'),penX=pen.position.x;
  const penGoal=spread?.016:.105;
  moves.push(t=>{pen.position.x=lerp(penX,penGoal,ease(t))});
  for(const [k,a] of Object.entries(targets)){
   const g=a.g,p=g.position.clone(),dest=a.home.clone();
   const i=pair.indexOf(k),held=k===id;
   if(k==='contract')p.y-=a.clearance||0;
   const pitch=g.rotation.x,yaw=g.rotation.y;
   if(held)dest.y+=modeHeight[k];
   if(k==='client'&&held)dest.z=-.263;
   if(spread){
    if(i!==-1)dest.set(i?.264:-.254,a.home.y,.089);
    // The rounded back projects 3 mm below the pivot. Park entirely
    // beyond the stitched edge with a 1 mm gap over the wooden desk.
    else if(k==='report')dest.set(.976,.764,.123);
    else if(k==='chat')dest.x=-.515;
    else if(k!=='client')dest.x=.594
   }
   const head=held?tilt[k]:0,turn=held||i!==-1?0:a.rot;
   if(p.distanceToSquared(dest)<1e-12&&Math.abs(yaw-turn)<1e-6&&Math.abs(pitch-head)<1e-6)continue;
   const transfer=Math.abs(dest.x-p.x)>.001;
   const scale=g.scale.x,endScale=k==='client'&&held?1.27:1;
   const lane=({contract:.165,chat:.076,bank:.055,report:.025})[k]||.035;
   // A new gesture may use the unused part of its arc, not add a whole arc
   // on top of the last one. This bounds the pose under arbitrarily fast input.
   const arc=Math.min(transfer?lane:.024,Math.max(0,a.home.y+headroom[k]-Math.max(p.y,dest.y)));
   moves.push(t=>{
    // During a spread, preserve physical left-to-right order. The bound file
    // passes above the receipt when that file alone has to clear the middle.
    const q=held?ease((t-.18)/.82):transfer&&k==='contract'?ease((t-.14)/.7):ease(t/.82);
    const r=held?ease((t-.31)/.69):ease(t/.55);
    const height=held?ease((t-.07)/.81):ease((t-.25)/.75);
    g.position.lerpVectors(p,dest,q);
    g.rotation.set(lerp(pitch,head,r),lerp(yaw,turn,r),0);
    g.scale.setScalar(lerp(scale,endScale,r));
    const y=lerp(p.y,dest.y,height)+arc*Math.sin(Math.PI*t);
    const rest=k==='report'?a.home.y-.006*ease((g.position.x-.967)/.009):Math.min(a.home.y,dest.y);
    g.position.y=Math.max(y,rest+Math.sin(g.rotation.x)*support[k]*g.scale.x);
    if(t===1)g.position.copy(dest);
    if(a.shade){
     a.shade.position.copy(a.shadowHome);
     a.shade.position.x+=g.position.x-a.home.x;a.shade.position.z+=g.position.z-a.home.z;
     a.shade.position.y+=Math.min(0,g.position.y-a.home.y);
     a.shade.material.opacity=a.opacity*(1-clamp((g.position.y-a.home.y)*10))
    }
   })
  }
  const file=targets.contract,c=file.g,b=targets.bank.g;
  // Resolve the swept X intervals against the actual animated tilt, not a mode
  // name. The bound file must pass above the receipt even after a reversal.
  function separate(){
   const cb=Math.abs(Math.sin(c.rotation.y)),bb=Math.abs(Math.sin(b.rotation.y));
   const gap=Math.abs(c.position.x-b.position.x)-(.147+.121+.199*cb+.16*bb);
   const w=ease((.039-gap)/.037);
   const roof=b.position.y+.026+.179*Math.sin(b.rotation.x)+.219*Math.sin(c.rotation.x);
   file.clearance=Math.max(0,roof-c.position.y)*w;
   c.position.y+=file.clearance;
   if(file.clearance>0&&file.shade)file.shade.material.opacity=file.opacity*(1-clamp((c.position.y-file.home.y)*10))
  }
  const from=cover.rotation.z,open=id==='report';
  return (s,t)=>{
   c.position.y-=file.clearance||0;
   for(const move of moves)move(t);
   separate();
   cover.rotation.z=lerp(from,open?3.115:0,open?ease((t-.41)/.59):ease(t/.44));
  }
 }
 J.bind=instance=>{api=instance;Object.assign(api,{sync,page,reveal,flip})};
 J.destroy=()=>api.cancel('page');
 return stage
};
