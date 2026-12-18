// Shared by direct movement and assisted walking. 20 cm grid is built once, off the frame loop.
window.makeFootpaths=function(blocks,doors){
 const step=.2,W=157,H=129,count=W*H,grid=new Uint8Array(count),queue=new Int32Array(count),prev=new Int32Array(count);
 const xx=n=>(n%W-78)*step,zz=n=>(Math.floor(n/W)-70)*step;
 const abs=Math.abs,dist=Math.hypot;
 function can(x,z,dynamic=true){
  if(abs(x)>15.43||z>11.39||z< -13.78||z< -7.47&&abs(x)>1.62)return false;
  for(let i=0;i<blocks.length;i++){
   const b=blocks[i];
   if(x>b[0]-.247&&x<b[1]+.247&&z>b[2]-.247&&z<b[3]+.247)return false
  }
  if(dynamic&&abs(z-.235)<.295)for(let i=0;i<doors.length;i++){
   const d=doors[i],dx=abs(x-d.x);
   if(dx<1.26&&dx+.235>d.offset*1.061)return false
  }
  return true
 }
 for(let i=0;i<count;i++)grid[i]=can(xx(i),zz(i),false)?1:0;
 function clear(x,z,a,b){
  // Exact segment vs expanded wall slabs. Sampling alone can miss the corner of a door jamb.
  const dx=a-x,dz=b-z;
  if(!can(x,z,false)||!can(a,b,false))return false;
  // The pier and square are convex; for a segment joining them the only additional
  // boundary to check is the exact point where it crosses the mouth of the pier.
  if((z< -7.47)!==(b< -7.47)&&abs(x+dx*(-7.47-z)/dz)>1.62)return false;
  for(let i=0;i<blocks.length;i++){
   const r=blocks[i],l=r[0]-.247,h=r[1]+.247,f=r[2]-.247,k=r[3]+.247;
   if(Math.max(x,a)<=l||Math.min(x,a)>=h||Math.max(z,b)<=f||Math.min(z,b)>=k)continue;
   const x0=dx===0?-Infinity:(l-x)/dx,x1=dx===0?Infinity:(h-x)/dx;
   const z0=dz===0?-Infinity:(f-z)/dz,z1=dz===0?Infinity:(k-z)/dz;
   if(Math.max(0,Math.min(x0,x1),Math.min(z0,z1))<Math.min(1,Math.max(x0,x1),Math.max(z0,z1)))return false
  }
  return true
 }
 function cell(x,z){
  const ix=Math.round(x/step)+78,iz=Math.round(z/step)+70;
  let best=-1,d=Infinity;
  for(let a=ix-2;a<=ix+2;a++)for(let b=iz-2;b<=iz+2;b++){
   const n=a+b*W;
   if(!grid[n])continue;
   const m=dist(x-xx(n),z-zz(n));
   if(m<d&&clear(x,z,xx(n),zz(n))){d=m;best=n}
  }
  return best
 }
 function plan(x,z,gx,gz){
  if(clear(x,z,gx,gz))return [[gx,gz]];
  const a=cell(x,z),b=cell(gx,gz);
  if(a===-1||b===-1)return [];
  prev.fill(-1);queue[0]=a;prev[a]=a;
  let start=0,end=1;
  const delta=[1,-1,W,-W,W+1,W-1,1-W,-W-1];
  while(start<end&&prev[b]===-1){
   const n=queue[start++];
   for(let i=0;i<8;i++){
    const m=n+delta[i];
    if(prev[m]!==-1||!grid[m])continue;
    if(i>=4&&(!grid[n+(delta[i]>0?W:-W)]||!grid[m-(delta[i]>0?W:-W)]))continue;
    prev[m]=n;queue[end++]=m
   }
  }
  if(prev[b]===-1)return [];
  const back=[];
  for(let n=b;n!==a;n=prev[n])back.push([xx(n),zz(n)]);
  back.push([xx(a),zz(a)]);back.reverse();back.push([gx,gz]);
  const path=[];let j=0;
  while(j<back.length){
   let k=back.length-1;
   while(k>j&&!clear(x,z,back[k][0],back[k][1]))k--;
   if(k===j&&!clear(x,z,back[j][0],back[j][1]))return [];
   path.push(back[k]);x=back[k][0];z=back[k][1];j=k+1
  }
  return path
 }
 function via(x,z,dx,dz){
  const stops=[],from=Math.sign(x)*6.84,to=Math.sign(dx)*6.84;
  const fromRoom=Math.abs(Math.abs(x)-6.84)<3.08&&z<.41&&z> -5.35;
  const intoRoom=Math.abs(Math.abs(dx)-6.84)<3.08&&dz<.41&&dz> -5.35;
  if(fromRoom&&(!intoRoom||from!==to)){
   if(z<-.34&&Math.abs(x-from)>.48)stops.push([from,-.40]);
   stops.push([from,2.14])
  }
  if(intoRoom&&(!fromRoom||from!==to)&&(Math.abs(x-to)>.8||z>2.14||z< -1.6))stops.push([to,2.14]);
  stops.push([dx,dz]);
  const out=[];
  for(const q of stops){
   const run=plan(x,z,q[0],q[1]);if(!run.length)return [];
   for(const step of run){
    if(dist(x-step[0],z-step[1])<.002)continue;
    out.push(step);x=step[0];z=step[1]
   }
  }
  return out.length?out:[[dx,dz]]
 }
 return {can,plan:via,clear}
};
