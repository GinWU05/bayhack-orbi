// 剧本包内的核对口径、回访条件和复盘。只读本次轨迹，不从结局倒推玩家意愿。
window.rotationRules=function({flags,matches,choice,selected,option,answer,letters,lines,matrix}){
 const {cases,endings}=ROTATION_TEXT,{scenes,tracks,review,closing,follow}=ROTATION;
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
   case 'L18':return lines(s).slice(0,-1);
   case 'L19':return visible('cash','note','late+found','late+missing','verdict+found','verdict+missing+ledger','verdict+missing+pack', 'rest','shift','debt','staff','listen','relay');
   case 'M08':return [m('07')?.echo,m('04')?.carry].filter(Boolean);
   case 'M09':{
    const source=choice(s,'M08')==='A'?'访谈汇总':'旧模板 · 资料接收记录';
    const tech=m('04'),money=m('06');
    return [
     source+'｜已收：季度报表、董事会决议、借款清单。',
     tech.echo+' '+money.echo,
     '待核：'+(choice(s,'M04')==='A'?'第三方模块的许可范围':'各模块的来源、权属与授权')+'；担保合同、余额及解除凭证。'+
       (choice(s,'M04')==='C'?'下午增加联合访谈，整理时间更紧。':'')
    ]
   }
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
  const will=s.path.map(a=>a.answer.will).filter(Boolean);
  if(will.some(x=>x<=2)&&will.some(x=>x>=4))i=5;
  else if(choice(s,'M20')==='E'||choice(s,'M07')==='A')i=4;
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
 const memo={
  L18:'如果只回一条消息，我会写…',
  M06:'研发、财务各说了什么？哪些已核实？',
  M09:'哪些材料已收到，哪些要补，哪些不再索取？',
  M13:'还有哪些事实、依据、风险或建议要交给主办？',
  M17:'可交换什么条件？什么事须由客户决定？',
  M19:'版本差异影响哪些条款？发出前找谁确认？'
 };
 function practice(s){
  const L=s.track==='L',results=s.path.filter(r=>r.id!=='M02'&&r.id!=='M03'&&feedback({id:r.id,draft:r.answer}).ok!==null);
  const revised=results.filter(r=>r.first&&answer({id:r.id,draft:r.first})!==answer({id:r.id,draft:r.answer}));
  const recheck=results.find(r=>!feedback({id:r.id,draft:r.answer}).ok);
  const draft=s.path.filter(r=>r.answer.note.trim()||r.answer.memo.trim()).length;
  const clips=s.path.reduce((n,r)=>n+r.answer.clips.length,0);
  const cost=s.path.filter(r=>r.answer.cost),will=s.path.filter(r=>r.answer.will);
  const peaks=(list,k)=>{
   if(!list.length)return '未填';
   const high=Math.max(...list.map(r=>r.answer[k]));
   return '本次最高 '+high+' / 5，'+list.filter(r=>r.answer[k]===high).map(r=>cases[r.id].title).slice(0,3).join('、')
  };
  const skills=L?'这次有 '+draft+' 幕留下文字，摘录 '+clips+' 段。主办负责庭审，客户决定是否接受调解。':
   '已交 '+results.length+' 项核查与文书任务，其中 '+revised.length+' 项交过修改稿。自由文字留给带教复核。';
  const next=s.again!==null?(L?ROTATION_TEXT.reflection:closing)[s.again]:L?
   '把支持金额、实际回款和欠薪列成三栏，试着向客户说清区别。':
   recheck?'和周律师一起回看“'+cases[recheck.id].title+'”的批注。':'把协议 V5 和 V6 各读一遍，用一句话说说变化。';
  return {skills,will:peaks(will,'will'),cost:peaks(cost,'cost'),next,
   support:cost.some(r=>r.answer.cost>=4)?'可以试试拆分任务，或提前约好与同事一起复核的时间。':''}
 }
 const packet={
  L02:'框架合同：“新增费用以双方确认的变更单为准。” 报价单绿勾旁只写“提交成功”。',
  L04:'附件七：采购“料是你自己换的吧？”／裁床主管“对，我认。”',
  M13:'采购合同：触发控制权变更约定时，客户有权终止。销售资料：该客户贡献约 40% 营收。'
 };
 const highlights={
  M05:[['contract','附注未单列对外担保'],['bank','审议通过为未来动力 1,000 万元授信提供保证'],['chat','A 银行 2,000 万，B 银行 1,500 万，均为自身借款']]
 };
 function timeline(s){
  const fight=choice(s,'L11')==='C';
  return s.track==='L'?[
    ['09:20','认识制衣厂的客户'],['09:45','拆开交期和单价'],['16:28',fight?'客户决定继续追款':'客户选择庭前调解'],['22:00','收到客户的六段语音']
   ]:[['09:00','跟黄律师出发'],['14:00','起草补充尽调清单'],['20:30','复核第六版协议'],[clock(s),'回到家，收到项目消息']]
 }
 return {outcome,feedback,carry,debrief,clock,fieldwork,inbox,practice,memo,packet,highlights,timeline}
};
