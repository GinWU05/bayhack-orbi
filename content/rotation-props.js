// 所有摘录由当前路径重建。五个纸面槽与进口 GLB 锚点保持不变。
window.rotationPapers=function(s){
 const R=RotationCore,{cases}=ROTATION_TEXT,{cast,tracks}=ROTATION;
 const {id,draft}=s,scene=R.scene(s),act=cases[id],track=tracks[s.track];
 const doc=(title,source,...lines)=>({title,source,lines:lines.flat().filter(Boolean)});
 const folder=t=>doc(t.title,t.group+'组',t.role,t.brief,t.duration,t.scope);
 if(!act||s.mode==='brief')return {
  client:doc('轮岗记录','湾畔律所','两组分别体验，选你现在最想试的。'),
  chat:doc('工作安排','值班同事','上午 8:50 报到。','点桌上的工作夹，和带教见面。'),
  contract:folder(tracks.L),bank:folder(tracks.M),report:doc('我的底稿','轮岗记录',track?.title)
 };
 const receipt=doc('收款纸条','阿杰 · 手写件','今收到周明人民币 10 万元整，2025 年 12 月 31 日前结清。','未写“借”，未约定利息。');
 const transfer=doc('银行节选','周明 · 2025 年 3 月','转出 100,000.00 元','收款人：阿杰。','待核实：个人借款还是合伙出资？');
 const cropped=doc('答辩截图','阿杰 · 同学群转发','阿杰（转账 5 万元）：转你 5 万，之前借的算还一半？','周明：收到，这笔两清了！');
 const board=doc('董事会决议','去年 · 未来矩阵','批准向关联公司提供 1,000 万元担保。','仅凭批准文件，无法确认实际签约与履行情况。');
 const tech=doc('技术资料','研发 · 模块来源','部分模块来自开源项目。','待核对：模块范围、使用许可与自研部分。');
 const finance=doc('访谈纪要','财务负责人 · 11:00',cases.M03.lines);
 const tasks=doc('工作清单','周律师 · 15:00','共 124 份文件。','今晚出具初步风险清单。');
 const acquirer=doc('收购意向','客户 · 陈总','拟收购未来矩阵 60% 股权。','竞争激烈，希望尽早确定交易。');
 const materials={
  L01:()=>[receipt,doc('原机语音','转账前一天',act.lines[2],'周明导出的微信记录里没有这一句。')],
  L02:()=>[doc('临时材料','周明 · 上午送达','向亲戚借钱的转账截图。','报案未立案回执。','奶茶摊转让告示照片。'),transfer],
  L03:()=>[cropped,doc('核验安排','周明 · 12:10','去年换了手机。完整聊天在老家旧机里，今晚才取得。','13:30 向陈律师汇报。')],
  L04:()=>[cropped,doc('提纲要求','陈律师 · 10:00 前',act.lines.slice(2,4),'已有 / 待补 / 准备怎么说。')],
  L05:()=>[doc('备份目录','小满 · 约 40 页',act.lines.slice(1,4)),doc('银行流水','买车凭证 · 旧记录','有一笔 5 万元的二手车垫款。','对照 2025 年 3 月的 10 万元转出。')],
  L06:()=>[cropped,doc('旧机原文','法庭 · 原机核验',act.lines.slice(1,5))],
  L07:()=>[doc('调解条件','对方律师 · 17:00 前',act.lines.slice(1,5)),doc('在卷证据','陈律师 · 休庭',R.carry({...s,id:'L06'}),'旧机证实另 5 万是车款。')],
  L08:()=>[doc('结案记录','陈律师 · 20:30',R.carry(s)),doc('收工提醒','工作群',act.lines[1])],
  M01:()=>[doc('研发访谈','许工 · 09:50','运动控制算法、视觉识别和部分硬件都是自主研发的。'),tech],
  M02:()=>[tech,doc('访谈纪要','许工 · 09:50',act.lines)],
  M03:()=>[finance,board],
  M04:()=>[tech,board],M05:()=>[tasks,board],M06:()=>[finance,board],
  M07:()=>[acquirer,doc('风险底稿','项目组',R.selected(s,'M06')?.label,'待核：开源许可、对外担保。')],
  M08:()=>[doc('条件草案','视频会议 · 19:30','讨论事项：客户书面同意。','待讨论：客户一直不回复怎么办？'),doc('对方意见','林律师 · 卖方',act.lines)]
 };
 const [contract,bank]=materials[id]();
 return {
  client:doc('现场记录',scene.short,scene.note,R.lines(s)),
  chat:doc(scene.set==='phone'?'微信消息':'现场对话',cast[scene.speaker][0]+' · '+scene.time,scene.line,R.carry(s)),
  contract,bank,
  report:doc('工作底稿',scene.short,R.answer(s),draft.extra,draft.clips)
 }
};
