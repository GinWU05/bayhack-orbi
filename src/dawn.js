// 窗边手记 · 独立晨景。构建函数从 studio 接收共用几何和材质工厂。
window.makeDawn=function(J){
const {T,scene,group,box,ink,brass,oak,walnut,cream,slab,shadow,tex,text,mat,mesh,link,cyl,surface,ball,plane,PI,rand,tag}=J;
const home=group('Prologue_Monday',scene),city=group('City',home),sill=group('South_Window',home);
paintBay(J,city);
const rail='#ad7145';
for(const x of [-1.125,.942,1.24]){
 box(sill,x,1.68,-.747,.052,2.04,.069,rail);
 box(sill,x-.021,1.66,-.708,.009,2.04,.009,'#f3c98f');
}
box(sill,0,.755,-.736,3,.071,.154,'#b06e45');
box(sill,0,.792,-.732,3,.015,.167,'#f6c787');
for(const side of [-1,1]){
 const g=group('Drapes',sill,side*.015,0,-.59);
 for(let i=0;i<13;i++){
  const fold=new T.CylinderGeometry(.09,.048,1.52,16,26),v=fold.attributes.position;
  for(let j=0;j<v.count;j++){
   const h=v.getY(j)+.76;
   v.setX(j,v.getX(j)+side*(.085*Math.sin(3*h)-.28*h*h));
  }
  fold.computeVertexNormals();
  mesh(g,fold,['#ffebcb','#fce1b6','#fff4d7'][i%3],side*(.952+.062*i),1.50,.066*Math.sin(i*1.8));
 }
}
slab(sill,0,.694,-.05,2.5,.078,1.31,.052,walnut);box(sill,0,.731,-.05,2.45,.008,1.27,oak);
surface(sill,0,.7355,-.05,2.395,1.18,oak.map);
const phone=group('FuturePhone',sill,-.445,.737,.159,.32);
shadow(phone,.005,.0002,0,.26,.4);
slab(phone,0,.012,0,.154,.022,.281,.021,mat('#38362f',.27,.58));slab(phone,0,.023,0,.151,.007,.278,.018,'#131c21');
const display=tex(600,1140,(p,w,h)=>{
 let a=p.createLinearGradient(0,0,w,h);a.addColorStop(0,'#447e79');a.addColorStop(.45,'#203e46');a.addColorStop(1,'#101e30');p.fillStyle=a;p.fillRect(0,0,w,h);
 text(p,'07:12',34,63,23,'#fff');text(p,'•••    5G',470,63,23,'#fff');
 p.textAlign='center';text(p,'来 自 未 来 的 电 话',300,227,42,'#fff',600,true);text(p,'毕业后的第一个星期一',300,302,25,'#e4e9de');
 for(let j=0;j<5;j++){p.strokeStyle='rgba(211,242,214,'+(.5-j*.08)+')';p.lineWidth=3;p.beginPath();p.arc(300,578,76+j*34,0,PI*2);p.stroke()}
 p.fillStyle='#efe1c3';p.beginPath();p.arc(300,578,33,0,2*PI);p.fill();
 p.fillStyle='#6bc29b';p.beginPath();p.roundRect(80,895,440,117,60);p.fill();text(p,'可选支线',300,972,44,'#112d33',600);
 p.fillStyle='#e5e1cd';p.fillRect(205,1100,190,7)
});
surface(phone,0,.027,0,.139,.26,display,true,true);
phone.updateCall=()=>{const p=display.image.getContext('2d');p.fillStyle='#203444';p.fillRect(0,853,600,287);p.textAlign='center';text(p,'一年后的你',300,966,42,'#f7ebce',600,true);p.fillStyle='#e5e1cd';p.fillRect(205,1100,190,7);display.needsUpdate=true};slab(phone,0,.028,-.118,.036,.001,.008,.004,'#0c1a1d');
for(let z of [-.078,-.035])box(phone,-.078,.011,z,.003,.004,.033,'#221d1a');
const notebook=group('Graduation_notes',sill,.012,.738,.021,-.093);
shadow(notebook,.016,.0002,.005,.84,.683,.83);
slab(notebook,0,.008,0,.532,.016,.4,.029,'#455b44');
for(let j=0;j<4;j++)slab(notebook,.002,.018+j*.004,0,.513,.004,.385,.016,j%2?'#ffeac1':'#e6bb88');
slab(notebook,0,.037,0,.535,.011,.402,.018,'#829564');
surface(notebook,0,.0432,0,.523,.39,tex(1024,768,(p,w,h)=>{
 p.beginPath();p.roundRect(9,9,w-18,h-18,35);p.lineWidth=3;p.setLineDash([13,9]);
 p.strokeStyle='#ffdfa7';p.stroke();
 p.textAlign='center';text(p,'见 习 手 记',w/2,664,44,'#fff3c3',600,true);
 text(p,'O R B I T     /     0 1',w/2,704,19,'#ffe5aa');
}),true,true,true);
for(let i=-3;i<=3;i++)mesh(notebook,new T.TorusGeometry(.03,.004,10,25),brass,-.259,.023,.052*i).rotation.x=PI/2;
box(notebook,.093,.015,.224,.032,.004,.075,'#efa53f');
const pencil=group('Pen',notebook,.168,.052,.072,-.75);
for(const [z,h,r,c] of [[0,.147,.008,ink],[.073,.018,.008,brass],[-.063,.009,.0089,brass],[-.006,.005,.0093,brass],[-.085,.022,.008,ink]])
 cyl(pencil,0,0,z,r,r,h,c,24).rotation.x=PI/2;
cyl(pencil,0,0,.092,.001,.008,.022,brass).rotation.x=PI/2;
box(pencil,0,.009,-.05,.003,.003,.056,brass);
const badge=group('Career_pass',sill,.383,.74,.095,-.23);
shadow(badge,.005,-.002,0,.31,.38);
slab(badge,0,.006,0,.167,.011,.226,.014,'#b66d3c');
slab(badge,0,.013,0,.154,.005,.209,.009,'#ffefcb');
const card=tex(500,685,()=>{}),rear=tex(500,685,()=>{});
surface(badge,0,.016,0,.15,.205,card,true,true);
const reverse=surface(badge,0,-.00015,0,.15,.205,rear,true,true);
reverse.rotation.set(PI/2,0,PI);reverse.name='Career_reverse';
badge.index=-1;
box(badge,0,.01,-.119,.043,.017,.039,brass);
for(let i=-1;i<=1;i+=2)box(badge,i*.016,.009,-.161,.023,.005,.066,'#376862').rotation.y=i*.35;
badge.change=(n=0)=>{
 if(badge.index===n)return;badge.index=n;
 const p=card.image.getContext('2d'),d=LESSON;
 p.fillStyle='#fff2d6';p.fillRect(0,0,500,685);
 p.fillStyle=['#32645d','#627c7b','#7a7695','#587c97','#92634d'][n];p.fillRect(0,0,500,145);
 p.textAlign='center';text(p,'O R B I T    /    0'+(n+1),250,99,36,'#fff8e2',700);
 p.fillStyle='#f6d999';p.beginPath();p.arc(250,309,85,0,2*PI);p.fill();
 p.save();p.translate(250,309);p.rotate(-.56);
 p.beginPath();p.ellipse(0,0,128,39,0,0,2*PI);
 p.lineWidth=10;p.strokeStyle='#36685d';p.stroke();
 p.fillStyle='#c8773e';p.beginPath();p.arc(121,3,17,0,2*PI);p.fill();p.restore();
 text(p,n?careers[n][0]:d.role.split('·').pop().trim().slice(0,8),250,517,50,'#284843',700,true);
 text(p,n?'方 向 预 览':d.place.slice(0,13),250,597,29,'#9c6b42',500);card.needsUpdate=true;
 const b=rear.image.getContext('2d');
 b.fillStyle='#ffefd0';b.fillRect(0,0,500,685);
 b.fillStyle='#265954';b.fillRect(0,0,500,111);
 b.textAlign='center';text(b,'O R B I T     /     0'+(n+1),250,72,33,'#fff1d0',600);
 text(b,n?'方向预览':'今天的练习',250,204,47,'#9a582f',700,true);
 const lines=Array.from(careers[n][4]);
 let y=291;
 while(lines.length){text(b,lines.splice(0,12).join(''),250,y,32,'#234943',500);y+=53}
 b.strokeStyle='#a76a3b';b.lineWidth=3;b.strokeRect(23,132,454,514);
 text(b,'✦　湾 畔 手 记　✦',250,603,25,'#a96b3c',600);
 rear.needsUpdate=true;
};
badge.change();
const coffee=group('Coffee',sill,.548,.738,-.24,-.095);shadow(coffee,0,.001,0,.34,.27);
cyl(coffee,0,.005,0,.124,.114,.008,cream);cyl(coffee,0,.074,0,.068,.05,.127,'#fff4d9');cyl(coffee,0,.138,0,.068,.068,.004,'#c7934e');cyl(coffee,0,.141,0,.064,.064,.003,'#503022');mesh(coffee,new T.TorusGeometry(.043,.007,9,34),cream,.064,.082,0);
const vase=group('Branches',sill,-.704,.861,-.238);shadow(vase,0,.001,0,.44,.4);
for(let i=0;i<3;i++){
 const g=group('Reading',sill,-.607,.757+.041*i,-.222,.192-.133*i);
 slab(g,0,0,0,.285,.043,.253,.012,['#996340','#34544e','#b05239'][i]);
 slab(g,.005,0,.005,.282,.032,.249,.01,'#edd0a3');
 box(g,-.112,0,.127,.011,.042,.003,brass)
}
cyl(vase,0,.081,0,.095,.071,.161,'#ffe7c1');
cyl(vase,0,.16,0,.099,.098,.022,'#efbf8c');
cyl(vase,0,.171,0,.09,.09,.004,'#705338');
for(let k=0;k<22;k++){
 const a=rand()*PI*2,x=Math.cos(a)*(.07+rand()*.17),z=Math.sin(a)*.14,h=.166+rand()*.149;
 link(vase,[0,.15,0],[x,h,z],.0029,'#7c8f36');
 const leaf=ball(vase,x,h,z,.039,.083,.016,['#98ad42','#678d48','#b2bd48','#486937'][k%4]);
 leaf.rotation.z=(x<0?1:-1)*(.54+rand()*.91);leaf.rotation.y=rand()-.5
}
return {home,phone,badge,notebook};
};
