// Enumerate all 3^7*5 litigation and 3^8 acquisition paths. Run: node qa/rotation.cjs
'use strict';
const assert=require('node:assert/strict');
global.window=global;
for(const name of ['content/rotation-scripts','content/rotation','content/rotation-rules','src/rotation-core','src/rotation-save','content/rotation-props'])require('../'+name);
const R=RotationCore,C=ROTATION_TEXT.cases,S=RotationSave;
const ids=Object.keys(C);
assert.equal(ids.length,16);
assert.equal(ids.flatMap(id=>C[id].options).length,50);
const attempts=new Set();
const expectedPowers=['洞察力','沟通力','洞察力','领导力','领导力','表达力','判断力','沟通力'];
const counters={L:0,M:0,E1:0,E2:0,E3:0};
function checkPapers(s){
 const papers=rotationPapers(s);
 assert.deepEqual(Object.keys(papers),['client','chat','contract','bank','report']);
 for(const [key,paper] of Object.entries(papers)){
  assert(paper.title&&paper.source);
  assert((key==='report'||paper.lines.length>0)&&paper.lines.every(x=>typeof x==='string'));
  assert(!/加急费|制衣厂|undefined|\[object Object\]/.test(JSON.stringify(paper)))
 }
 return papers
}
function root(track){
 const s=R.fresh();assert(!R.start(s,track));s.stage='desk';
 assert(!R.start(s,'Q'));assert(!R.start(s,'__proto__'));
 assert(R.start(s,track));assert.equal(s.mode,'brief');assert.equal(S.restore(s).mode,'brief');
 assert(!R.submit(s));assert(!R.advance(s));
 if(track==='M'){assert.equal(R.scene(s).time,'09:00');assert.equal(R.scene(s).set,'car')}
 else assert.equal(R.scene(s).lines.length,3);
 s.mode='task';return s
}
function turn(s,key){
 const {id}=s;
 const sample=!attempts.has(id+key);
 if(sample){
  checkPapers(s);
  assert(!R.submit(s));
  assert(!R.complete(id,{keys:['A','B']}));assert(!R.complete(id,{keys:['Z']}));
  const sc=R.scene(s);assert(ROTATION.cast[sc.speaker]&&sc.ask&&sc.line);
  if(sc.peer)assert(ROTATION.cast[sc.peer]);
  if(s.track==='M'){
   assert.equal(C[id].options.length,3);assert.equal(sc.ask,C[id].ask);
   assert(C[id].power.endsWith(expectedPowers[+id[2]-1]))
  }
  assert.equal(S.restore(s).mode,'task');
  attempts.add(id+key)
 }
 s.draft.keys=[key];s.draft.elapsed=+id[2]%2?8000:8001;
 assert(R.submit(s));assert(!R.submit(s));
 if(sample){
  assert.equal(S.restore(s).mode,'echo');
  assert.equal(R.submitted(s).length,s.path.length+1);assert(R.feedback(s).text.length>4);
  assert.equal(R.answer(s),C[id].options.find(q=>q.key===key).label)
 }
 assert(R.advance(s));assert(!R.advance(s));
 if(sample){
  const obs=R.observed(s).at(-1);assert.equal(obs.hesitation,+id[2]%2===0);
  assert.equal(R.choice(s,id),key);assert.equal(R.skipped(s).length,0)
 }
}
function dfs(s,keys){
 if(s.stage==='leave'){
  assert.equal(s.id,'END');assert.equal(s.path.length,8);
  counters[s.track]++;
  if(s.track==='L'){
   const expected=keys[6]==='A'?'E1':keys[4]!=='B'?'E2':keys[6]==='C'?'E1':'E3';
   const end=R.outcome(s);assert.equal(end.code,expected);counters[expected]++;
   const final=end.lines.join('');
   assert(!/若 |\[证据|若第/.test(final));
   assert.equal(final.includes('确认条'),keys[6]==='A');
   assert.equal(final.includes('留在了案卷'),expected==='E1'&&keys[4]!=='B');
   if(expected==='E2')assert(final.includes('上诉')&&final.includes('一分钱没拿到'));
   if(expected==='E3')assert(final.includes('驳回')&&final.includes('没认定还了 5 万'))
  }
  return
 }
 if(s.id==='L05')assert.equal(R.carry(s)[0].includes('按月份'),keys[0]==='C');
 if(s.id==='L06')assert.equal(R.carry(s)[0].includes('马上递上'),keys[4]!=='B');
 if(s.id==='L07')assert.equal(R.carry(s)[0].includes('表情很硬'),keys[5]==='A');
 if(s.id==='L08')assert(R.carry(s).join('').includes(R.outcome(s).title));
 for(const {key} of C[s.id].options){
  const t={...s,path:s.path.slice(),draft:R.blank()};
  turn(t,key);dfs(t,keys+key)
 }
}
for(const track of ['L','M']){
 const s=root(track);dfs(s,'');
 for(const k of 'ABCABCAB')turn(s,k);
 s.stage='journal';
 assert(S.restore(s));assert.equal(s.path.length,8);
 for(const target of ['morning','desk',...(track==='M'?['brief']:[]),...R.order(s),'leave','night','reflect']){
  const a=R.seek(s,track,target),q=S.restore(a);
  assert(q,target);assert.deepEqual(q.gaps,R.skipped(a));
  if(q.stage==='play')assert.equal(q.path.length,+q.id[2]-1)
 }
 const wrong=structuredClone(s);wrong.path[1].id=wrong.path[0].id;
 assert.equal(S.restore(wrong),null);
 const spoof=structuredClone(s);spoof.path[0].answer.keys=['<script>'];
 assert.equal(S.restore(spoof),null);
 const jump=R.seek(s,track==='L'?'M':'L','reflect');
 assert.equal(jump.path.length,0);assert.equal(jump.gaps.length,8);
 assert.equal(R.seek(s,track,track+'09'),null)
}
assert.deepEqual(C.L08.options[4].axes,{});
assert.equal(R.outcome(R.seek(root('L'),'L','L08')).code,'');
assert.equal(counters.L,10935);assert.equal(counters.M,6561);assert.equal(attempts.size,50);
assert.equal(counters.E1+counters.E2+counters.E3,counters.L);
console.log('PASS all 17,496 complete paths; 16 questions, 50 choices, 5 material slots, 27 seek targets, save validation',counters);
