// Offline invariants: one story source for the 3D view, report, revisions and export.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
global.OrbiLooks={art:{envelope:'sample.webp',merger:'m.webp',litigation:'l.webp',mic:'voice.webp'},src:'idle.webp'};
for(const id of ['content/rotation-scripts','content/rotation','content/internship','content/pathways','content/guide',
 'content/rotation-rules','src/rotation-core','src/rotation-save','content/rotation-props','content/career','content/revisit',
 'src/career-atlas','src/letter-report','src/rotation-ui','src/stationery','src/opening-card'])require('../'+id);
const R=RotationCore,U=RotationUI,F=CareerLetter,read=s=>RotationSave.restore(JSON.parse(JSON.stringify(s)));
let checks=0;
function consistent(s){
 const q=read(s);assert(q);
 assert.deepEqual(q.gaps,R.skipped(s));
 assert.equal(U.time(q),U.time(s));
 const papers=rotationPapers(q);
 const html=U.panel(q,papers)+U.history(q,-1)+Stationery.timeline(q);
 assert(!/undefined|\[object Object\]|NaN|厂老板|制衣厂|加急费|第六版协议|M09|L19/.test(html+R.report(q)),q.id);
 if(q.stage==='play'&&q.mode==='task')assert.equal(html.match(/class="pick"/g).length,ROTATION_TEXT.cases[q.id].options.length);
 if(q.mode==='echo')assert.equal(R.feedback(q).text,R.feedback(s).text);
 if(q.track==='M'&&q.mode==='echo')assert.equal(html.match(/class="pulseBtn"/g).length,15);
 if(q.stage==='journal')assert.equal(Stationery.timeline(q).match(/data-action="seek:/g).length,q.track==='M'?14:13);
 checks++
}
function play(track,keys){
 const s=R.fresh();s.stage='desk';assert(R.start(s,track));consistent(s);s.mode='task';
 for(const key of keys){
  consistent(s);
  s.draft.keys=[key];s.draft.extra='<script>shouldNotRun()</script>';
  const p=rotationPapers(s).contract;
  s.draft.clips=[p.title+' · 第 1 段：'+p.lines[0]];
  assert(R.submit(s));
  if(track==='M')s.draft.feel=[0,1,2,2,null];
  consistent(s);assert(R.advance(s));
  assert.equal(R.archive(s,s.path.length-1).traces[0].excerpt,p.lines[0]);
 }
 for(const stage of ['leave','homebound','night','reflect','journal']){
  s.stage=stage;consistent(s)
 }
 return s
}
const malicious='<img src=x onerror=alert(1)>';
const profile={name:malicious,interest:'公益服务',background:'法学大二',goal:'尝试不同的方向',answers:[...'AACCBBCBAA']};
function review(s){
 const q=read(s),m=F.build(q,profile),plain=F.plain(m),html=Stationery.report(m);
 assert(!/<img src=x|<script>|undefined|NaN|\[object Object\]|加急费|制衣厂|厂老板|职场人格|评分排名/.test(html));
 assert(html.includes('&lt;img'));
 assert.equal((html.match(/data-sheet="/g)||[]).length,4);
 assert.equal((html.match(/data-power="/g)||[]).length,5);
 assert.equal((html.match(/data-action="post-visit"/g)||[]).length,1);
 assert.equal(m.atlas.axes.length,5);
 assert.equal(m.atlas.traits.length,5);
 assert.equal(new Set(m.atlas.plans.map(p=>p.name)).size,3);
 for(const x of m.atlas.plans){
  for(const v of ['label','name','do','why','unknown','limit','try','review'])assert(x[v]&&plain.includes(x[v])&&html.includes(U.e(x[v])),v);
 }
 for(const row of q.path){
  assert(plain.includes(R.selected(s,row.id).label));
  assert(html.includes(U.e(R.selected(s,row.id).label)))
 }
 return m
}
for(const kind of ['L','M']){
 const s=play(kind,kind==='L'?'CABACABE':'ACABCABC');
 assert(U.history(s,0).includes('&lt;script&gt;'));
 review(s);
 if(kind==='M'){
  assert.equal(R.questions(s).length,5);
  assert.equal(R.questions(s).map(x=>x.id).length,5);
  const x=CareerAtlas.footprint(s);
  assert.deepEqual(x.map(a=>a.examples.map(v=>v.id)),[['M01','M03'],['M02','M08'],['M07'],['M06'],['M04','M05']]);
  assert.equal(x[0].tag,'待确认');
  assert.equal(x[4].tag,'待验证');
  s.confirm['洞察力']=true;s.confirm['领导力']=true;
  assert.equal(CareerAtlas.footprint(read(s))[0].tag,'本人确认');
  assert.equal(CareerAtlas.footprint(read(s))[4].tag,'待验证');
  s.replies.M08=malicious;
 }else{
  assert.deepEqual(R.surveyLines(s),[]);
  assert.equal(R.selected(s,'L08').axes.feedback,undefined);
  s.survey={...s.survey,self_note:malicious,anchor_favorite:'S6',anchor_drain:'S3',self_control:2,self_pressure:4,self_engagement:4};
  assert.equal(R.insights(s).length,3);
  assert(R.insights(s).some(x=>x.includes('反差')));
  assert(R.insights({...s,survey:{self_engagement:4,self_control:4}}).some(x=>x.includes('证据梳理')));
  assert(R.insights({...s,survey:{self_engagement:1,self_drain:4}}).some(x=>x.includes('案头研究')));
  assert.deepEqual(R.insights({...s,survey:{self_pressure:null,self_drain:5,self_engagement:null,self_control:null}}),[]);
  assert.equal(read({...s,survey:{anchor_favorite:'S9',self_drain:7}}).survey.self_drain,null)
 }
 const before=review(s),safety=JSON.stringify(s.path);
 const text='做了法律科技实习，喜欢自动化。';
 const step=PairNotes.suggest(s,profile,text);
 assert(step.action.includes('缺件提示'));
 s.visits.push({date:'2026-12-19',text,advice:step.advice,action:step.action});
 const revised=review(s);assert.notDeepEqual(revised.atlas.plans,before.atlas.plans);
 assert.equal(revised.next,step.action);
 assert.equal(revised.version,2);assert(F.plain(revised).includes(text));
 assert(PairNotes.reference(s,profile).includes(text));
 s.visits.push({date:'2027-01-19',text:malicious,advice:malicious,action:malicious});
 assert.equal(review(s).version,3);
 assert.equal(JSON.stringify(s.path),safety);
 const shift={date:'2027-01-20',text:'不想再做诉讼，更想做合规。',advice:'试一次',action:'做一页说明'};
 const moved={...s,visits:[...s.visits,shift]};
 const plans=review(moved).atlas.plans.map(p=>p.id);
 assert(!plans.includes('dispute')&&plans.includes('business'));
 assert(!PairNotes.suggest(moved,profile,'我不想再做合规了。').action.includes('模拟采购'));
 const alternative={...shift,text:'不喜欢调解。不喜欢信息设计。不考虑法官。不想做合规。不想做并购。不喜欢诉讼。不想做技术。'};
 assert(review({...s,visits:[alternative]}).atlas.plans.every(x=>x.id.startsWith('explore')));
 const legacy={...s,visits:Array.from({length:24},()=>shift),visitOffset:12};
 assert.equal(review(legacy).version,37);
 assert.equal(review({...legacy,visitOffset:-1}).version,25);
 assert.equal(review({...legacy,visits:[{date:'text',advice:1}]}).version,1);
 assert.equal(review({...legacy,visits:[]}).version,1);
 for(const other of ['L','M']){
  for(const target of ['brief',...R.order({track:other}),'leave','night','reflect']){
   const future=R.seek(s,other,target);consistent(future);
   if(other!==kind)assert.deepEqual(future.path,[]);
   const q=R.seek(future,other,'reflect');q.stage='journal';
   const m=review(q);assert(!m.decisions.some(x=>q.gaps.includes(x.id)))
  }
 }
}
assert.equal(PairNotes.topic('不想做诉讼，更想做法律科技'),'tech');
assert.equal(PairNotes.topic('不想做诉讼'),'');
assert.equal(PairNotes.topic('想做非诉'),'deal');
assert.equal(Internship.questions.length,10);
const template=fs.readFileSync(require.resolve('../src/index.template'),'utf8');
for(const ref of template.matchAll(/<script src="([^"]+)"/g)){
 const code=fs.readFileSync(require.resolve('../'+ref[1]),'utf8');
 assert(!/加急费|厂老板|制衣厂|第六版协议|38\.4 万/.test(code),ref[1])
}
console.log('PASS',checks,'restorations across local shifts, cross-team travel, skipped work, five powers, insight rules, revisions, escaping, TXT and source coverage');
