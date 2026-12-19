// 无 DOM 的剧本状态机。只保存玩家实际到达的节点；分支、后果与金额从路径重算。
window.RotationCore=(()=>{
 const {cases,endings}=ROTATION_TEXT,{scenes,tracks,review,closing,follow}=ROTATION;
 const letters='ABCDEFGH';
 const multi=new Set(['M02','M03','M09','M11','M18']);
 const matrix=new Set(['M13','M15']);
 const learn=id=>!!cases[id]?.correct||matrix.has(id)||id==='M09'||id==='M11';
 const blank=()=>({keys:[],rows:[],edits:[],note:'',extra:'',will:null,cost:null,hints:0,seen:[],clips:[]});
 function fresh(){
  return {stage:'morning',track:'',id:'',mode:'task',path:[],draft:blank(),first:null,
          followUp:'',postscript:'',again:null,reflection:'',tiring:'',reply:'',stash:[],walk:false,pose:null}
 }
 function start(s,track){
  if(!Object.hasOwn(tracks,track)||s.stage!=='desk'||s.id)return false;
  s.track=track;s.stage='play';to(s,track+'01');return true
 }
 function to(s,id){
  s.id=id;s.mode=cases[id]?.prompt?'write':'task';s.draft=blank();s.first=null
 }
 const choice=(s,id)=>s.path.find(a=>a.id===id)?.answer.keys.join('')||'';
 const option=(id,key)=>cases[id]?.options.find(q=>q.key===key);
 const selected=(s,id)=>option(id,choice(s,id));
 function flags(s){
  const set=new Set();
  for(const rec of s.path){
   const flag=option(rec.id,rec.answer.keys[0])?.flag;
   if(flag)set.add(flag);
   if(flag==='fight')set.add(set.has('ticket')||set.has('log')?'found':'missing')
  }
  return set
 }
 const matches=(set,k)=>!k||k.split('+').every(x=>set.has(x));
 function lines(s){
  const set=flags(s);
  return (cases[s.id]?.lines||[]).filter(([k])=>matches(set,k)).map(([,line])=>line)
 }
 function next(id,key){
  if(id[0]==='L')return option(id,key)?.jump||null;
  return id==='M20'?'END':'M'+String(Number(id.slice(1))+1).padStart(2,'0')
 }
 function outcome(s){
  if(s.track==='M'){
   const n=choice(s,'M17');
   return n?{title:({A:'交割期限待商议',B:'条件组合待评估',C:'保留分歧，交客户决定'})[n],
    text:selected(s,'M17').echo+' 这是初步工作记录；签约和交割都没有在这一天作出决定。'}:null
  }
  const set=flags(s);
  const ending=endings.find(e=>matches(set,e.flag));if(!ending)return null;
  // [一审支持额（调解留空）, 实际回款, 欠薪余额]，单位元；设备款不计进回款。
  const ledger={
   E1:[null,200000,0],E2:[null,195000,0],E3:[384000,0,150000],
   E4:[192000,80000,70000],E5:[0,0,150000],
   E6:set.has('found')?[null,280000,0]:set.has('ledger')?[null,160000,0]:[null,100000,50000]
  };
  const [award,received,unpaid]=ledger[ending.id];
  return {...ending,award,received,unpaid,fees:set.has('late')&&set.has('found')?'第二期 16,000 元已结清':'第二期 16,000 元逾期',
    handover:set.has('collect')?'下月日历：核对回访清单。':'下一次费用跟进：主办和财务。'}
 }
 function count(id){
  return cases[id]?.rows?.length||cases[id]?.options.length||0
 }
 function complete(id,v){
  if(!cases[id])return false;
  if(matrix.has(id))return cases[id].rows.every((_,i)=>Number.isInteger(v.rows[i])&&v.rows[i]>=0&&v.rows[i]<(id==='M13'?2:4));
  return v.keys.length>0&&(multi.has(id)||v.keys.length===1)&&v.keys.every(k=>letters.slice(0,count(id)).includes(k))&&
    (id!=='M09'||v.keys.every(k=>{const item=v.edits[letters.indexOf(k)];return item==null||item.trim()}))
 }
 function answer(s){
  const {id,draft:v}=s,a=cases[id];
  if(!a)return '';
  if(id==='M09')return v.keys.map(k=>{
   const i=letters.indexOf(k),row=a.rows[i];
   return row[1]+'：'+(v.edits[i]??row[2])
  }).join('\n');
  if(id==='M11')return v.keys.map(k=>a.rows[letters.indexOf(k)]).join('\n');
  if(matrix.has(id))return a.rows.map(([label],i)=>{
   const n=v.rows[i];return label+'：'+(Number.isInteger(n)?(id==='M13'?a.rows[i][1+n]:a.rows[n][1]):'未选')
  }).join('\n');
  return v.keys.map(k=>k+'  '+option(id,k)?.label).join('\n')
 }
 function feedback(s){
  const {id,draft:v}=s,a=cases[id],keys=v.keys.join('');
  if(!a)return null;
  if(a.correct)return {ok:keys===a.correct,text:review[id],key:a.correct.split('').join('、')};
  if(id==='M09'){
   const gap=['A','B','D'].filter(k=>!keys.includes(k)).map(k=>a.rows[letters.indexOf(k)][1]);
   const personal=keys.includes('H');
   return {ok:!personal&&!gap.length,text:(personal?'第 8 项的家庭信息与目的无关，建议移除。':'')+
     (gap.length?'建议关注：'+gap.join('、')+'。':'三项重点已列入。')+
     ' 还要按已收资料去重。这里只核对勾选范围，改写和补充内容留给带教看。'}
  }
  if(id==='M11')return {ok:keys.includes('D'),text:(keys.includes('D')?'你标出了':'还要留意')+
    '股东协议第六条的投资人书面同意权。通知程序、回购触发、协议效力与治理安排也需结合交易核查。'+
    (v.note?'批注留给带教复核。':'可以补一句为什么还要查另一条。')};
  if(matrix.has(id)){
   const checks=a.rows.map(([label,expected],i)=>({label,expected,ok:v.rows[i]===(id==='M13'?0:i)}));
   return {checks,ok:checks.every(r=>r.ok),text:id==='M13'?'把事实和推测分开，让每项风险都能查回材料。':'这是本项目的简化参考，不是唯一的条款组合。'}
  }
  const selected=option(id,keys);
  return {ok:null,text:selected?.echo||(id==='M20'?(keys==='E'?'你合上了电脑。团队已确认，其余工作明天继续。':
    '你为“'+closing[letters.indexOf(keys)]+'”留出 45 分钟，随后收好电脑。'):'')}
 }
 function submit(s){
  if(s.stage!=='play'||s.mode!=='task'||!complete(s.id,s.draft))return false;
  if(!s.first)s.first=structuredClone(s.draft);
  s.mode='echo';return true
 }
 function advance(s){
  if(s.stage!=='play'||s.mode!=='echo'||!complete(s.id,s.draft))return false;
  const id=next(s.id,s.draft.keys[0]);if(!id)return false;
  s.path.push({id:s.id,answer:s.draft,first:s.first});
  to(s,id);
  if(id==='L18'||(id==='END'&&s.track==='M'))s.stage='leave';
  else if(id==='END')s.stage='reflect';
  return true
 }
 // Short carries provide just the facts available at this time, never future evidence.
 function carry(s){
  const id=s.id,f=flags(s),m=n=>selected(s,'M'+n);
  const visible=(...names)=>(cases[id]?.lines||[]).filter(([key])=>names.includes(key)&&matches(f,key)).map(v=>v[1]);
  switch(id){
   case 'L05':return visible('date','auth');
   case 'L07':return visible('id','ticket');
   case 'L10':return visible('audience','limit');
   case 'L11':return [f.has('letter')?'备选：19.5 万，另附盖章供料说明。':'备选：19.5 万，向两家合作厂发确认邮件。'];
   case 'L12':return visible('cash','note+mail','note+letter','list','asset');
   case 'L13':return visible('log','file+ticket','file+id','file','eight','green');
   case 'L14':return visible('found','found+ledger','missing+ledger','missing+pack');
   case 'L15':return visible('compare','warehouse','voice','red');
   case 'L16':case 'L17':return visible('found','missing+ledger','missing+pack');
   case 'L18':return visible('cash','note+letter','note+mail','late+found','late+missing+pack','late+missing+ledger','verdict+found','verdict+missing+ledger','verdict+missing+pack');
   case 'L19':return visible('cash','note','late+found','late+missing','verdict+found','verdict+missing+ledger','verdict+missing+pack', 'rest','shift','debt','staff','listen','relay');
   case 'M08':return [m('07')?.echo,m('04')?.carry].filter(Boolean);
   case 'M09':return [
    '已了解 · '+['许工展示了架构图，部分模块来自开源项目。','许工安排提供模块清单和法务联系方式。','待安排研发与法务联合访谈。'][letters.indexOf(choice(s,'M04'))],
    '待核实 · '+m('04')?.carry+' '+m('06')?.echo,
    choice(s,'M04')==='C'?'下午多一场访谈，写清单的时间更紧。':''
   ].filter(Boolean);
   case 'M10':return ['刚才交出的清单有 '+s.path.find(q=>q.id==='M09')?.answer.keys.length+' 项。'];
   case 'M11':return [m('10')?.echo];
   case 'M14':return [m('04')?.carry,'担保核查 · '+m('06')?.echo];
   case 'M15':return ['此前建议 · '+m('14')?.label];
   case 'M16':return ['收购方会议 · '+m('14')?.echo];
   case 'M17':return ['上轮 · '+m('16')?.echo,'待定 · 最大客户书面同意；未获授权，不替收购方让步。'];
   case 'M18':case 'M19':return ['谈判记录 · '+m('17')?.echo];
   default:return []
  }
 }
 function debrief(s){
  if(s.track==='L')return '下周多出一个带薪小时，你最想重来哪一幕？';
  let i=2;
  if(choice(s,'M20')==='E'||choice(s,'M07')==='A')i=4;
  else if(s.path.filter(r=>r.first&&answer({id:r.id,draft:r.first})!==answer({id:r.id,draft:r.answer})).length>=2)i=1;
  else if(choice(s,'M10')==='C'&&choice(s,'M07')==='C')i=3;
  else if(choice(s,'M20')==='A'||choice(s,'M04')==='A')i=0;
  else if(choice(s,'M20')==='B')i=1;
  return follow[i]
 }
 const clock=s=>s.track==='M'?(choice(s,'M20')==='E'?'21:25':'22:10'):'22:00';
 function fieldwork(s){
  return s.track==='L'?'厂老板 · 六段语音':('周律师 · 明早交接')
 }
 function inbox(s){
  if(s.track==='L')return scenes.L18.line;
  const a=selected(s,'M17'),b=selected(s,'M19');
  return '今晚不用赶，明天再核对授权。'+(a?'谈判这边，'+a.echo:'')+(b?' 发送前的处理记录：'+b.echo:'')
 }
 function report(s){
  if(!s.track)return '';
  const t=tracks[s.track],o=outcome(s);
  const out=['湾畔律所  /  '+t.title,'虚构职业体验 · 仅供本人复盘',t.role,''];
  if(s.id==='END'&&o){
   out.push('项目回顾',o.title,o.text);
   if(s.track==='L')out.push('一审支持：'+(o.award==null?'调解':o.award+' 元')+'；回款：'+o.received+' 元；欠薪余额：'+o.unpaid+' 元',o.fees,o.handover)
  }
  out.push('','实际记录 · 未填自评不计分');
  const list=s.path.slice();
  if(s.stage==='play'&&cases[s.id])list.push({id:s.id,answer:s.draft,first:s.first,current:true});
  for(const r of list){
   const v=r.answer,rows=ans=>[answer({id:r.id,draft:ans}),ans.note,ans.extra].filter(Boolean).join('\n');
   out.push('',r.id+'  '+cases[r.id].title+' / '+scenes[r.id].day+' '+scenes[r.id].time+(r.current?'（进行中）':''));
   if(r.first&&rows(r.first)!==rows(v))out.push('首稿：'+rows(r.first));
   out.push('我的记录：'+(rows(v)||'未填写'));
   if(v.seen.length)out.push('查看：'+v.seen.join(' / '));
   for(const excerpt of v.clips)out.push('摘录：'+excerpt);
   if(!r.current||s.mode==='echo')out.push('回音：'+feedback({id:r.id,draft:v}).text);
   out.push('使用提示 '+v.hints+' 次；再做意愿 '+(v.will||'未填')+'；消耗感 '+(v.cost||'未填'))
  }
  out.push('','夜间与复盘');
  if(s.reply)out.push('晚间回复：'+s.reply);
  if(s.postscript)out.push('给明早的便签：'+s.postscript);
  if(s.followUp)out.push('小饼：'+debrief(s),s.followUp);
  if(s.again!==null)out.push('带薪一小时：'+(s.track==='L'?ROTATION_TEXT.reflection:closing)[s.again]);
  if(s.reflection)out.push('最想再做：'+s.reflection);
  if(s.tiring)out.push('不想每周重复：'+s.tiring);
  return out.join('\r\n')+'\r\n'
 }
 return {fresh,blank,start,to,choice,selected,flags,lines,next,outcome,complete,answer,feedback,submit,advance,carry,
  debrief,clock,inbox,fieldwork,report,learn,matrix,multi,letters,count}
})();
