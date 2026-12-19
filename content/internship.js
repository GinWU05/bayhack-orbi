// 本地虚构实习邀请。剧情中的手机只收这一封邮件，其他方向是职业预览。
window.internship=function(d){
 const firm='湾畔律所',unit=d.group.endsWith('组')?d.group:d.group+'组';
 const stock=d===window.BUNDLED_LESSON;
 const meeting=d.meeting.match(/\b\d{1,2}:\d\d\b/)?.[0]||'约定时间';
 const title=stock?'实习助理':d.role;
 const place=stock?firm:d.place;
 return {
  firm:place,title,unit,
  subject:'实习录用通知',
  subjectLine:'实习 Offer',
  address:stock?'隔壁 · 湾畔律所':'湾畔律所 · 本地情景',
  opening:'你好！我们很高兴地邀请你加入'+unit+'，担任'+title+'。',
  directions:'今天 08:50，请到'+(stock?'隔壁的湾畔律所':'会谈室')+'找'+d.mentor+'报到。',
  agenda:[['08:50','到会谈室报到'],[meeting,'接待来访者，核对材料'],['17:30','向带教提交初访记录']],
  welcome:'早，欢迎来实习！我是'+d.mentor+'。'+(stock?'下午周予宁会来谈谈工资的事。':'我们有一场初访。'),
  firstDay:'第一天实习',
  returnTo:'你已回复这封邮件。'+(stock?'隔壁律所的顾律师在等你。':'带教在会谈室等你。')
 }
};
window.BUNDLED_LESSON=window.LESSON;
