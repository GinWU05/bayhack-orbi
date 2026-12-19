// node qa/letters.cjs — offline route, time travel and report invariants
'use strict';
const assert=require('node:assert/strict');
global.window=global;
for(const id of ['content/rotation-scripts','content/rotation','content/internship','content/pathways','content/guide',
 'content/rotation-rules','src/rotation-core','src/rotation-save','content/rotation-props','src/letter-report','src/rotation-ui','src/stationery','src/opening-card'])require('../'+id);
const R=RotationCore,U=RotationUI,F=CareerLetter,read=s=>RotationSave.restore(JSON.parse(JSON.stringify(s)));
let checks=0;
function ok(s){
 const q=read(s);
 assert(q,JSON.stringify([s.stage,s.id,s.gaps,s.path.map(x=>x.id)]));
 assert.deepEqual(q.path,s.path);
 assert.deepEqual(q.gaps,R.skipped(s));
 assert.deepEqual(R.flags(q),R.flags(s));
 assert.equal(U.time(q),U.time(s));
 const papers=rotationPapers(q);
 assert(!/undefined|\[object Object\]/.test(JSON.stringify(papers)),s.id);
 for(const [slot,page] of Object.entries(papers))assert((slot==='report'||page.lines.length)&&page.lines.every(x=>typeof x==='string'),page.title+' '+s.id);
 const body=U.panel(q,papers)+R.report(q)+U.history(q,-1);
 assert(!/undefined|\[object Object\]|NaN/.test(body),s.id);
 if(s.stage==='journal'){
  const letter=F.build(s);
  const words=F.plain(letter);
  assert(lettersOK(words),s.track+' '+s.id);
  assert.equal(3,new Set(letter.routes.map(p=>p.id)).size);
  if(s.track==='L')assert(R.outcome(s).id);
  assert.equal(F.observations(s).length,s.path.length)
 }
 checks++
}
const lettersOK=txt=>!(/undefined|\[object Object\]|NaN|[+-]\d|百分位|总分|第一名|最适合|★|匹配度|打分|排名|[0-9]\/5|MOSS|Orbi/i.test(txt));
function play(s,key){
 const a=ROTATION_TEXT.cases[s.id];
 if(s.mode==='write')s.mode='task';
 if(R.matrix.has(s.id))s.draft.rows=[0,0,0,0];
 else s.draft.keys=[...(key||a.correct||({M09:'ABD',M11:'D'})[s.id]||'A')];
 assert(R.submit(s),s.id);
 ok(s);assert(R.advance(s));ok(s)
}
function finish(s){
 for(let n=0;n<=25&&s.stage!=='journal';n++){
  const stage=s.stage;
  if(stage==='play')play(s);
  else s.stage=({leave:'night',night:s.track==='L'?'play':'call',call:'reflect',reflect:'journal'})[stage];
  ok(s)
 }
 assert.equal('journal',s.stage)
}
const start=route=>{const s=R.fresh();s.stage='desk';assert(R.start(s,route));return s};
for(const kind of ['L','M','Q']){
 const s=start(kind);
 for(const id of [...(kind==='Q'?ROTATION.compact:Object.keys(ROTATION.scenes).filter(k=>k[0]===kind)),'night','leave','reflect']){
  const jump=R.seek(s,kind,id);
  assert(jump);ok(jump);assert(!jump.path.length);
  const saved=read(jump);finish(saved);
  assert(saved.path.every(x=>!saved.gaps.includes(x.id)));
  if(jump.gaps.length)assert(!read({...jump,gaps:jump.gaps.slice(1)}));
  if(kind==='L'&&id==='L17')assert(R.flags(jump).has('fight'));
  if(id==='reflect')assert(F.build(jump).axes.every(x=>x.kind==='missing'))
 }
 assert(!R.seek(s,kind,'__proto__'));assert(!R.seek(s,kind,'END'))
}
const l=start('L');
while(l.id!=='L12')play(l);
const ql=R.seek(l,'L','L13');
assert.equal(ql.path.at(-1).id,'L10');assert.deepEqual(ql.gaps,['L11']);ok(ql);
assert.equal('L12',l.id);
assert(!read({...ql,court:false}));
play(ql);const saved=R.seek(ql,'L','L17');assert.equal('L13',saved.path.at(-1).id);finish(saved);
assert.equal('L18',R.seek(l,'L','night').id);
assert.equal(ROTATION.scenes.M04.time,'10:10');
const day=(keys='CCBBAE')=>{
 const s=start('Q');assert.equal('09:50',R.scene(s).time);
 for(const [i,key] of [...keys].entries()){
  assert.equal(s.id,ROTATION.compact[i]);s.draft.elapsed=i<2?8900:600;play(s,key)
 }
 assert.equal('leave',s.stage);assert.equal('END',s.id);
 assert.deepEqual(s.path.map(r=>r.id),ROTATION.compact);
 assert(!s.gaps.length);finish(s);return s
};
const s=day(),profile={name:'练习生',answers:[...'AAAABBAAAA']};
s.checkin={will:{id:'M16',value:4},cost:{id:'M07',value:4}};
assert.deepEqual(read(s).checkin,s.checkin);
assert.equal(null,read({...s,checkin:{will:{id:'M19',value:5}}}).checkin.will);
assert.deepEqual(F.baseline(profile.answers),[-8,-8,0,-8,-8]);
assert.deepEqual(F.baseline(['A']),[null,null,null,null,null]);
assert.deepEqual([-8,-5,-4,-2,-1,0,1,2,4,5,8].map(F.band),[-2,-2,-1,-1,0,0,0,1,1,2,2]);
const letter=F.build(read(s),profile),output=F.plain(letter);
assert(lettersOK(output));assert(output.includes('按时下班')&&output.includes('午间安排')&&output.includes('很累')&&output.includes('14 天'));
assert.equal(letter.axes[4].kind,'missing');
assert.equal(letter.axes[0].kind,'other'); // a tiring lunch alone does not refute the two choices
assert.equal(F.build({...s,checkin:{will:{id:'M04',value:1}}},profile).axes[0].kind,'clue');
assert.equal(F.build({...s,checkin:{cost:{id:'M07',value:5}}},profile).axes[0].kind,'clue');
assert.equal(letter.axes[1].kind,'clue'); // mixed
s.checkin.cost={id:'M08',value:4};
assert.equal('other',F.build(s,profile).axes[0].kind);
assert.equal('match',F.build(s,{answers:['C','C']}).axes[0].kind);
assert.equal('other',F.build(s,profile).axes[0].kind);
assert.equal('clue',F.build(R.seek(s,'Q','M07'),profile).axes[0].kind);
assert.equal('clue',F.build(day('ACBBAD'),profile).axes[0].kind);
const signs=['A','B','C','D','E'].map(key=>F.observations(day('ABABA'+key)).at(-1).weight);
assert.deepEqual(signs,[-2,-1,0,1,null]);
const tech=F.build(day('CAABBE'),{interest:'编程',answers:[...'BBCCAA']});
assert(tech.routes.some(r=>r.id==='tech'));assert.equal('match',tech.axes[1].kind);
assert.equal(R.seek(s,'Q','reflect').path.length,6);
assert(!R.seek(s,'Q','M01'));
assert.equal(null,read({...s,compact:false}));
assert.equal(6,F.observations(s).length);
assert(F.farewell(s,profile).includes('两次'));
assert(F.farewell(R.seek(s,'Q','M07'),profile).includes('想了一会儿'));
assert(F.farewell(s,null).includes('换了做法'));
assert(F.farewell(R.seek(s,'Q','M08'),{answers:['C','C']}).includes('很接近'));
assert(R.report(s).includes('再做意愿 4'));
assert(U.panel(s,{}).includes('2 幕有自评'));
for(const [route,id,key,to,keep] of [['Q','M04','C','M16',true],['L','L11','C','night',true],
 ['L','L11','C','L14',true],['L','L11','C','L12',false],['L','L11','A','L15',false],
 ['L','L11','A','night',true],['M','M16','A','reflect',true]]){
 const q=R.seek(R.fresh(),route,id);
 q.draft.keys=[key];q.mode='task';assert(R.submit(q));
 const dest=R.seek(q,route,to);ok(dest);
 assert.equal(!!R.choice(dest,id),keep);
 if(keep)assert.equal(R.choice(dest,id),key);
 assert.equal(q.mode,'echo');assert.equal(q.path.length,0);
 if(route==='Q')assert(F.aside(q,profile).includes('换了个做法'));
 finish(dest)
}
for(const id of Object.keys(ROTATION.scenes).filter(R.learn)){
 const s=R.seek(R.fresh(),id[0],id);
 s.mode='task';
 const original=JSON.stringify(s.draft);
 assert(R.demonstrate(s));assert(s.draft.demo);
 assert.equal(s.mode,'task');assert(!s.path.length);
 assert(R.demonstrate(s));assert.equal(1,s.draft.hints);
 if(R.multi.has(id)||R.matrix.has(id)){
  assert(R.complete(id,s.draft),id);assert(R.feedback(s).ok,id)
 }else assert.equal(s.draft.keys.length,0);
 assert.notEqual(original,JSON.stringify(s.draft));ok(s);
 assert(read(s).draft.demo)
}
const {extract,option}=OpeningCard;
assert.deepEqual(extract('我叫小南，我是大三法学生，我喜欢写代码。'),{name:'小南',background:'大三法学生',interest:'写代码'});
assert.deepEqual(extract('我叫小桥，是一名大三的计算机专业学生，想试试法律科技。'),{name:'小桥',background:'大三的计算机专业学生',interest:'法律科技'});
assert.deepEqual(extract('叫我小宇就好。我今年研二，在学设计，不喜欢数学，但我喜欢画画。'),{name:'小宇',background:'研二，设计',interest:'画画'});
assert.deepEqual(extract('我没有全职经验，也不喜欢填表。'),{experience:'no'});
assert.deepEqual(extract('我有三年全职经历。对谈判比较感兴趣。'),{experience:'yes',interest:'谈判'});
assert.deepEqual(extract('我是小学生，我叫小饼。我的电话是12345678。'),{background:'小学生'});
assert.deepEqual(extract('我的地址是某路。我喜欢的账号是1234567'),{});
assert.deepEqual(['我选第二个。','C','一','我选择A','第二次再说'].map(a=>option(a,1)),['B','C','A','A','']);
assert.equal(option('独处为主，偶尔聊几句',1),'B');
assert.equal(option('都行',2),'');
assert.equal(option('还是自己待着好？',1),'');
assert.equal(OpeningCard.question('工作日节奏，你喜欢哪一种？'),0);
assert.equal(OpeningCard.question('第十题，选哪一个？'),9);
assert.equal(OpeningCard.question('Q4: 怎么做？'),3);
assert.equal(OpeningCard.question('随便聊聊'),-1);
assert(!Stationery.report(F.build(s,{name:'<b id=x>',interest:'<img src=x>'})).includes('id=x>'));
console.log('PASS',checks,'scene snapshots: 3 paths, every timeline anchor, both litigation forks, restore, letters, 5 axes, rest and self-check calibration')
