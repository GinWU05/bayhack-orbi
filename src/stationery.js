// Morning offer, time ruler and the four chapters of the evening letter.
window.Stationery=(()=>{
 const U=RotationUI,R=RotationCore,{e,para,btn,primary,bar}=U;
 const {cases}=ROTATION_TEXT;
 function envelope(label){
  return '<div class="envelope" aria-hidden="true"><div class="pocket"><div class="flap"></div>'+
   '<div class="folded"><b>湾 畔</b><span>'+e(label)+'</span></div><div class="fold"></div>'+
   '<div class="wax">湾</div></div></div>'
 }
 const crest='<img class="crest" alt="" src="'+OrbiLooks.art.envelope+'">';
 function offer(){
  return envelope('实习录用信')+
   '<div class="offerPage"><div class="letterHead">'+crest+'<div><b>湾畔律所</b><small>实 习 录 用 通 知　/　OFFER</small></div></div>'+
   '<h2>欢迎加入我们！</h2>'+
   para('窗边的工位留给你了。带上钥匙，待会儿见！')+
   '<div class="appointment"><time>08:50</time><span>会谈室报到<small>出门向右，找橙色雨棚</small></span><i aria-hidden="true">湾畔律所<br>已录用</i></div>'+
   btn('intro','开场小记','under introLink')+'</div>'+
   bar(btn('put','放下手机'),primary('depart','接受，去上班'))
 }
 function timeline(s){
  const kind=s.track||s.clockTrack||'M';
  const ids=['morning','desk',...(kind==='M'?['brief']:[]),...R.order({track:kind}),'leave','night','reflect'];
  const current=({mail:'morning',outbound:'desk',homebound:'leave',journal:'reflect'})[s.stage]||
   (s.stage==='play'?s.mode==='brief'&&s.track==='M'?'brief':s.id:s.stage);
  return '<div class="timeList">'+ids.map(id=>{
   const target=ROTATION.scenes[id]?{...s,track:kind,mode:'task',stage:'play',id}:R.seek(s,kind,id);
   const time=U.time(target),day=ROTATION.scenes[id]?.day||'',title=id==='brief'?'前往未来矩阵':U.title(target),label=day+' '+time+' '+title;
   return '<button type="button" data-action="seek:'+kind+':'+id+'" title="'+e(label)+'" aria-label="'+e(label)+'" '+
    (id===current?'aria-current="time"':'')+'><i></i><time data-scene="'+e(title)+'">'+e(time)+'</time></button>'
  }).join('')+'</div>'
 }
 // One scale per chart. On the skills page radius means observed scenes, never a rating.
 function point(i,r){
  const angle=Math.PI*2*i/5;
  return [200+Math.sin(angle)*r,166-Math.cos(angle)*r]
 }
 function chart(items,active=''){
  const skills=!!active,limit=skills?Math.max(1,...items.map(x=>x.examples.length)):1;
  const values=items.map(x=>skills?x.examples.length/limit:x.value==null?0:.25+.75*x.value);
  const focus=skills?items.map((x,i)=>{
   if(!values[i])return '';
   const [cx,cy]=point(i,104*values[i]);
   return '<i data-mark="'+x.id+'" class="inkRing'+(x.id===active?' selected':'')+'" style="left:'+cx/4+'%;top:'+cy/3.2+'%"></i>'
  }).join(''):'';
  const buttons=items.map((x,i)=>{
   const [cx,cy]=point(i,i===1||i===4?154:143),attr=skills?'data-power="'+x.id+'" aria-pressed="'+(x.id===active)+'" aria-controls="power-'+x.id+'"':'data-trait="'+x.id+'"';
   const hint=skills?(x.examples.length?x.examples.length+' 个场景':'待体验'):x.lean;
   return '<button type="button" '+attr+' style="left:'+cx/4+'%;top:'+cy/3.2+'%">'+
    '<b>'+e(x.name)+'</b><span>'+e(hint)+'</span></button>'
  }).join('');
  return '<figure class="radar'+(skills?' barList':'')+'"><div class="compass" role="group" aria-label="'+(skills?'选择能力，查看经历':'工作偏好')+'">'+
   '<canvas class="rings" aria-hidden="true"></canvas><div class="chartInk" aria-hidden="true">'+
   '<canvas class="trace" data-values="'+values.join(',')+'"></canvas>'+focus+'</div>'+
   buttons+'</div><figcaption>'+(skills?'离中心越远，记录到的场景越多。次数不代表能力高低。':'点击工作偏好，回看相关经历')+'</figcaption></figure>'
 }
 function drawCharts(root){
  for(const graph of root.querySelectorAll('.compass')){
   function layer(name){
    const canvas=graph.querySelector(name);canvas.width=1200;canvas.height=960;
    const ctx=canvas.getContext('2d');ctx.scale(3,3);ctx.lineJoin='round';return ctx
   }
   const grid=layer('.rings'),trace=layer('.trace');
   const values=graph.querySelector('.trace').dataset.values.split(',').map(Number);
   function polygon(ctx,radii){
    ctx.beginPath();radii.forEach((r,i)=>ctx.lineTo(...point(i,r)));ctx.closePath();ctx.fill();ctx.stroke()
   }
   grid.strokeStyle='#856e5a9c';grid.lineWidth=.85;grid.fillStyle='#8870570c';
   for(const r of [104,78,52,26])polygon(grid,Array(5).fill(r));
   grid.setLineDash([2,3]);
   values.forEach((_,i)=>{grid.beginPath();grid.moveTo(200,166);grid.lineTo(...point(i,104));grid.stroke()});
   const tint=trace.createLinearGradient(156,77,224,259);
   tint.addColorStop(0,'#a97469a8');tint.addColorStop(1,'#894256a8');
   trace.fillStyle=tint;trace.strokeStyle='#802c37';trace.lineWidth=2.3;
   polygon(trace,values.map(x=>104*x));
   trace.lineWidth=2.5;trace.fillStyle='#6e202d';trace.strokeStyle='#faf0de';
   values.forEach((x,i)=>{
    if(!x)return;
    trace.beginPath();trace.arc(...point(i,104*x),5.4,0,2*Math.PI);trace.fill();trace.stroke()
   })
  }
 }
 function powers(a){
  const active=(a.axes.find(x=>x.examples.length)||a.axes[0]).id;
  const notes=a.axes.map(x=>'<article class="powerNote" id="power-'+x.id+'" '+(x.id===active?'':'hidden')+'>'+
   '<div class="powerIntro"><h3>'+e(x.name)+'</h3><span>'+e(x.learn)+'</span><small>'+e(x.tag)+'</small></div>'+
   para(x.meaning+x.impact,'powerMeaning')+
   (x.tag==='行动线索'?'':para(x.message,'fine'))+
   '<div class="powerEvidence">'+x.examples.map((v,i)=>'<details'+(i?'':' open')+'><summary>'+e(v.scene)+'</summary>'+
    '<dl><dt>当时的选择</dt><dd>'+e(v.choice)+'</dd>'+
    (v.effect?'<dt>带来的影响</dt><dd>'+e(v.effect)+'</dd>':'')+
    (v.feelings.length?'<dt>你的感受</dt><dd>'+e(v.feelings.join('，'))+'</dd>':'')+
    (v.tags.length?'<dt>用到的能力</dt><dd>'+e(v.tags.join('、'))+'</dd>':'')+'</dl></details>').join('')+
   (x.personal?para('你说：“'+x.personal+'”','evidenceQuote'):'')+'</div>'+
   '<div class="powerNext"><b>下次试试</b>'+para(x.advice)+'</div></article>').join('');
  return '<div class="growthGrid"><div class="growthPlot">'+chart(a.axes,active)+'</div><div class="powerNotes" aria-live="polite">'+notes+'</div></div>'
 }
 const portraits={dispute:'art/orbi/pair/lawyer.webp',deal:'art/orbi/pair/legal.webp',
  mediation:'art/orbi/pair/listening.webp',business:'art/orbi/pair/compliance.webp',review:'art/orbi/pair/legal.webp',
  design:'art/orbi/pair/jobseeker.webp',tech:'art/orbi/pair/jobseeker.webp'};
 function pathCard(r,i){
  const reason=r.why.replace(/^([ML]0[1-8]) · /,(_,id)=>'在「'+ROTATION.scenes[id].short+'」中，你选择了');
  const source=reason===r.why?'':' title="手记原文：'+e(r.why)+'"';
  const art=portraits[r.id]||[portraits.deal,portraits.mediation,portraits.tech][i];
  return '<article><div class="pathHead"><div><span>'+e(r.label)+'</span><h3>'+e(r.name)+'</h3></div>'+
   '<img alt="" draggable="false" src="'+art+'"></div>'+para(r.do,'pathJob')+
   '<div class="pathWhy"'+source+'><b>你的线索</b>'+para(reason)+'</div>'+
   '<div class="workSample"><b>一小时体验</b>'+para(r.try)+'</div>'+
   '<details><summary>做完后，问问自己</summary><div class="pathBack">'+para(r.review)+
   para(r.unknown,'fine')+'</div></details></article>'
 }
 function report(m){
  const a=m.atlas,p=a.policy;
  const index=i=>String(i+1).padStart(2,'0');
  const pageNames=['本次发现','三条路径','能力足迹','给你的信'];
  const source=x=>'<a target="_blank" rel="noopener noreferrer" href="'+e(x.url)+'">'+e(x.source)+' · '+e(x.verifiedAt)+' ↗</a>';
  const resource=(label,body)=>'<div class="atlasSource"><b>'+label+'</b><div>'+body+'</div></div>';
  const revision=m.current?m.current.date+' · 第 '+m.version+' 版':m.group+'体验 · '+m.track;
  const evidence=a.possible.slice(0,3).map(x=>'<button type="button" data-trait="'+x.id+'"><b>'+e(x.title)+'</b>'+
   '<small>'+e(x.sample.scene+' · '+x.sample.choice)+'</small></button>').join('');
  const hasTraits=a.traits.filter(t=>t.value!=null).length>=3;
  const portrait=hasTraits?chart(a.traits):
   '<figure class="inkStamp"><img alt="" draggable="false" src="'+OrbiLooks.src+'">'+
   '<figcaption><b>'+e(m.outcome.title)+'</b>'+para(m.outcome.lines[0])+'</figcaption></figure>';
  const history='<details class="paperFacts"><summary>回看这次体验与感受</summary>'+
   '<div class="fieldNotes"><h3>'+e(m.outcome.title)+'</h3>'+m.outcome.lines.map(v=>para(v)).join('')+
   (m.decisions.length?'<ol>'+m.decisions.map(v=>'<li><b>'+e(v.scene)+'</b><span>'+e(v.choice)+
     (v.effect?'<small>'+e(v.effect)+'</small>':'')+'</span></li>').join('')+'</ol>':'')+
   (m.survey.length?'<h3>当时的感受</h3>'+m.survey.map(v=>para(v)).join(''):'')+
   '<h3>工作偏好</h3><div class="leanings">'+a.traits.map(t=>'<div><b>'+e(t.name)+'</b>'+e(t.lean)+
   (t.source?'<small>'+e(t.source)+'</small>':'')+'</div>').join('')+'</div></div></details>';
  const first='<div class="identity"><div><div class="folio">'+e(revision)+'<span>'+m.count+' 次决定</span></div>'+
   '<h2 id="reportTitle">'+(m.current?'这一次，你有了新发现':'你有不止一种可能')+'</h2>'+
   para(m.salut+'：','dear')+
   para(m.current?'你说：“'+PairNotes.cut(m.current.text,125)+'”':m.opening,'atlasLead')+
   para(m.current?PairNotes.cut(m.current.advice,118):m.insight)+
   '<div class="quickRead"><b>下一步</b>'+para(m.next)+'</div></div>'+portrait+'</div>'+
   (evidence?'<div class="possibleList">'+evidence+'</div>':'')+
   '<div class="paperCoda">'+history+btn('post-job-intel','查找心仪的岗位','findJob')+'</div>';
  const policy=p?resource('延伸阅读','<strong>'+e(p.title)+' · '+e(Pathways.jobs[p.route].short)+'</strong>'+
   para('建议学习：'+p.learn)+'<span>'+e(p.need.map(s=>s.learn).join('、'))+'</span> '+source(p)):'';
  const directions='<div class="pathTitle"><h2>三条路，不分先后</h2>'+
   para('挑一个方向，模拟一次它的日常工作。'+a.plans[0].limit)+'</div>'+
   (m.current?para('你给自己定下的下一步：'+m.next,'hintTape'):'')+
   '<div class="pathGrid">'+a.plans.map(pathCard).join('')+'</div>'+policy;
  const jobs=a.openings.length?resource('公开岗位资料',a.openings.map(job=>'<div class="jobLink"><strong>'+e(job.title)+'</strong>　'+
   source(job)+para('岗位涉及：'+job.need.map(x=>x.name).join('、'))+(job.learn?para(job.learn):'')+'</div>').join('')):'';
  const potential='<div class="pathTitle"><h2>我的能力足迹</h2>'+
   para('点选五边形旁的能力，看看你在什么情境下用过它，又带来了什么影响。')+'</div>'+powers(a)+jobs;
  const previous=m.visits.length?'<details class="paperFacts"><summary>回访记录 · '+(m.version>25?'最近 ':'')+m.visits.length+' 次</summary>'+
   m.visits.slice().reverse().map((v,i)=>'<article><b>第 '+(m.version-i)+' 版　·　'+e(v.date)+'</b>'+para(v.text)+para('小饼：'+v.advice)+para('下一步：'+v.action)+'</article>').join('')+'</details>':'';
  const wish='<div class="postscript"><div class="letterBody"><h2>还有无限种可能</h2>'+
   para(m.salut+'：','greeting')+m.note.map(x=>para(x)).join('')+
   para('小饼　于湾畔','signature')+'</div><div class="stampPet"><img alt="" data-avatar><span>湾 畔　·　来 信</span></div></div>'+
   previous+'<div class="afterLetter">'+btn('post-eigenflux','让 EigenFlux 继续找机会','letterFollow')+
   btn('post-job-intel','查找心仪的岗位','findJob')+'</div>';
  return '<article class="reportPage atlas"><header><div class="letterHead"><i class="reportSeal" aria-hidden="true"></i><div><b>职业探索报告单</b><small>小饼的来信 · 第 '+m.version+' 版</small></div></div>'+
   '<nav class="atlasNav" aria-label="职业报告章节"><i></i>'+pageNames.map((n,i)=>'<button type="button" data-sheet="'+i+'" aria-pressed="'+(i===0)+'"><span>'+index(i)+'</span>'+n+'</button>').join('')+'</nav>'+
   btn('post-close',m.archive?'回到首页　×':'回到手记　×','backNote')+'</header>'+
   '<div class="sheetScroll" tabindex="0">'+[first,directions,potential,wish].map((p,i)=>'<section class="atlasPanel" aria-label="'+pageNames[i]+'"'+(i?' hidden':'')+'>'+p+'</section>').join('')+'</div>'+
   '<footer><div class="pairEntry">'+btn('post-visit','和小饼聊聊 · 更新报告','visitLink')+'</div>'+
   '<details class="letterMore"><summary>更多 ▾</summary><div class="letterMoreMenu">'+
   '<button type="button" class="moreItem holdReport" data-store-letter>保存到本机，日后继续</button>'+
   (m.archive?'':btn('post-talk','解读报告','moreItem')+btn('post-replay','重播短片','moreItem'))+
   btn('post-download','下载 TXT','moreItem')+'</div></details>'+
   '<div class="sheetPager"><button type="button" class="prevSheet" data-flip="-1" disabled>上一页</button><button type="button" class="primary" data-flip="1"><span>下一页　→</span><span>读完了</span></button></div></footer></article>'
 }
 return {envelope,offer,timeline,report,drawCharts}
})();
