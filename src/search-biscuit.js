// A single time cursor drives the cut edge, recoil and returning crumbs.
// Canvas coordinates refer to the original little biscuit in a 200 × 200 box.
'use strict';
window.animateJobBiscuit = function (container, signal) {
 const image=container.querySelector('img');
 if(!image||document.body.classList.contains('still'))return;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)return;
 const size=288,dpr=Math.min(2,Math.max(1.5,window.devicePixelRatio||1));
 canvas.width=canvas.height=Math.round(size*dpr);
 const tau=Math.PI*2,clamp=n=>Math.min(1,Math.max(n,0));
 const ease=t=>.5-.5*Math.cos(Math.PI*clamp(t));
 const cuts=[
  [164,46,38],[179,106,44],[106,20,46],[17,90,42],
  [146,169,51],[54,44,43],[59,158,48],[117,98,62]
 ].map(([x,y,r],i)=>{
  const angle=Math.atan2(y-100,x-100);
  return {x,y,r,u:Math.cos(angle),v:Math.sin(angle),start:285+460*i}
 });
 const biteTime=630,end=cuts.at(-1).start+biteTime,cycle=end+1830;
 function circle(path,x,y,r){
  path.moveTo(x+r,y);path.arc(x,y,r,0,tau)
 }
 function draw(ms){
  const time=ms%cycle,phase=tau*time/cycle;
  // Rewind along exactly the same edges. Preserve velocity at both ends of the loop.
  const cursor=time<end?time:end*(1-ease((time-end)/1620));
  const path=new Path2D(),flecks=[];
  let nx=0,ny=0,press=0;
  for(const [i,b] of cuts.entries()){
   if(cursor<=b.start)break;
   const t=clamp((cursor-b.start)/biteTime),p=ease(t);
   const impulse=Math.sin(t*Math.PI)**4;
   nx-=b.u*3.5*impulse;ny-=b.v*3*impulse;press+=impulse;
   const slide=(1-p)*b.r*1.16;
   const x=b.x+b.u*slide,y=b.y+b.v*slide;
   // Three overlapping scallops advancing from the outside, not a hole at the center.
   circle(path,x,y,b.r*.84);
   for(const a of [-.71,0,.71]){
    const along=b.r*(a===0?.72:.54);
    circle(path,x-b.u*along-b.v*a*b.r*.72,y-b.v*along+b.u*a*b.r*.72,b.r*.345)
   }
   for(let j=0;j<5;j++){
    const f=(cursor-b.start-162-j*41)/812;
    if(f<=0||f>=1)continue;
    const angle=i*4.1+j*2.37;
    const lateral=(j-2)*7+Math.sin(angle)*22*f;
    const out=b.r*(.5-j*.18)+(70+Math.cos(angle)*21)*(1-(1-f)**2);
    flecks.push([b.x+out*b.u-lateral*b.v,b.y+out*b.v+lateral*b.u+78*f*f-30*f,
      (2.6+j%3)*Math.sin(Math.PI*f)**.58,angle+f*5])
   }
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size,size);
  ctx.translate(size/2+nx+Math.sin(phase*2)*2,size/2+ny+Math.cos(phase)*5);
  ctx.rotate(-.072*Math.sin(phase*2)+nx*.009);
  const lift=1+.016*Math.sin(phase*2);
  ctx.scale(lift+.024*press,lift-.028*press);
  ctx.translate(-100,-100);
  ctx.drawImage(image,0,0,200,200);
  if(cursor>cuts[0].start){
   ctx.globalCompositeOperation='source-atop';
   ctx.strokeStyle='rgba(160,77,25,.68)';ctx.lineWidth=4.5;ctx.stroke(path);
   ctx.strokeStyle='#ffe2ad';ctx.lineWidth=2.8;ctx.stroke(path);
   ctx.globalCompositeOperation='destination-out';ctx.fill(path);
   ctx.globalCompositeOperation='source-over'
  }
  // Small pieces are sampled from the real pastry, including its toasted rim.
  for(const [x,y,r,angle] of flecks){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   ctx.beginPath();ctx.ellipse(0,0,r,r*.69,0,0,tau);ctx.clip();
   ctx.drawImage(image,archX(angle),282,32,36,-r,-r,2*r,2*r);ctx.restore()
  }
 }
 function archX(angle){return 167+Math.sin(angle)*36}
 let frame=0,last=0,elapsed=0;
 function tick(now){
  if(signal.aborted||!container.isConnected)return;
  if(document.body.classList.contains('still')){canvas.remove();image.hidden=false;return}
  if(last)elapsed+=Math.min(now-last,54);
  last=now;draw(elapsed);frame=requestAnimationFrame(tick)
 }
 function start(){
  if(signal.aborted||!container.isConnected||!image.naturalWidth)return;
  draw(0);container.append(canvas);image.hidden=true;
  frame=requestAnimationFrame(tick)
 }
 signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});
 if(image.complete)start();
 else image.addEventListener('load',start,{once:true,signal})
};
