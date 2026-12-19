// Executable rehearsal of the authors' six paths, all evidence tiers and the deal tasks.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
global.window=globalThis;
for(const name of ['content/rotation-scripts','content/rotation','content/rotation-rules','src/rotation-core','src/rotation-save','content/rotation-props']){
 const file=path.resolve(__dirname,'../'+name+'.js');
 vm.runInThisContext(fs.readFileSync(file,'utf8'),{filename:file})
}
const R=RotationCore,C=ROTATION_TEXT.cases;
function enter(track){
 const s=R.fresh();assert.equal(R.start(s,track),false);
 s.stage='desk';assert(R.start(s,track));assert(!R.start(s,track));return s
}
let visited=new Set(),transitions=0;
function turn(s,keys,rows=[]){
 const id=s.id;visited.add(id);
 const desc=ROTATION.scenes[id],a=C[id];
 assert(desc&&a&&ROTATION.cast[desc.speaker],id);
 if(desc.peer)assert(ROTATION.cast[desc.peer]);
 if(a.prompt){
  assert.equal(s.mode,'write');
  assert(!R.submit(s));s.draft.note='留稿 '+id;s.mode='task'
 }
 assert(!R.submit(s));s.draft.keys=[...keys];s.draft.rows=rows;
 assert(R.submit(s),id);assert(!R.submit(s));
 assert(R.feedback(s).text);
 const t=RotationSave.restore(JSON.parse(JSON.stringify(s)));
 assert(t&&t.mode==='echo'&&t.id===id,id);
 assert.equal(R.answer(t),R.answer(s));
 assert.deepEqual(R.carry(t),R.carry(s));
 const props=rotationPapers(t);
 for(const [k,v] of Object.entries(props))assert(v.lines.length&&v.lines.every(z=>typeof z==='string'),k+' '+id);
 assert(!JSON.stringify(props).includes('undefined'));
 if(id==='L04'||id==='L05')assert(!JSON.stringify(props).includes('盒饭'));
 if(id==='L11')assert(!R.flags(s).has('found'));
 if(id==='L17'){
  const f=R.flags(s),offer=f.has('found')?'28 万元':f.has('ledger')?'16 万元':'10 万元';
  assert.equal(props.bank.pocket.against[1],offer);
  assert(props.bank.lines[0].includes(offer))
 }
 s.draft.seen=['contract'];
 s.draft.clips=[props.contract.title+' · 第 1 段：'+props.contract.lines[0].slice(0,8)];
 s.draft.will=4;
 assert(R.advance(s));assert(!R.advance(s));transitions++;
 const replay=R.archive(s,s.path.length-1);
 assert.deepEqual(replay.papers.contract,props.contract,id);
 assert.equal(replay.traces[0]?.key,'contract',id);
 assert.deepEqual(R.lines(replay.past),R.lines(t),id)
}
function litigate(opt,other='A'){
 const s=enter('L');
 while(s.id!=='END'){
  if(s.stage==='leave'){
   assert.equal(s.id,'L18');s.stage='night';assert(RotationSave.restore(s));s.stage='play'
  }
  turn(s,opt[s.id]||other)
 }
 assert.equal(s.stage,'reflect');
 const o=R.outcome(s),r=RotationSave.restore(s);
 assert.deepEqual(o,R.outcome(r));assert(R.report(s).includes(o.title));
 const early=['A','B'].includes(opt.L11);
 assert.equal(s.path.length,early?14:18);
 assert.equal(s.path.some(r=>r.id==='L15'),!early);
 if(early)assert(!R.flags(s).has('found')&&!R.flags(s).has('missing'));
 return o
}
const paths=[
 [{L11:'A'},'A','E1',200000,0],
 [{L11:'B'},'A','E2',195000,0],
 [{L11:'C',L17:'B'},'A','E3',0,150000],
 [{L07:'B',L11:'C',L13:'B',L17:'B'},'A','E4',80000,70000],
 [{L07:'B',L11:'C',L17:'B'},'A','E5',0,150000],
 [{L11:'C',L17:'A'},'B','E6',280000,0],
 [{L07:'B',L11:'C',L13:'B',L17:'A'},'A','E6',160000,0],
 [{L07:'B',L11:'C',L17:'A'},'A','E6',100000,50000]
];
for(const [opt,other,id,received,unpaid] of paths){
 const o=litigate(opt,other);assert.deepEqual([o.id,o.received,o.unpaid],[id,received,unpaid]);
 console.log(id,o.title,received,unpaid)
}
for(let i=0;i<16;i++){
 const [L04,L07,L13,L17]=[1,2,4,8].map(x=>i&x?'B':'A');
 const o=litigate({L04,L07,L11:'C',L13,L17});
 const strong=L04==='B'||L07==='A';
 assert.equal(o.id,L17==='A'?'E6':strong?'E3':L13==='B'?'E4':'E5')
}
for(const k of ['A','B','C']){
 const s=enter('M');
 for(let i=1;i<=20;i++){
  const id='M'+String(i).padStart(2,'0'),a=C[id];assert.equal(s.id,id);
  const choice=a.correct??({M09:'ABD',M11:'BD',M13:'',M15:'',M20:k==='B'?'E':k})[id]??'';
  const keys=choice||(!R.matrix.has(id)?(a.options.find(a=>a.key===k)?k:'A'):'');
  if(id==='M09'){
   assert.equal(R.carry(s).some(t=>t.includes('时间更紧')),k==='C');
   assert.equal(R.feedback({...s,draft:{keys:['H']}}).ok,false)
   const v={...R.blank(),extra:'我的私有便签',supplement:'新增资料'};
   assert(R.complete(id,v));
   assert.equal(R.listSize(v),1);
   assert.equal(R.answer({id,draft:v}),'另行补充：新增资料');
   assert(!R.complete(id,{...v,supplement:'  '}));
   assert.equal(RotationSave.restore({...s,draft:v}).draft.supplement,v.supplement);
   assert.equal(RotationSave.restore({...s,draft:v}).draft.extra,v.extra)
  }
  if(id==='M17')assert(R.carry(s)[0].includes(R.selected(s,'M16').echo));
  if(id==='M18')assert.equal(R.feedback({...s,draft:{keys:['A']}}).ok,false);
  turn(s,keys,id==='M13'?[0,0,0,0]:id==='M15'?[0,1,2,3]:[]);
  if(R.learn(id))assert(R.feedback({id,draft:s.path.at(-1).answer}).ok,id)
 }
 assert.equal(s.stage,'leave');assert.equal(s.id,'END');s.stage='call';
 assert(R.inbox(s).includes(R.selected(s,'M19').echo));
 assert.equal(R.clock(s),k==='B'?'21:25':'22:10');
 assert.deepEqual(R.outcome(s),R.outcome(RotationSave.restore(s)));
 console.log('M',k,R.outcome(s).title,R.debrief(s))
}
const check=enter('L');
assert(!RotationSave.restore({...check,id:'L17'}));
assert(!RotationSave.restore({...check,path:[{id:'M18'}]}));
assert.equal(RotationSave.restore({...check,draft:{keys:['bad'],will:7}}).draft.will,null);
assert.deepEqual(RotationSave.restore({...check,draft:{keys:[],seen:['chat','chat','<unsafe>']}}).draft.seen,['chat']);
assert.equal(RotationSave.restore({...R.fresh(),stage:'outbound'}).walk,true);
assert.equal(R.practice(check).will,'未填');
assert.equal(R.practice(check).cost,'未填');
assert.equal(visited.size,39);
console.log('PASS',visited.size,'scenes;',transitions,'transitions; no premature disclosure; restore, costs and all branch tiers');
