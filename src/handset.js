// 家中同一部实体手机：轮岗报到、原剧本的晚间消息及复盘。
window.createOfferPhone=function({T,C,sill,group,box,tex,mesh,cyl,surface,shadow,PI}){
 const phone=group('FuturePhone',sill,-.445,.737,.159,.32);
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
  const dark=clock>='18:50';
  const bg=p.createLinearGradient(0,0,W*.47,H);
  for(const [u,c] of dark?[[0,'#0b1d39'],[.35,'#24375d'],[.6,'#8f7dae'],[1,'#103445']]:[[0,'#13434c'],[.29,'#3a9399'],[.6,'#ffc170'],[1,'#426e69']])bg.addColorStop(u,c);
  p.fillStyle=bg;p.fillRect(0,0,W,H);
  p.beginPath();p.arc(538,584,158,0,PI*2);p.fillStyle=dark?'#ffe3bc':'#ffe8a2';p.fill();
  if(dark){p.beginPath();p.arc(479,525,164,0,PI*2);p.fillStyle='#32406c';p.fill();for(let j=0;j<21;j++){p.fillStyle='#ffe3c0';p.fillRect(73+(97*j)%637,118+(j*57)%436,4,4)}}
  for(let j=0;j<4;j++){
   const y=604+j*115;
   p.beginPath();p.moveTo(0,H);p.lineTo(0,y);
   p.bezierCurveTo(291,y+(j%2?-249:164),532,y+(j%2?177:-145),W,y+(-1)**j*92);
   p.lineTo(W,H);p.closePath();p.fillStyle=(dark?['#515f90','#354e7f','#233761','#182844']:['#6da997','#36847f','#185e5d','#153c42'])[j];p.fill()
  }
 }
 let clock='07:12',mode='lock',last='',signal=0,mail={},read=false;
 function notice(){
  rect(32,831,704,345,64,'#fffdf0f2');
  envelope(125,928,98,paper,green);
  type(mail.channel||'收件箱',202,917,47,sea,700);
  type(mail.at||'07:12',664,915,33,green,500,'right');
  type(mail.sender||'湾畔律所',92,1017,44,deep,700,'left',574);
  type(mail.title||'早上好',92,1101,48,sea,500,'left',580)
 }
 const slip=tex(W,384,()=>{});
 function paint(){
  const tag=[mode,read,clock,mail.id].join(':');
  if(tag===last)return;last=tag;
  p.clearRect(0,0,W,H);p.save();p.beginPath();p.roundRect(0,0,W,H,82);p.clip();
  if(mode==='lock'){
   wallpaper();status(true);
   type(clock,384,293,168,paper,500,'center');
   type(clock<'12:00'?'湾 畔 晴　·　早 上 好':clock<'17:00'?'湾 畔 晴　·　下 午 好':'湾 畔 晴　·　晚 上 好',384,439,39,paper,500,'center');
   if(read)notice();
   type('轻触查看',384,1382,44,paper,600,'center')
  }else{
   p.fillStyle=paper;p.fillRect(0,0,W,H);status();
   envelope(98,169,72,paper,green);
   type(mail.channel||'收件箱',161,169,42,sea,600);
   type(mail.at||clock,697,168,35,green,600,'right',266);
   rect(62,239,644,3,1,'#d0d9c6');
   type(mail.title,67,342,62,deep,700,'left',638);
   type(mail.sender,70,433,41,green,600,'left',628);
   if(mail.voice){
    for(let k=0;k<6;k++){
     const y=527+k*102,len=[532,355,421,289,394,246][k];
     rect(66,y,len,80,22,k===5?'#1d6455':'#d6e9db');
     for(let j=0;j<(len-56)/14;j++){
      const h=9+Math.abs(34*Math.sin(j*2.244+k*7.2)*Math.cos(j*.793));
      rect(92+j*14,y+40-h*.5,7,h,3,k===5?'#fff9e8':'#508c7a')
     }
    }
    paragraph(mail.body,1190,35,4)
   }else{
    const y=paragraph(mail.body||'',564,40,6);
    paragraph(mail.sub||'',Math.max(800,y+44),38,4);
    rect(66,1260,636,111,43,'#d7ebe1');type(mail.footer||'湾畔律所',384,1317,38,sea,600,'center')
   }
   type('O R B I T    /    湾 畔 手 记',384,1431,26,green,600,'center')
  }
  p.restore();display.minFilter=mode==='mail'?T.LinearFilter:T.LinearMipmapLinearFilter;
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
 function message(data,opened=false,arriving=false){
  if(mail.id!==data.id||mail.body!==data.body){
   mail=data;signal=0;last='';
   p.clearRect(0,0,W,H);notice();
   const ctx=slip.image.getContext('2d');ctx.clearRect(0,0,W,384);ctx.drawImage(display.image,0,816,W,384,0,0,W,384);
   slip.needsUpdate=true
  }
  if(!opened&&(read||arriving))signal=0;
  read=opened;paint()
 }
 function locked(){mode='lock';paint()}
 function signalNow(){
  if(read||signal)return;
  if(document.body.dataset.phase!=='shift'||document.hidden||
     document.body.classList.contains('chatting')||document.getElementById('logbook')?.open||document.getElementById('openingRoom')?.open)return;
  signal=performance.now();
  if(mail.id==='offer')window.offerDing?.();else window.bayTone?.(false)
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
   if(!window.studio?.moving&&view==='dawn'){
    const tremor=still?0:Math.max(0,1-t/.64)*Math.sin(95*t);
    phone.position.x=-.445+.0036*tremor;
    phone.rotation.y=.32+.024*tremor
   }
  }
 }
 function stage(id){
  const on=id==='jobs';
  if(on){mode='mail';read=true;paint()}else locked();
  // Lift away from the torso, over the free strip to the left of the diary.
  const a=phone.position.clone(),b=on?new T.Vector3(-.309,1.085,.076):new T.Vector3(-.445,.737,.159);
  const q=phone.quaternion.clone(),to=new T.Quaternion().setFromEuler(on?new T.Euler(1.032,-.097,0,'YXZ'):new T.Euler(0,.32,0,'YXZ'));
  const arc=Math.min(.046,a.distanceTo(b)*.162);
  return s=>{
   phone.position.lerpVectors(a,b,s);phone.position.y+=Math.sin(PI*s)*arc;
   phone.quaternion.slerpQuaternions(q,to,s);
   contact.visible=phone.position.y<.739
  }
 }
 return {stage,update,locked,phone,message,get read(){return read},change(){mode='mail';read=true;paint()},
  setTime(value){if(value!==clock){clock=value;paint()}},get index(){return 0}};
};
