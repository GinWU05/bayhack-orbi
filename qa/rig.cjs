// Numerical regression for the actual CharacterAnimationController, independent of Chrome.
const assert=require('node:assert/strict');
require('../src/character.js');
const mk=()=>new CharacterAnimationController();
const tick=(a,n=1)=>{for(let i=0;i<n;i++)a.update(1/120)};
function near(a,b,r=.000001){assert(Math.abs(a-b)<r,a+' != '+b)}
function realPose(a){
 const joints=[a.root,a.hip,a.chest,a.head,a.left.upper,a.left.forearm,a.right.upper,a.right.forearm];
 return [...a.mesh.xy,...joints.flatMap(b=>[b.a,b.b,b.c,b.d,b.e,b.f]),...a.feet.flatMap(f=>[f.x,f.y,f.angle]),
  a.gait,a.height,a.velocity,a.layers.body.press.v,a.layers.body.head.v,a.left.raise.v,a.right.raise.v,a.layers.expression.jaw.v,a.layers.secondary.hat.v];
}
const a=mk(),M=a.mesh;
assert.equal(M.xy.length,386);assert.equal(M.indices.length,960);
for(let i=0;i<M.rest.length;i++)near(M.xy[i],M.rest[i],.00003);
for(let i=0;i<M.weights.length;i+=3)near(M.weights[i]+M.weights[i+1]+M.weights[i+2],1);
near(a.left.wx,17);near(a.left.wy,120);near(a.right.wx,220);near(a.right.wy,128);
near(a.left.cx,25,.01);near(a.right.cx,213,.01);near(a.left.cy,144,.01);near(a.right.cy,144,.01);
console.log('PASS logo bind, 193 vertices, 320 triangles, weights and two IK wrists');
const r=mk();
r.command('walk',1,-1);tick(r,86);
assert(r.steps>=2);
tick(r,7);const before=r.steps;assert(r.gait>0);
r.command('walk',0,0);
tick(r);assert.equal(r.locomotion,'last-step');
tick(r,121);
assert.equal(r.steps,before+1);
assert.equal(r.locomotion,'idle');
for(const f of r.feet){assert(f.planted);near(f.x,120+33*f.side);near(f.y,201)}
near(r.layers.travel.balance.x,0,.002);
console.log('PASS interrupted walk completes one last step and transfers balance over planted feet');
r.command('jump',2);
tick(r,10);assert.equal(r.motion,'anticipation');assert(r.layers.body.press.x>.087);assert(!r.height);
while(r.motion!=='air')tick(r);
let queued=false,impact=0,seen=false;
for(let j=0;j<200;j++){
 const old=r.velocity,z=r.height;
 if(r.velocity<0&&!queued){
  r.command('walk',1,1);r.command('jump');r.command('expression','talk',750);r.command('wear','lawyer');queued=true
 }
 tick(r);
 if(z>0&&r.height>0){near(old-r.velocity,1550/120);near(r.height,z+old/120-775/14400)}
 if(z>0&&!r.height){
  impact++;
  assert.equal(r.motion,'landing');assert(r.feet.every(f=>f.planted&&f.y===201))
 }
 if(r.motion==='landing'&&r.layers.body.press.x>.067)seen=true;
}
assert(impact===2&&seen&&r.peak>62&&r.peak<64);
console.log('PASS jump: continuous gravity, queued interrupt, 2 impacts, peak',r.peak.toFixed(2));
let worst=0,minArea=Infinity,maxStretch=0,interrupts=0;
const c=mk(),actions=[['wave'],['expression','talk',481],['look',-1,.75],['jump'],['wear','legal'],['quiet',true],['quiet',false],['walk',1,-1],['wear','jobseeker'],['expression','thinking',552],['wear','lawyer'],['walk',0,0],['jump'],['expression','listen',421],['look',1,-.75],['wear','idle'],['glide',-1,-1],['glide',1,1],['glide',0,0]];
const old=new Float32Array(c.mesh.xy.length);
let seed=50676;
for(let i=0;i<3600;i++){
 if(i%7===0){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const action=actions[(seed>>>20)%actions.length],pre=realPose(c);
  c.command(...action);
  assert.deepEqual(realPose(c),pre);
  interrupts++
 }
 const m=c.mesh,o=m.xy,q=m.indices;
 old.set(o);tick(c);
 for(let n=0;n<o.length;n+=2){
  const d=Math.hypot(o[n]-old[n],o[n+1]-old[n+1]);
  worst=Math.max(worst,d);
 }
 for(let j=0;j<q.length;j+=3){
  const x=2*q[j],y=2*q[j+1],z=2*q[j+2];
  const area=(o[y]-o[x])*(o[z+1]-o[x+1])-(o[z]-o[x])*(o[y+1]-o[x+1]);
  minArea=Math.min(minArea,area)
 }
 for(const f of c.feet)if(f.planted)near(f.y,201);
 maxStretch=Math.max(maxStretch,Math.abs(c.hip.d-1));
}
console.log({interrupts,worstDisplacementAt120Hz:worst,minimumSignedArea:minArea,maxStretch});
assert(worst<12&&minArea>0&&maxStretch<.58);
console.log('PASS interrupt stress, no resets, NaN, inverted triangles or stance slip');
const slow=mk(),fast=mk();
slow.command('jump');fast.command('jump');
for(let i=0;i<17;i++)slow.update(1/30);
tick(fast,68);
near(slow.height,fast.height,.001);near(slow.left.wx,fast.left.wx,.002);
const reduce=mk();reduce.reduced=true;reduce.command('jump');tick(reduce,170);
assert(reduce.peak<4);
slow.command('quiet',true);tick(slow,240);near(slow.layers.body.nap.x,1,.002);
console.log('PASS 30/120 Hz parity, reduced motion, interruption-to-sleep settling');
