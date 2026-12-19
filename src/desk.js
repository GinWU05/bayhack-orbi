// First-person prop choreography. Objects keep one world-space home, including on interruption.
window.dressDesk=function(J){
 const {targets,T,D,inkBands,props,tex,text,cover,interior,transcript}=J;
 const ids=['chat','contract','bank'],lerp=T.MathUtils.lerp;
 const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 let api,papers;
 const trim=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
 const pageWidth=(str,n)=>String(str).match(new RegExp('.{1,'+n+'}','gu'))||[];
 function sheets(paper,n){
  const rows=paper.lines.flatMap(s=>s.split('\n')).flatMap(t=>pageWidth(t,n===0?12:21));
  if(!rows.length)rows.push('还没有写下记录。');
  const limit=n===0?13:12,list=[];
  while(rows.length)list.push(rows.splice(0,limit));
  return list
 }
 function updateMap(face,fn){
  const map=face.material.map,c=map.image,p=c.getContext('2d');
  p.save();fn(p,c.width,c.height);p.restore();map.needsUpdate=true
 }
 function paint(k){
  const a=targets[k],n=ids.indexOf(k),paper=papers[k],rows=a.pages[a.page];
  updateMap(a.print,(p,w,h)=>{
   p.fillStyle=n===0?'#ecf1e8':'#fffbee';p.fillRect(0,0,w,h);
   const color=['#1f564f','#1e5f58','#3f627b'][n];
   const write=(s,x,y,sz,c='#233d39',weight=500)=>text(p,s,x,y,sz,c,weight);
   p.fillStyle=color;p.fillRect(0,0,w,n===0?155:25);
   if(n===0){
    write(trim(paper.source,6),26,51,22,'#f9eabd');
    write(trim(paper.title,10),31,119,42,'#fffdf1',600);
    if(rows.length)p.fillStyle='#fffcf1',p.beginPath(),p.roundRect(29,192,454,72+rows.length*53,21),p.fill();
    rows.forEach((v,j)=>write(v,55,259+j*53,32));
    p.fillStyle=color;p.fillRect(172,979,168,7);
    return
   }
   write('ORBIT     /     0'+(n+1),62,109,32,color,700);write('湾 畔 律 所',666,109,28,color,600);
   p.fillRect(60,153,780,2);write(trim(paper.title,11),61,257,65,color,700);
   write(trim(paper.source,26),62,339,28,'#836944');
   p.fillStyle='#d7d2b9';p.fillRect(62,384,774,3);
   rows.forEach((line,j)=>{
    const y=462+j*54;
    const marked=paper.marked?.some(s=>s.includes(line));
    if(marked||/^第[58]\./.test(line)||/^[0-9]{2}:[0-9]{2}/.test(line)){
     p.fillStyle=marked?'#ffe073':'#e3efdf';p.fillRect(57,y-36,771,48)
    }
    write(line,65,y,34)
   });
   p.fillStyle='#bfb5a4';p.fillRect(62,1110,777,2);
   write('模 拟 节 选    /    '+(a.page+1)+' · '+a.pages.length,61,1171,26,'#75674b');
   write('工 作 副 本',667,1171,25,'#75674b')
  })
 }
 // A camera change or a single note edit must not re-upload all three
 // canvases (over 6 MB) to the GPU. Each print has independent invalidation.
 function repaint(face,content,draw){
  const signature=JSON.stringify(content);
  if(face.userData.ink===signature)return;
  face.userData.ink=signature;updateMap(face,draw)
 }
 function sync(data,meta={}){
  papers=data;
  for(const [i,k] of ids.entries()){
   const a=targets[k],signature=JSON.stringify([meta.code,data[k]]);
   inkBands[k].visible=meta.seen?.includes(k)||false;
   if(a.signature!==signature){
    a.signature=signature;a.page=0;a.pages=sheets(data[k],i);paint(k)
   }
  }
  repaint(J.titlePlate,[meta.group,meta.code],(p,w,h)=>{
   p.fillStyle='#ffe0af';p.fillRect(0,0,w,h);
   text(p,(meta.group||'湾畔律所')+'    /    '+(meta.code||'轮岗'),43,77,38);
   text(p,meta.group==='非诉讼'?'项目工作底稿':meta.group==='诉讼'?'案件工作底稿':'我的工作底稿',40,191,76,'#283e37',700,true);
   p.fillRect(40,242,w-80,4)
  });
  repaint(interior,[data.report,meta.size],(p,w,h)=>{
   p.fillStyle='#fff7e2';p.fillRect(0,0,w,h);
   text(p,trim(data.report.source,12),68,142,59,'#24493f',700,true);
   text(p,'我的工作底稿     /     已完成 '+(meta.size||0)+' 项',69,228,31,'#a35838');
   for(let i=0;i<12;i++){
    p.fillStyle='#dac9a9';p.fillRect(68,310+i*68,752,2)
   }
   const rows=data.report.lines.flatMap(x=>x.split('\n')).flatMap(v=>pageWidth(v,21));
   if(!rows.length)rows.push('等你写下第一条记录。');
   rows.slice(0,11).forEach((line,i)=>text(p,line,73,363+i*68,34,'#38534d'));
   text(p,'ORBIT     /     仅供个人复盘',68,1176,24,'#997657')
  });
  repaint(transcript,[data.client,meta.code],(p,w,h)=>{
   p.fillStyle='#fff2d0';p.fillRect(0,0,w,h);
   text(p,trim(data.client.source,16),47,89,41,'#27564b',600,true);
   for(let i=0;i<4;i++){p.fillStyle='#d8c899';p.fillRect(48,129+i*76,706,2)}
   const row=pageWidth(data.client.lines[0]||'',18);
   row.slice(0,3).forEach((v,i)=>text(p,v,50,186+i*76,37));
   text(p,'湾 畔 律 所     /     '+(meta.code||'轮岗'),434,428,27,'#906136')
  });
  api?.wake()
 }
 for(const [k,a] of Object.entries(targets)){
  const g=a.g;
  a.home=g.position.clone();a.rot=g.rotation.y;
  a.shade=g.getObjectByName('Contact');
  if(a.shade){props.attach(a.shade);a.shadowHome=a.shade.position.clone();a.opacity=a.shade.material.opacity}
  if(ids.includes(k))a.print=g.getObjectByName('Printing')
 }
 sync(rotationPapers(RotationCore.fresh()));
 function page(k){const a=targets[k];return {index:a.page,count:a.pages.length}}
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
    if(i!==-1)dest.set(i?.186:-.168,a.home.y,.089);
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
 J.bind=instance=>{api=instance;Object.assign(api,{sync,page,flip})};
 J.destroy=()=>api.cancel('page');
 return stage
};
