// 随镜头换纸不换锚点。只取当前可见的虚构节选，未取得的证据不会预印。
window.rotationPapers=function(s){
 const {cases}=ROTATION_TEXT,{cast,scenes,tracks}=ROTATION;
 const {choice,carry,lines,flags,answer,letters}=RotationCore;
 const {id,draft:v}=s,stage=RotationCore.scene(s),act=cases[id],track=tracks[s.track];
 const doc=(title,source,...lines)=>({title,source,lines:lines.flat().filter(Boolean)});
 const opening={
  client:doc('轮岗记录','湾畔律所','今天想跟哪个组？','两组都可以从头体验。'),
  chat:doc('报到通知','湾畔律所 · 08:50','今天在会谈室选组。'),
  contract:doc('加急费','诉讼组',tracks.L.brief,tracks.L.scope),
  bank:doc('并购律师的一天','非诉组 · 精选 6 幕',tracks.M.brief,'想亲手改合同？回到同事面前，选非诉完整版。'),
  report:doc('我的工作底稿','律师助理','等待接手第一项工作')
 };
 if(!stage)return opening;
 const key=id.slice(0,1),f=flags(s);
 const line=stage.line,script=lines(s);
 const sheet={
  client:doc('现场记录',stage.place+' · '+stage.time,...(key==='L'?script:[...(script.length?script:[stage.context,cast[stage.speaker][0]+'：'+line]),...carry(s)])),
  chat:doc('对话摘记',cast[stage.speaker][0],line),
  contract:doc('工作记录',track.group+' · '+act.title,stage.context,...carry(s)),
  bank:doc('我的待办',stage.place,act.prompt||stage.ask,track.scope),
  report:doc('工作底稿',act.title,answer(s),v.note,v.extra,v.memo,...v.clips,
   ...s.path.slice(-3).reverse().map(r=>r.id+' · '+cases[r.id].title+'  '+(r.answer.note||answer({id:r.id,draft:r.answer}))))
 };
 const {M05,M11,M18}=cases;
 const approval=doc('董事会决议','2025 年 11 月 · 模拟节选',M05.papers[1]);
 const accounts=doc('财务报表','2026 年第三季度 · 万元',...M05.papers[0].map(a=>a.join('　　')),'附注：对外担保未单独披露。');
 const loans=doc('借款清单','公司自身借款',M05.papers[2]);
 const charter=doc('公司章程','章程 · 节选',...M11.rows.slice(0,3));
 const investors=doc('股东协议','B 轮 · 节选',...M11.rows.slice(3));
 const order=doc('采购合同','重大客户 · 约定节选','金额 5,000 万元，剩余期限两年。','未经客户事先书面同意，供应商发生控制权变更时，客户有权依约终止合作。','供应商需持续提供软件更新及设备维护。');
 const sales=doc('销售资料','业务部门 · 节选','该客户贡献约 40% 的营业收入。');
 const chat=doc('附件七','品牌方提交的截图 · 文字转录','采购主管　料是你自己换的吧？','裁床主管　对，我认。');
 const full=doc('原机会话','裁床主管 · 本人解锁','14:08　采购　料是你自己换的吧？','14:09　裁床主管　你们仓库送的灰料。我没换，出库单在跟车的人那儿。','14:31　采购　你们组多订两份盒饭，六十块记你这边？','14:32　裁床主管　对，我认。');
 const price=doc('框架合同','费用变更条款','新增费用以双方确认的变更单为准。');
 const receipt=doc('签购单','制衣厂 · 代付','刷卡 4,000 元','厂老板个人信用卡垫付，公司委托。');
 const pay=doc('委托费用','固定收费 · 一审','首期 4,000 元，尾款 16,000 元。','一审判决送达或调解书生效后六十天内付。');
 const terms=doc('替代条件','备选方案',f.has('letter')?'19.5 万元，另附盖章供料说明。':'19.5 万元，邮件确认原料来源，发两家厂并抄送制衣厂。','不保证恢复订单，也不含原群道歉。');
 const firstOffer=doc('付款方案','有效至 17:00','20 万元，当日签收生效、当日打款，限本单加工费。','不认欠款，不在原群更正，不写图片问题。');
 const {speaker}=stage;
 function pair(a,b,c){if(a)sheet.contract=a;if(b)sheet.bank=b;if(c)sheet.chat=c}
 switch(id){
  case 'L01':pair(pay,receipt,doc('会计来信','厂老板 · 转示','这四千我先挂账。那十七个人，今天怎么回？'));break;
  case 'L02':pair(price,doc('纸质报价单','制衣厂 · 报价','2.4 万件 × 16 元','加急费合计 384,000 元。','✓ 提交成功'),doc('催货邮件','品牌方 · 内容摘要','两万四千件外套，交期提前十二天。'));break;
  case 'L03':pair(doc('通知草稿','会计 · 待修改','“胜诉后十日内结清”'),doc('欠薪情况','厂老板陈述','17 人，三个月没发齐。','合计还差 186,000 元。','一位离职员工已申请仲裁。'));break;
  case 'L04':pair(doc('答辩摘要','品牌方','交期调整属实，加急单价没谈妥。','另附微信截图，主张制衣厂换料。'),chat,doc('行程提醒','同组律师','16:00 平台导出窗口关闭。','16:00 裁床主管上车，周三回来。'));break;
  case 'L05':pair(doc('聊天 PDF','厂老板提供','导出范围：周三上午起。','早于本段的语音不在导出件中。'),price,doc('原机语音','采购 · 周二 21:40','十六我还没批下来，今天能不能先开工？'));break;
  case 'L06':pair(doc('调查申请 V6','旧版本','近四十分钟的批注都留在此版本。'),doc('调查申请 V9','待复核','明早 10:30 交查询草稿。'));break;
  case 'L07':pair(doc('平台回复','留存数据','订单库：交期动作。','旧审批库：费用变更。','迁移后无法直接联查。'),doc('今日安排','厂老板需本人到场',...carry(s),stage.context));break;
  case 'L08':case 'L15':pair(chat,full,doc('连续记录','裁床主管 · 原机',...full.lines));break;
  case 'L09':pair(chat,full,doc('通话中','厂老板 · 15:00',stage.line));break;
  case 'L10':pair(firstOffer,doc('客户诉求','原料来源',...carry(s)));break;
  case 'L11':pair(firstOffer,terms,doc('会计核算','欠薪 186,000 元','20 万回款，扣工资剩 14,000 元。','19.5 万回款，扣工资剩 9,000 元。','律所尾款 16,000 元，诉讼费另计。'));break;
  case 'L12':pair(f.has('cash')?firstOffer:terms,doc('银行流水','对公账户',...carry(s),'批量转账一笔退回。'));break;
  case 'L13':pair(doc('操作日志','第一批材料','已确认　D','旧版字段说明：D 为交付日期。'),doc('查询进度','平台与财务',...carry(s)));break;
  case 'L14':pair(doc('客户陈述','待核实','“对方从未对这批货提过异议。”'),doc('两封邮件','对方材料 · 第 19 页起','先收到色差投诉，后复检通过。'));break;
  case 'L16':case 'L17':{
   const offer=(f.has('found')?28:f.has('ledger')?16:10)+' 万元';
   pair(doc('单价依据','补充证据 · 核对记录',...lines({...s,id:'L16'}).filter(t=>t.startsWith('F27')||t.startsWith('我能找到')||t.startsWith('我把邮件'))),
    id==='L16'?price:doc('调解草稿','付款条款 · 修订','最后报价：'+offer+'。','原：“七日内”。','改：“双方签收调解书当日付清”。','只了结本单加工费争议。'));
   if(id==='L17')sheet.bank.pocket={owner:['工资缺口','15 万元'],against:['签收日付清',offer]};
   break
  }
  case 'M01':case 'M02':pair(doc('收购委托','收购方','拟取得未来矩阵机器人有限公司 60% 股权。','开展法律尽职调查，协助设计交易条件、起草交易文件。'),doc('企业资料','未来矩阵','2020 年成立，约 180 名员工。','非上市有限责任公司，主营具身智能机器人研发、制造和销售。'));break;
  case 'M03':case 'M04':pair(doc('研发访谈','许工',scenes.M03.line),doc('访谈安排','黄律师','董办、财务、研发和销售部门负责人陆续到场。','律师主持，助理记录与补充提问。'));break;
  case 'M05':case 'M06':pair(accounts,approval,loans);break;
  case 'M07':pair(doc('访谈记录','上午','研发材料还需向法务确认。',...['M04','M06'].map(n=>RotationCore.selected(s,n)?.echo)),approval,doc('项目群','提醒','15:00 前提交补充尽调清单。'));break;
  case 'M08':case 'M09':pair(doc('访谈汇总','研发和财务','待核：技术来源、许可及担保。',...['M04','M06'].map(n=>RotationCore.selected(s,n)?.echo)),
    doc('资料接收','上午 · 已收','季度报表、董事会决议、借款清单。','口头说明与合同原件分开记录。'),doc('项目群','黄律师',scenes.M08.line));break;
  case 'M10':pair(doc('项目文件夹','模拟目录 · 124 份','章程及修订 18 份','融资及股东协议 12 份','业务合同 32 份','财务及借款 9 份','知识产权及研发 27 份','劳动用工 16 份','行政许可及合规 10 份'),
   s.path.some(a=>a.id==='M09')?doc('清单副本','刚刚提交',answer({id:'M09',draft:s.path.find(a=>a.id==='M09').answer})):
    doc('资料索引','周律师','先梳理哪些文件影响交易，再核对文件之间的说法。',...carry(s)));break;
  case 'M11':pair(charter,investors);break;
  case 'M12':case 'M13':case 'M14':pair(order,sales);break;
  case 'M15':pair(order,investors,approval);break;
  case 'M16':case 'M17':pair(order,sales,doc('谈判摘记',cast[speaker][0],line,...carry(s)));break;
  case 'M18':case 'M19':pair(doc('协议 V5','收购协议 · 前稿',...M18.versions.slice(0,2)),
    doc('协议 V6','收购协议 · 当前稿',...M18.versions.slice(2)));break;
  case 'M20':pair(doc('待确认','谈判记录',RotationCore.selected(s,'M17')?.echo||RotationCore.selected(s,'M16')?.echo||'明天继续核对大客户的书面同意。'),doc('复核处理','项目组',RotationCore.selected(s,'M19')?.echo||'团队确认，其余工作明天继续。'));break
 }
 if(id==='M11'){
  for(const k of ['contract','bank']){
   sheet[k].marked=sheet[k].lines.filter((_,ix)=>v.keys.includes(letters[ix+(k==='bank'?3:0)]))
  }
 }
 if(id==='M18'&&v.diff)sheet.bank.marked=[sheet.bank.lines[0]];
 return sheet
};
