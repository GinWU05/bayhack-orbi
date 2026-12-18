// Three depth planes: sunlit clouds, skyline across the river and a closer bank.
window.paintBay=function({T,tex,rand,surface,group},parent){
 const bay=group('Pearl_river',parent);
 const PI=Math.PI;
 function layer(z,paint,transparent=true){
  const plane=z===-9?-1.484:z===-6?-1.236:-.984;
  const f=(.96-plane)/8;
  const top=z===-9?0:z===-6?385:485,bottom=z===-9?1440:z===-6?977:1250;
  const t=tex(3072,bottom-top,(p,w,h)=>{
   p.translate(0,-top);
   function gradient(y,b,...stops){
    const g=p.createLinearGradient(0,y,0,b);
    stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g
   }
   function rect(c,x,y,a,b){p.fillStyle=c;p.fillRect(x,y,a,b)}
   function egg(c,x,y,a,b){
    p.fillStyle=c;p.beginPath();p.ellipse(x,y,a,b,0,0,PI*2);p.fill();
   }
   function stroke(c,width,...pts){
    p.strokeStyle=c;p.lineWidth=width;p.beginPath();p.moveTo(...pts.shift());
    for(const pt of pts)pt.length===2?p.lineTo(...pt):p.quadraticCurveTo(...pt);
    p.stroke()
   }
   function poly(c,...pts){p.beginPath();pts.forEach(([x,y])=>p.lineTo(x,y));p.fillStyle=c;p.fill()}
   paint({p,w,h,gradient,rect,egg,stroke,poly})
  });
  surface(bay,0,1.18-f*.58+f*(720-(top+bottom)/2)/192,plane,16*f,f*(bottom-top)/192,t,false,true,transparent);
 }
 layer(-9,({p,w,h,gradient,rect,egg,stroke,poly})=>{
  rect(gradient(265,838,'#61bde7','#a3e2f9','#fff0d1'),0,0,w,h);
  const glow=p.createRadialGradient(760,585,5,760,585,660);
  glow.addColorStop(0,'#fffae5ca');glow.addColorStop(1,'#fff7df00');rect(glow,0,0,w,h);
  function cloud(x,y,s){
   p.save();p.translate(x,y);p.scale(s,s);
   egg('#fff9e8',0,0,147,10);
   for(let i=-5;i<6;i++){
    const r=13+(1-Math.abs(i/6))*rand()*52;
    egg('#fff9e8',i*23,-r*.7,r*1.25,r)
   }
   for(let i=-5;i<6;i++){
    const r=8+(1-Math.abs(i/6))*rand()*32;
    egg('#e2f0f6',i*20+10,-r*.6,r*1.45,r)
   }
   rect('#fff9e8',-165,2,320,3);rect('#fff9e8',-89,12,277,3);
   p.restore()
  }
  for(const a of [[348,540,1.25],[885,588,.62],[1260,545,.43],[1728,437,.6],[2030,555,.94],[2420,450,1.18],[2700,630,1.27],[1460,673,.41],[990,706,.96],[2170,691,.7]])cloud(...a);
  for(const [x,y,s] of [[1250,615,10],[1285,593,16],[1335,602,9],[1910,508,9],[1926,492,6]]){
   stroke('#587993',2,[x-s,y-s*.45],[x-3,y-s*.48,x,y],[x+2,y-s*.6,x+s,y-s*.7])
  }
  for(let j=0;j<2;j++){
   const pts=[[0,854]];
   for(let x=0;x<w+58;x+=56)pts.push([x,749+Math.sin(x*.012+j*2)*20+rand()*38+j*21]);
   poly(j?'#adc9c3':'#c8dade',...pts,[w,852])
  }
  rect(gradient(845,1020,'#c6e5df','#70bfda','#84c6ce'),0,845,w,h);
  for(let i=0;i<1700;i++){
   const y=845+rand()*238,x=rand()*w,l=rand()**3*98+5;
   rect(rand()>.55?'#fffbe36b':'#319cc435',x,y,l,rand()*3+1);
  }
  for(let i=0;i<230;i++){
   const y=847+rand()*201,x=1070+(rand()-.5)*(y-480)*2;
   rect('#fff4c4b0',x,y,rand()*43,rand()*3)
  }
 },false);
 layer(-6,({p,w,h,gradient,rect,egg,stroke,poly})=>{
  for(let j=0;j<2;j++)for(let x=0;x<w;){
   const bw=18+rand()*54,base=839+j*5;
   const emphasis=Math.max(0,1-Math.abs(x-2220)/510)+Math.max(0,1-Math.abs(x-495)/330);
   const bh=26+rand()*(79+215*emphasis),y=base-bh;
   const col=(j?['#82a7bb','#f6d2a3','#98b8c4','#f9dfba','#8ba6bf']:['#afd0db','#e3d4c0','#bbcdd3'])[Math.floor(rand()*(j?5:3))];
   rect(col,x,y,bw,bh);rect('#fff1cc99',x,y,bw*.21,bh);rect('#42688c36',x+bw*.76,y,bw*.24,bh);
   rect('#fff0d0',x,y,bw,2);
   if(bh>86){rect(col,x+bw*.27,y-7,bw*.5,7);rect('#668caa',x+bw*.5,y-22,1,17)}
   for(let yy=y+7;yy<base-7;yy+=10){
    for(let k=4;k<bw-4;k+=9)rect(rand()<.55?'#f6fcff70':'#5279a34a',x+k,yy,5,6);
   }
   x+=bw+rand()*11
  }
  // A tapered lattice landmark, window highlights and its reflection.
  const cx=2172;
  stroke('#8aa1ae',4,[cx,808],[cx,414]);stroke('#eef9ff',2,[cx-2,731],[cx-2,419]);
  for(let y=502;y<835;y+=2){
   const a=12+Math.pow((y-603)/121,2)*9;
   rect('#8c9fb5',cx-a,y,2*a,2);rect('#ffe8cd',cx-a,y,a*.69,2);
   if(y%10===0)rect('#e5f4f2',cx-a-1,y,2*a+2,2)
  }
  for(let i=-2;i<3;i++)stroke('#fff4dbaa',2,[cx+i*9,503],[cx-i*9,635,cx+i*22,810]);
  for(let y of [490,498,508])rect('#ffedcd',cx-21,y,42,5);
  // Riverbank.
  for(let i=0;i<520;i++){
   const x=rand()*w,r=rand()*16+4;
   egg('#81a59a',x,844,r*1.4,r);egg('#abbf87',x-r*.32,842,r,r*.81)
  }
  rect('#fbdfae',0,848,w,4);
  for(let y=856;y<906;y+=6)for(let i=0;i<26;i++)rect('#fcf2dc77',rand()*w,y,rand()*113,2)
  // Suspension bridge.
  for(const x of [685,1100]){
   poly('#7595a8',[x-12,889],[x-7,684],[x+7,684],[x+13,889]);
   rect('#fff0cb',x-8,685,5,200);rect('#668fa9',x-25,881,50,8);
   for(let i=-13;i<=13;i++){
    const dx=i*15,y=709+99*(1-(1-Math.abs(dx)/207)**2);
    stroke('#f5f4de',1.8,[x+dx,y],[x+dx,839])
   }
  }
  stroke('#657f94',4,[384,822],[579,800,685,694],[892,917,1100,694],[1182,802,1440,832]);
  rect('#7c949c',232,832,1146,13);rect('#fff7dc',232,830,1146,4);
  for(let x=730;x<1350;x+=140)rect('#7691a1',x,844,10,27);
  for(const [x,y] of [[1295,915],[1965,949],[818,943]]){
   stroke('#fff9e4',3,[x-57,y],[x+72,y]);rect('#536e7f',x,y-6,34,6);rect('#fff8da',x+6,y-11,18,6);
  }
 });
 layer(-3.2,({w,egg,rect})=>{
  for(let j=0;j<3;j++)for(let i=0;i<200;i++){
   const x=rand()*w,y=1086-Math.pow(Math.abs(x-1460)*.001,2)*171+rand()*32+j*25,r=rand()*40+20;
   egg(['#8db187','#6b9772','#47796a'][j],x,y,r*1.25,r);
   egg(['#d1d88c','#b5c974','#8eb05d'][j],x-11,y-16,r*.9,r*.71)
  }
 })
};
