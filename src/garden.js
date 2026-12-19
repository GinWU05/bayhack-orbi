// Return view. Separate chunks behind the camera at the title pose, no
// street-width bounding sphere to render an entire block through the office.
window.buildGardenLane=function({T,C,town,group,mesh,box,cyl,tex,surface,link,PI}){
 const {sin,cos}=Math,{block,turn,ring}=C;
 const r=C.seeded(5107);
 const stone=C.plaster('#ffe2b8',false),clay=C.wood('#b76941',false),oak=C.wood('#db9563',false);
 const green=C.glaze('#286052',false),iron=C.glaze('#214841',false),gold=C.bronze('#d8a34e',false);
 const warm=new T.MeshBasicMaterial({color:'#ffe5a7'});
 const windows=['#456d70','#589392','#628994','#4b828c'];
 const ivy=new T.IcosahedronGeometry(1,0),foliage=new T.MeshLambertMaterial({color:'#8ab04a'});
 ivy.setAttribute('normal',ivy.attributes.position.clone());
 const leaf=C.blade(4),sprig=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,color:'#87ba39'});
 const petal=new T.MeshLambertMaterial({color:'#ffc470'});
 function vine(g,x,y,z,s){
  const v=group('Bougainvillea',g,x,y,z);v.scale.setScalar(s);
  for(let i=0;i<6;i++){
   const h=r()*.17;
   mesh(v,ivy,foliage,(i-2.5)*.181,h,0,.209+h,h+.147,.183)
  }
  for(let i=0;i<32;i++){
   const x=r()*1.147-.57,y=r()*.223-.117;
   const a=mesh(v,leaf,sprig,x,y+.13,.127,.109,.213+r()*.147,.132);
   a.rotation.set(.277+r()*.711,.491-r(),PI+r()*1.72-.86,'YXZ');
   if(i%4===1)mesh(v,ivy,petal,x+.042,y,.204,.057,.059,.055)
  }
 }
 // Warm secondary silhouettes. Jalousies, box rails and drip edges read from the porch.
 for(let j=-4;j<=4;j++){
  const x=j*4.65,base=13.053+r()*.442,levels=1+Math.floor(r()*3);
  const h=4.37+(levels-1)*1.893,finish=j%2?'#fff0ca':j%4?'#ffcca0':'#f1d396';
  const mould=j%2?'#448775':j%4?'#b76541':'#297474',roof=j%2?'#217367':'#b54e27';
  const blockGroup=group('Garden_apartments',town,x,0,base,PI);
  const b=(x,y,z,w,h,d,c)=>box(blockGroup,x,y,z,w,h,d,c);
  b(0,h/2,-2,4.622,h,4,finish);
  b(0,h-.028,-2,4.763,.205,4.27,roof);
  b(0,h+.116,-2,4.854,.126,4.52,mould);
  b(0,h+.26,-2,4.799,.174,4.34,roof);
  b(.642,h+.653,-1.032,.424,.754,.553,'#ffc79f');
  b(.641,h+1.011,-1.032,.576,.096,.657,mould);
  for(const s of [-1,1]){
   b(s*2.119,(h+2.194)/2,.047,.17,h-2.194,.134,'#ffe6bf');
   b(s*2.059,(h+2.194)/2,.129,.043,h-2.194,.024,mould)
  }
  for(let level=0;level<levels;level++){
   const y=3.212+level*1.895;
   b(0,y-.85,.044,4.586,.107,.15,mould);
   for(let k=0;k<2;k++){
    const x=k?1.021:-1.021;
    b(x,y,.024,1.359,1.372,.103,mould);
    b(x,y,.081,1.241,1.264,.026,windows[(level+k+j+4)%4]);
    b(x,y-.512,.097,1.225,.223,.021,'#417275');
    b(x,y+.157,.109,1.24,.043,.052,'#ffe3b1');
    b(x,y,.107,.043,1.264,.048,'#ffe3b1');
    b(x,y-.668,.14,1.487,.091,.343,'#ffdfac');
    b(x,y+.669,.115,1.448,.093,.25,'#fff2c7');
    if((j+level+k)%2)continue;
    b(x,y-.668,.287,1.754,.119,.578,mould);
    b(x,y-.201,.538,1.746,.081,.075,mould);
    for(let n=-4;n<=4;n++)b(x+n*.204,y-.421,.538,.039,.439,.036,mould);
    for(const s of [-1,1])b(x+s*.815,y-.201,.306,.066,.071,.48,mould);
    b(x-.374,y-.515,.32,.422,.238,.197,'#b46539');
    for(let n=0;n<6;n++)mesh(blockGroup,ivy,foliage,x-.53+.057*n,y-.367+r()*.141,.28,.099,.102+r()*.118,.127)
   }
  }
  blockGroup.traverse(o=>{o.castShadow=false});
  batchStatic(T,blockGroup)
 }
 for(const side of [-1,1]){
  const g=group('Courtyard_wall',town,side*8,0,11.81,PI);
  block(g,0,.942,-.115,16,1.87,.245,.023,stone);
  block(g,0,.29,.019,16,.58,.166,.012,stone);
  block(g,0,.108,.064,16,.189,.164,.021,clay);
  block(g,0,.58,.061,16,.069,.194,.011,oak);
  block(g,0,1.874,.022,16,.137,.291,.019,oak);
  block(g,0,1.978,.034,16,.108,.364,.018,green);
  for(let j=0;j<8;j++){
   const dx=side*(6.596-j*2.045);
   block(g,dx,.977,.075,.204,1.969,.229,.017,clay,'y');
   block(g,dx,.235,.103,.267,.374,.258,.016,oak);
   block(g,dx,2.013,.066,.329,.103,.328,.011,stone);
   block(g,dx,2.09,.067,.38,.076,.375,.015,green);
   if(j===7)continue;
   const recess=group('Lattice',g,dx-1.027*side,1.222,.031);
   block(recess,0,0,0,1.54,.911,.072,.01,oak);
   block(recess,0,0,.036,1.419,.795,.041,.013,stone);
   if(j%2===0){
    block(recess,0,0,.069,1.147,.506,.062,.008,green);
    for(let k=-4;k<=4;k++){
     box(recess,k*.124,.005,.108,.018,.444,.02,'#f7bc76');
     if(k%3===0)box(recess,k*.124,.005,.118,.166,.166,.031,'#ffd384').rotation.z=PI/4
    }
    for(const s of [-1,1])box(recess,0,s*.161,.112,1.083,.014,.038,'#c57d48')
   }
   if((j+side)%3)vine(g,dx-side*.541,2.037,.114,.929+.272*r())
  }
  batchStatic(T,g)
 }
 // A private garden gate, recessed behind the public walking boundary.
 const gate=group('Garden_door',town,0,0,11.587,PI);
 block(gate,0,1.103,0,2.385,2.218,.092,.017,iron);
 for(let j=-6;j<=6;j++)block(gate,j*.164,1.045,.064,.158,2.029,.062,.008,green,'y');
 for(const side of [-1,1]){
  block(gate,side*1.121,1.054,.092,.172,2.096,.141,.009,clay);
  for(const y of [.224,1.483]){
   block(gate,side*.534,y,.114,1.014,.107,.071,.008,iron);
   for(let k=0;k<4;k++)cyl(gate,side*(.149+k*.251),y,.16,.016,.016,.021,gold,9).rotation.x=PI/2
  }
  cyl(gate,side*.139,1.085,.12,.079,.079,.083,gold,14).rotation.x=PI/2;
  ring(gate,side*.139,1.013,.166,.093,.016,gold,19,'front');
  const s=group('Gate_light',gate,side*1.426,1.692,.036);
  block(s,0,0,0,.147,.385,.086,.009,iron);
  block(s,0,0,.093,.167,.219,.163,.019,warm);
  for(let n of [-1,1])block(s,0,.133*n,.091,.207,.066,.224,.013,green)
 }
 for(let i=0;i<3;i++)block(gate,0,2.162+i*.085,.073,2.535+.135*i,.098,.47+i*.112,.013,i%2?oak:green);
 const brassName=tex(512,136,(p,w,h)=>{
  p.fillStyle='#184640';p.fillRect(0,0,w,h);p.lineWidth=4;p.strokeStyle='#dfb577';p.strokeRect(6,6,w-12,h-12);
  p.fillStyle='#ffe9b9';p.font='bold 90px KaiTi,serif';p.textAlign='center';p.fillText('湾 畔 里',w/2,99)
 });
 block(gate,0,1.825,.113,1.031,.333,.098,.012,gold);
 surface(gate,0,1.825,.164,.994,.285,brassName,false,true);
 batchStatic(T,gate)
};
