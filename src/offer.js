// One handset throughout the morning. The old FuturePhone anchor is still
// exported. A lock screen, mail and the optional call share the same display.
window.createOfferPhone=function({T,C,sill,group,box,tex,mesh,cyl,surface,shadow,PI}){
 const info=internship(LESSON),phone=group('FuturePhone',sill,-.445,.737,.159,.32);
 const {block,board}=C;
 phone.rotation.order='YXZ';
 const rim=C.bronze('#cc9762',false),ink=C.glaze('#10201e',false),caseMat=C.glaze('#24443e',false);
 const contact=shadow(phone,.002,-.0007,0,.201,.366,.7);
 contact.material.map=C.smudge('sharp');
 board(phone,0,.0082,0,.161,.018,.309,.023,.0046,rim);
 board(phone,0,.0126,0,.1598,.0149,.3079,.022,.0032,caseMat);
 board(phone,0,.016,0,.156,.011,.305,.022,.0026,ink);
 for(const z of [-.094,-.054])block(phone,-.081,.011,z,.004,.005,.031,.001,rim);
 block(phone,.081,.011,-.063,.004,.005,.054,.001,rim);
 for(let j=-4;j<=4;j++)cyl(phone,j*.008,.008,.154,.00137,.00137,.002,ink,7).rotation.x=PI/2;
 const W=768,H=1536,display=tex(W,H,()=>{}),p=display.image.getContext('2d');
 const sea='#184c47',deep='#1c4039',paper='#fff9ea',green='#367567',gold='#f8c461';
 function rect(x,y,w,h,r,c){
  p.beginPath();p.roundRect(x,y,w,h,r);p.fillStyle=c;p.fill()
 }
 function type(str,x,y,size,c=deep,weight=500,align='left',limit=660){
  p.fillStyle=c;p.font=weight+' '+size+'px "Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  p.textAlign=align;p.textBaseline='middle';p.fillText(str,x,y,limit)
 }
 function paragraph(str,y,size=42,limit=3,width=624){
  const chars=Array.from(str),n=Math.floor(width/size);
  for(let j=0;chars.length&&j<limit;j++){
   const s=chars.splice(0,n).join('')+(j===limit-1&&chars.length?'…':'');
   type(s,72,y,size,deep,500,'left',width);y+=size*1.56
  }
  return y
 }
 function envelope(x,y,size,fg,bg){
  p.save();p.translate(x,y);p.scale(size*.01,size*.01);
  rect(-50,-50,100,100,26,bg);p.strokeStyle=fg;p.lineWidth=5;
  p.beginPath();p.roundRect(-31,-22,62,44,6);p.stroke();
  p.beginPath();p.moveTo(-30,-17);p.lineTo(0,3);p.lineTo(30,-17);p.stroke();p.restore()
 }
 function status(light=false){
  const c=light?paper:deep;
  type(clock,57,55,32,c,700);
  for(let k=0;k<4;k++)rect(579+k*12,63-6*k,8,7+6*k,3,c);
  rect(644,44,61,27,9,c);rect(708,51,5,13,3,c);
  rect(241,1492,286,10,6,c)
 }
 function wallpaper(){
  const bg=p.createLinearGradient(0,0,W*.47,H);
  for(const [u,c] of [[0,'#13434c'],[.29,'#3a9399'],[.6,'#ffc170'],[1,'#426e69']])bg.addColorStop(u,c);
  p.fillStyle=bg;p.fillRect(0,0,W,H);
  p.beginPath();p.arc(538,584,158,0,PI*2);p.fillStyle='#ffe8a2';p.fill();
  for(let j=0;j<4;j++){
   const y=604+j*115;
   p.beginPath();p.moveTo(0,H);p.lineTo(0,y);
   p.bezierCurveTo(291,y+(j%2?-249:164),532,y+(j%2?177:-145),W,y+(-1)**j*92);
   p.lineTo(W,H);p.closePath();p.fillStyle=['#6da997','#36847f','#185e5d','#153c42'][j];p.fill()
  }
 }
 let clock='07:12',index=0,detail=false,mode='lock',read=false,accepted=false,signal=0,last='';
 function notice(){
  rect(32,844,704,338,64,'#fffbeda6');rect(32,831,704,345,64,'#fffdf0f2');
  envelope(125,928,98,paper,green);
  type(read?'邮件':'新邮件',202,915,51,sea,700);
  type(read?'07:12':'刚刚',664,912,34,green,500,'right');
  type(info.firm,92,1022,47,deep,700,'left',572);
  type((accepted?'已接受 · ':'')+info.subjectLine,92,1102,51,sea,600)
 }
 // Paint the arriving notification only once. Animate its physical layer
 // on the same handset rather than uploading a full screen on every frame.
 notice();
 const slip=tex(W,384,c=>c.drawImage(display.image,0,816,W,384,0,0,W,384));
 function paint(){
  const tag=[mode,index,detail,accepted,read,clock].join(':');
  if(tag===last)return;last=tag;
  p.clearRect(0,0,W,H);
  p.save();p.beginPath();p.roundRect(0,0,W,H,82);p.clip();
  if(mode==='call'){
   wallpaper();status(true);
   type('来自未来的电话',384,293,68,paper,700,'center');
   type('一年后的你',384,406,44,paper,500,'center');
   for(let i=0;i<5;i++){p.strokeStyle='#fff4dc91';p.lineWidth=7;p.beginPath();p.arc(384,819,76+i*45,0,PI*2);p.stroke()}
   type('可选支线',384,1323,42,paper,600,'center')
  }else if(mode==='lock'){
   wallpaper();status(true);
   type(clock,384,293,168,paper,500,'center');
   type(clock<'12:00'?'湾 畔 晴　·　早 上 好':clock<'17:00'?'湾 畔 晴　·　下 午 好':'湾 畔 晴　·　晚 上 好',384,439,39,paper,500,'center');
   if(read)notice();
   type('轻触查看',384,1382,44,paper,600,'center')
  }else{
   p.fillStyle=paper;p.fillRect(0,0,W,H);
   status();envelope(98,169,72,paper,green);
   type(index?'职业方向':'收件箱',161,169,42,sea,600);
   type(index?'仅供预览':accepted?'已接受':'07:12',697,168,37,green,600,'right',266);
   rect(62,239,644,3,1,'#d0d9c6');
   if(index){
    const [role,,desc,where,extra]=careers[index];
    type(role,67,361,74,deep,700);type(where,70,480,41,green,600);
    paragraph(desc,656);paragraph(extra,923,41,5);
    type('方向预览 · 不是新邮件',384,1335,41,sea,600,'center')
   }else{
    type(detail?'实习首日安排':info.subject,67,350,73,deep,700);
    type(info.firm,69,451,43,green,600,'left',628);
    if(detail===true){
     for(let j=0;j<info.agenda.length;j++){
      const [time,task]=info.agenda[j],y=613+205*j;
      rect(71,y-16,16,72,8,j===0?'#d8784b':'#8bb7a2');
      type(time,116,y,44,sea,700);type(task,115,y+74,42,deep,500,'left',573)
     }
    }else{
     const y=paragraph(info.opening,593,43);
     paragraph(info.directions,Math.max(833,y+34),43);
     type('期待与你见面！',71,1116,44,sea,600)
    }
    rect(65,1237,638,123,41,accepted?'#dceee2':'#f6e9c7');
    type(accepted?'已回复 · 接受邀请':detail?'返回录用邮件  ‹':'查看首日安排  ›',384,1300,44,sea,700,'center');
    type('湾 畔 手 记    /    0 1',384,1423,27,green,600,'center')
   }
  }
  p.restore();
  // Avoid trilinear blur on nearly front-facing type; keep filtered mip levels at desk distance.
  display.minFilter=mode==='mail'?T.LinearFilter:T.LinearMipmapLinearFilter;
  display.generateMipmaps=mode!=='mail';display.needsUpdate=true
 }
 paint();
 const face=surface(phone,0,.02171,0,.146,.292,display,true,true);
 const cardZ=.292*((816+192)/H-.5);
 const incoming=surface(phone,0,.02208,cardZ,.146,.073,slip,true,true,true);
 incoming.name='New_mail';incoming.renderOrder=3;incoming.visible=false;
 incoming.material.side=T.FrontSide;
 face.name='Offer_screen';face.material.alphaTest=.48;face.material.side=T.FrontSide;
 board(phone,0,.022,-.135,.038,.0017,.0084,.004,.0007,ink);
 cyl(phone,.013,.0231,-.135,.00253,.00253,.00084,C.glaze('#366177',false),16);
 // A small local glow and sound on arrival; no call.request, no microphone.
 const gleam=tex(192,192,(ctx,w,h)=>{
  const a=ctx.createRadialGradient(96,96,6,96,96,96);
  a.addColorStop(0,'#b2ffe8a6');a.addColorStop(.5,'#8bfeec69');a.addColorStop(1,'#b7ffec00');
  ctx.fillStyle=a;ctx.fillRect(0,0,w,h)
 });
 const glow=surface(sill,-.445,.7364,.159,.427,.543,gleam,true,true,true);
 glow.name='Mail_glint';glow.visible=false;glow.material.blending=T.AdditiveBlending;glow.renderOrder=2;
 phone.traverse(o=>{o.castShadow=false});
 // The mint case, buttons and speaker holes travel together. The notification,
 // transparent contact and cut-out screen still own their original UVs and poses.
 batchStatic(T,phone);
 function change(n=0,expanded=false){
  if(!careers[n])return;
  index=n;detail=!!expanded&&!n;mode='mail';read=true;paint()
 }
 function locked(){mode='lock';detail=false;index=0;paint()}
 function signalNow(){
  if(read||signal)return;
  signal=performance.now();window.bayTone?.(false)
 }
 function update(now,view,still){
  const atDesk=view==='dawn'||view==='study'&&window.studio?.camera.position.z< -1.45;
  if(atDesk&&mode==='lock')signalNow();
  incoming.visible=mode==='lock'&&!read&&(!!signal||view==='photo');
  if(incoming.visible){
   const u=still||!signal?1:T.MathUtils.clamp((now-signal-55)/468,0,1);
   incoming.position.z=cardZ-.071*(1-u)**3+.005*Math.sin(u*PI);
   incoming.material.opacity=1-(1-u)**2
  }
  glow.visible=mode==='lock'&&!read&&!!signal&&(view==='dawn'||view==='study')&&phone.position.y<.742;
  if(glow.visible){
   const t=Math.max(0,(now-signal)*.001);
   glow.material.opacity=still?.38:.264+.159*Math.cos(t*4.7)+.31*Math.max(0,1-t*1.2)
  }
 }
 function stage(id){
  const on=id==='jobs';
  if(id==='answer'){mode='call';paint()}
  else if(!on)locked();
  const a=phone.position.clone(),b=on?new T.Vector3(-.231,.991,.253):new T.Vector3(-.445,.737,.159);
  const q=phone.quaternion.clone(),to=new T.Quaternion().setFromEuler(on?new T.Euler(1,-.11,0,'YXZ'):new T.Euler(0,.32,0,'YXZ'));
  const arc=Math.min(.046,a.distanceTo(b)*.162);
  return s=>{
   phone.position.lerpVectors(a,b,s);phone.position.y+=Math.sin(PI*s)*arc;
   phone.quaternion.slerpQuaternions(q,to,s);
   contact.visible=phone.position.y<.739
  }
 }
 const api={change,stage,update,locked,phone,info,get index(){return index},get expanded(){return detail},
  get accepted(){return accepted},get read(){return read},
  setTime(value){if(value!==clock){clock=value;paint()}},
  accept(){read=accepted=true;paint()},
  restore(route){accepted=route.accepted===true;read=accepted||route.mailRead===true;locked()}};
 return api
};
