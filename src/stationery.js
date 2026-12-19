// The stamped envelope is shared by the morning offer and the sunset reply.
window.Stationery=(()=>{
 const U=RotationUI,R=RotationCore,{e,para,btn,primary,bar}=U;
 const {cases}=ROTATION_TEXT;
 function envelope(label){
  return '<div class="envelope" aria-hidden="true"><div class="pocket"><div class="flap"></div>'+
   '<div class="folded"><b>湾 畔</b><span>'+e(label)+'</span></div><div class="fold"></div>'+
   '<div class="wax">湾</div></div></div>'
 }
 const crest='<svg class="crest" aria-hidden="true" viewBox="0 0 70 56"><path d="M3 42Q14 35 27 42T50 42T68 42M3 51Q14 44 27 51T50 51T68 51M33 6v29H11Q27 23 33 6ZM40 14v21h19Q50 24 40 14Z"/></svg>';
 function offer(){
  return envelope('实习录用信')+
   '<div class="offerPage"><div class="letterHead">'+crest+'<div><b>湾畔律所</b><small>实 习 录 用 通 知　/　OFFER</small></div></div>'+
   '<h2>欢迎加入我们！</h2>'+
   para('亲爱的新同事：')+
   para('今天，窗边的工位留给你。带上钥匙来报到吧。你可以跟着律师见客户，也可以去探访一家机器人公司。')+
   '<div class="appointment"><time>08:50</time><span>会谈室报到<small>出门向右，找橙色雨棚</small></span><i aria-hidden="true">湾畔律所<br>已录用</i></div>'+
   btn('intro','和小饼留一份开场小记 · 可选','under introLink')+'</div>'+
   bar(btn('put','放下手机'),primary('depart','接受，去上班'))
 }
 function checkin(s){
  if(!s.path.length)return para('点左上角时间线，先挑一幕体验；也可以直接看看职业方向。','fine');
  return para('挑一件亲手做过的事，再点一下感受。两行可以选不同的事，留空也没关系。','fine')+
   [['will','还想再做一次吗？','不想','很想'],['cost','哪一刻最耗精力？','轻松','很累']].map(([key,title,min,max])=>{
    const row=s.checkin[key];
    const chosen=row?.id||s.path.find(x=>x.answer[key])?.id||'';
    const options=s.path.map(r=>'<option value="'+r.id+'" '+(r.id===chosen?'selected':'')+'>'+e(cases[r.id].title)+'</option>').join('');
    const ratings=[1,2,3,4,5].map(n=>btn('feel:'+key+':'+n,n,'mood','aria-pressed="'+(row?.value===n)+'" aria-label="'+title+' '+n+'"')).join('');
    return '<section class="sense" data-feel="'+key+'"><label>'+title+'<select name="feel:'+key+'"><option value="">选择一幕…</option>'+options+'</select></label>'+
     '<div><small>'+min+'</small>'+ratings+'<small>'+max+'</small></div></section>'
   }).join('')
 }
 function timeline(s,kind,undo){
  const same=kind===R.route(s),routeNames={Q:'非诉 · 6 幕',M:'非诉 · 完整版',L:'诉讼 · 跨周'};
  const list=kind==='Q'?ROTATION.compact:Object.keys(ROTATION.scenes).filter(k=>k[0]===kind).sort();
  const tabs=Object.entries(routeNames).map(([key,title])=>btn('timeline:'+key,title,'tab','aria-pressed="'+(kind===key)+'"')).join('');
  let out='<h2 id="bookTitle">跳到哪个时刻？</h2>'+para('选择时间点，会一起切换场景和任务。同事会把前情交接给你。','fine')+
   '<div class="timeTabs">'+tabs+'</div><div class="timeList">';
  function line(id,desc,label=''){
   const target=R.seek(s,kind,id),seen=same&&s.path.some(r=>r.id===id);
   const here=(same||!target.track)&&target.stage===s.stage&&target.id===s.id&&!s.walk;
   const text=desc||cases[id].title,when=label||R.scene(target)?.day;
   const time=U.time(target);
   out+='<button type="button" data-action="seek:'+kind+':'+id+'" '+(here?'aria-current="step"':'')+'><time>'+e(time)+'</time><i></i><span>'+e(text)+'</span><small>'+e(here?'现在':seen?'已体验':when)+'</small></button>'
  }
  line('morning','在家收 Offer','早晨');line('desk','到律所选组','报到');
  for(const id of list){
   if(id==='L18'){
    line('leave','收拾卷宗回家','回访日');
    line('night','在家接到六段语音','回访日');
    continue
   }
   line(id,null,id==='L12'?'调解支线':id==='L13'?'开庭支线':null)
  }
  if(kind!=='L'){line('leave','收工回家','律所');line('night','下班后收到消息','家里')}
  line('reflect','小饼快问与片尾',kind==='L'?'后续回访':'睡前');
  return out+'</div>'+bar(btn('time-edge','看晚间与片尾 ↓','under timeEdge'),
   undo?btn('undo-time','撤销上次跳转'):'',primary('close','回到现场'))
 }
 function confirmation(s,target){
  const lost=R.submitted(s).length-target.path.length;
  return '<h2 id="bookTitle">前往 '+e(U.time(target))+' · '+e(U.title(target))+'？</h2>'+
   para((lost?'这次会移除当前路线中 '+lost+' 条后续记录。':'')+
    '当前现场会留在撤销点。下次跳转、刷新或重新开始前，可在时间线撤销。')+
   (target.gaps.length?para('同事会交接前情，小饼记下你接手后的选择。','fine'):'')+
   bar(btn('timeline:'+R.route(target),'再选时间'),primary('confirm-time','确认跳转'))
 }
 function report(m){
  const parts=m.sections.map(({title,lines})=>{
   const divide=line=>{
    const [head,...tail]=line.split('｜');
    return tail.length?'<p><b>'+e(head)+'</b>'+e(tail.join('｜'))+'</p>':para(head)
   };
   if(title==='三条可以试试的路')return '<h3>'+title+'</h3><div class="pathGrid">'+m.routes.map((r,i)=>
    '<article><span>'+r.tag+'</span><h4>'+e(r.title)+'</h4>'+para(r.hook)+para(r.scene)+
    '<details><summary>工作节奏与小实验</summary>'+para(r.cost)+para(r.unknown,'fine')+para(r.try,'try')+'</details></article>').join('')+'</div>';
   const key=title==='今天的几个瞬间';
   return '<details class="leaf" '+(key?'open':'')+'><summary>'+e(title)+'</summary>'+lines.map(divide).join('')+'</details>'
  }).join('');
  return '<article class="reportPage"><header><div class="letterHead">'+crest+'<div><b>小饼的来信</b><small>湾 畔　/　职 业 探 索 手 记</small></div></div>'+
   btn('post-close','回到手记　×','backNote')+'</header>'+
   '<div class="sheetScroll" tabindex="0">'+para(m.salut+'：','dear')+'<h2 id="reportTitle">'+e(m.heading)+'</h2>'+para(m.opening)+para(m.next,'nextIdea')+
   parts+para('—— 小饼，写在湾畔','signature')+
   '</div>'+
   '<footer>'+btn('post-replay','重播短片','under')+btn('post-talk','问小饼','under')+btn('post-download','下载来信 TXT','quiet')+primary('post-close','读完了')+'</footer></article>'
 }
 return {envelope,offer,checkin,timeline,confirmation,report}
})();
