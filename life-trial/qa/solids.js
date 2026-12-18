// Exact separating-axis check on the main rigid volumes. Not a triangle test on decorative clips.
()=>{
 const T=THREE,v=()=>new T.Vector3(),delta=v(),tmp=v();
 const models=[],names=['work','client','chat','contract','bank','report','chat:contract','chat:bank','contract:bank'];
 function solid(key,node,x,y,z,w,h,d){
  models.push({key,node,c:v(),local:v().set(x,y,z),a:[v(),v(),v()],s:v(),r:[w/2,h/2,d/2]})
 }
 const target=k=>studio.targets[k].g;
 solid('chat',target('chat'),0,.0095,0,.126,.019,.238);
 solid('contract',target('contract'),0,.0073,0,.294,.0146,.396);
 solid('bank',target('bank'),0,.0073,0,.241,.0146,.318);
 solid('report',target('report'),0,.009,0,.26,.018,.36);
 solid('cover',target('report').getObjectByName('Cover_hinge'),.131,.002,0,.263,.006,.36);
 solid('client',target('client'),0,.017,0,.305,.034,.181);
 solid('pen',studio.room.getObjectByName('Fountain_pen'),0,0,.006,.012,.012,.168);
 function pose(b){
  b.node.updateWorldMatrix(true,false);
  const m=b.node.matrixWorld;
  b.c.copy(b.local).applyMatrix4(m);
  b.s.setFromMatrixScale(m);
  for(let j=0;j<3;j++)b.a[j].setFromMatrixColumn(m,j).normalize()
 }
 const abs=Math.abs;
 function support(b,n){return abs(b.a[0].dot(n))*b.r[0]*b.s.x+abs(b.a[1].dot(n))*b.r[1]*b.s.y+abs(b.a[2].dot(n))*b.r[2]*b.s.z}
 function gap(a,b,n){
  return abs(delta.dot(n))-support(a,n)-support(b,n)
 }
 function depth(a,b){
  delta.subVectors(a.c,b.c);
  if(delta.lengthSq()>.341)return 0;
  let h=Infinity;
  for(let i=0;i<3;i++){
   h=Math.min(h,-gap(a,b,a.a[i]),-gap(a,b,b.a[i]));if(h<.0001)return 0
  }
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   tmp.crossVectors(a.a[i],b.a[j]);if(tmp.lengthSq()<1e-10)continue;
   h=Math.min(h,-gap(a,b,tmp.normalize()));if(h<.0001)return 0
  }
  return h
 }
 const result={frames:0,maxPivotY:0,discontinuity:0,pairTests:0,penetration:0,worstMM:0,counts:{},examples:[]};
 function test(from,to,t){
  result.frames++;models.forEach(pose);
  for(const b of models)if(b.key!=='cover')result.maxPivotY=Math.max(result.maxPivotY,b.node.position.y)
  for(let i=0;i<models.length;i++)for(let j=i+1;j<models.length;j++){
   if(i===3&&j===4)continue;
   result.pairTests++;
   const a=models[i],b=models[j],h=depth(a,b);if(!h)continue;
   result.penetration++;
   const k=a.key+' × '+b.key,v=+(h*1000).toFixed(4);
   if((!result.counts[k]||v>result.worstMM||result.examples.length<4)&&result.examples.length<18)
     result.examples.push([from,to,+t.toFixed(3),k,v]);
   result.counts[k]=(result.counts[k]||0)+1;
   result.worstMM=Math.max(v,result.worstMM)
  }
 }
 let previous='work';
 function stage(name){
  const mode=name.includes(':')?'compare':name;
  const frame=sampleLayout(mode,previous,{keys:name.split(':')});
  previous=mode;return t=>frame(t*t*(3-2*t),t)
 }
 for(const from of names)for(const to of names){
   stage(from)(1);
   const anim=stage(to);
   for(let i=0;i<=60;i++){anim(i/60);test(from,to,i/60)}
 }
 let seed=35,from='work';
 for(let j=0;j<280;j++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const to=names[(seed>>>16)%names.length],anim=stage(to),n=(seed%53)+1;
   for(let i=1;i<=n;i++){anim(i/60);test(from+'*',to,i/60)}
   from=to
 }
 // Hammer during the lift portion only: a fresh upward impulse on every interruption
 // used to make papers climb indefinitely, even though they never touched the desk.
 const hot=['chat:bank','bank','chat:contract','client','contract:bank','contract','report'];
 stage('work')(1);
 for(let i=0;i<104;i++){
   const to=hot[i%hot.length],step=stage(to);
   const old=models.map(b=>b.node.position.clone());
   step(0);
   for(let k=0;k<models.length;k++)result.discontinuity=Math.max(result.discontinuity,old[k].distanceTo(models[k].node.position));
   for(let j=1;j<5;j++){step(j/60);test('burst',to,j/60)}
 }
 return result
}
