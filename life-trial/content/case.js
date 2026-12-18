// 仅用于虚构的法学生训练。角色、企业、载体、金额均为设定。纸面和阅读模式共用这里的字段。
window.LESSON={
  id:'LD-01',group:'劳动争议',headline:'谈的是一万，到账只有八千？',note:'待问  ·  薪酬确认单',title:'差额两千', place:'知衡法律服务实训室',role:'劳动争议组 · 新人律师助理',
  client:'周予宁',meeting:'2026.11.12  14:10',request:'“面试谈的一万，十月也上满了。怎么卡里只来了八千？我能让他们补这两千吗？”',
  task:'请做一页初访记录。先分清什么有原件支撑，什么还要问。交给我之前，在每个判断下面放上出处。',mentor:'顾律师',
  ask:[
    ['那一万，说的是税前还是到手？','我当时理解的是每月固定。具体税前税后说没说，我现在不敢确定。'],
    ['你收到过最终的薪酬确认单吗？','九月底收到过一封邮件，附件在旧邮箱里。我能回去找找，但现在手里没有。'],
    ['十月的工资条和考勤能找到吗？','工资条我没下载。考勤系统应该还能导出，月底请过半天假，后来补过班。']
  ],
  evidence:[
  {id:'chat',sender:'陈经理  /  招聘',no:'01',title:'招聘沟通',kind:'出示的会话节选',date:'09.12',dateLong:'2026 年 9 月 12 日  18:26',source:'陈经理 / 招聘沟通 · 当事人展示的节选',
    lines:['周予宁　试用期也能保证每个月一万吗？','陈经理　我给你申报的是税前一万，最终以薪酬确认单为准。','周予宁　好，确认以后麻烦发我一份。'],
    quote:1,finding:'招聘方提及申报税前一万，仍指向最终确认单。',limit:'提问表达了当事人的期待。还要取得完整会话及双方身份信息。'},
  {id:'contract',no:'02',title:'劳动合同',kind:'双方签字页及条款节选',date:'10.01',dateLong:'2026 年 10 月 1 日',source:'澄屿商业管理有限公司与周予宁 · 第 3 页',
    lines:['第二条　乙方担任门店运营助理，工作地点为本市。','第五条　乙方月固定工资为税前 8,000 元。月绩效另按薪酬确认单执行。','第八条　双方按规定办理社会保险相关手续。'],
    quote:1,finding:'合同列明税前固定 8,000 元，绩效另列。',limit:'固定部分、绩效项目、最终实付需要分别核实。'},
  {id:'bank',hero:'+ 8,000.00',caption:'CNY   /   10 月工资',no:'03',title:'银行回单',kind:'入账记录节选',date:'11.10',dateLong:'2026 年 11 月 10 日  09:41',source:'周予宁 · 个人账户尾号 0612 · 入账凭证',
    lines:['付款方　澄屿商业管理有限公司','入账金额　人民币 8,000.00 元　附言　10 月工资','收款账户　周予宁　尾号 0612'],
    quote:1,finding:'11 月 10 日有一笔标注十月工资的八千元入账。',limit:'仅能说明这一笔入账。未显示应发、扣项、绩效及其他支付。'}
  ],
  requests:['最终薪酬确认单及完整邮件','十月工资明细、绩效核算和扣项','十月出勤、补班记录','完整招聘会话与招聘方身份','本月所有工资相关入账记录'],
  report:'招聘沟通出现税前申报数，合同列出固定工资和另计绩效，回单只体现一笔实付。现有材料还不能确定差额，需要对齐当月核算口径。'
};

window.validateCase=function(q){
 const str=(v,n=240)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 if(q?.version!==undefined)check(str(q.version,48),'version 请提供版本文字');
 for(const k of ['id','group','title','place','role','client','mentor','headline','note','meeting','task','request','report'])check(str(q[k],480),k+' 需要文本');
 for(const [k,n] of Object.entries({client:6,headline:16,note:16,group:8,mentor:8,id:36}))check(str(q[k],n),k+' 太长，请缩写');
 check(Array.isArray(q.ask)&&q.ask.length>0&&q.ask.length<=12&&q.ask.every(a=>Array.isArray(a)&&a.length===2&&a.every(t=>str(t,400))),'ask 请提供 1–12 对问答');
 check(Array.isArray(q.requests)&&q.requests.length>0&&q.requests.length<=16&&q.requests.every(x=>str(x)),'requests 请提供 1–16 项材料');
 check(Array.isArray(q.evidence)&&q.evidence.length===3,'第一版固定三个材料槽位');
 q.evidence.forEach((v,i)=>{
  for(const k of ['no','title','kind','dateLong','source','finding','limit'])check(str(v[k],380),'材料 '+i+' 缺少 '+k);
  for(const k of ['hero','caption','sender','version','page','id','date'])if(v[k]!==undefined)check(str(v[k],48),'可选显示文字格式错误');
  check(v.no===['01','02','03'][i],'材料号需依次为 01、02、03');
  check(str(v.title,8)&&Array.isArray(v.lines)&&v.lines.length>=1&&v.lines.length<=24&&v.lines.every(x=>str(x,520)&&!/[\r\n]/.test(x)),'标题不超过 8 字，每段原文请独立成行');
  check(Number.isInteger(v.quote)&&v.quote>=0&&v.quote<v.lines.length,'参考原文索引错误')
 });return true;
};
