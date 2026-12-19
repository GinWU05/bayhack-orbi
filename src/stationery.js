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
 function radar(traits){
  const point=(i,r)=>{
   const angle=Math.PI*2*i/traits.length;
   return [200+Math.sin(angle)*r,158-Math.cos(angle)*r].map(n=>Math.round(n*10)/10)
  };
  const shape=radius=>traits.map((x,i)=>point(i,radius(x))).join(' ');
  const reach=x=>x.value==null?0:25+75*x.value;
  const spokes=traits.map((x,i)=>'<path d="M200 158L'+point(i,100)+'"/>').join('');
  const dots=traits.map((x,i)=>{
   const [cx,cy]=point(i,reach(x));
   return x.value==null?'':'<circle cx="'+cx+'" cy="'+cy+'" r="4.7"/>'
  }).join('');
  const labels=traits.map((x,i)=>{
   const [cx,cy]=point(i,142);
   return '<button type="button" data-trait="'+x.id+'" style="left:'+cx/4+'%;top:'+cy/3.04+'%" '+
    'aria-label="'+e(x.name+'，'+x.lean+'，查看'+x.power)+'"><b>'+e(x.name)+'</b><span>'+e(x.lean)+'</span></button>'
  }).join('');
  return '<figure class="radar"><div class="compass"><svg viewBox="0 0 400 304" aria-hidden="true">'+
   '<defs><linearGradient id="styleTint" x2=".4" y2="1"><stop stop-color="#ffbe54"/><stop offset="1" stop-color="#3fbca4"/></linearGradient></defs>'+
   [100,75,50,25].map(r=>'<polygon class="ring" points="'+shape(()=>r)+'"/>').join('')+
   spokes+'<polygon class="trace" points="'+shape(reach)+'"/>'+dots+'</svg>'+labels+'</div>'+
   '<figcaption>工作偏好，不是得分　·　点维度看记录</figcaption></figure>'
 }
 function powers(a){
  const active=(a.axes.find(x=>x.examples.length)||a.axes[0]).id;
  const rows=a.axes.map(x=>'<button type="button" data-power="'+x.id+'" aria-pressed="'+(x.id===active)+'" aria-controls="power-'+x.id+'">'+
   '<b>'+e(x.name)+'</b><span>'+e(x.examples.map(v=>v.id).join(' · '))+'</span><small>'+e(x.tag)+'</small></button>').join('');
  const notes=a.axes.map(x=>'<article class="powerNote" id="power-'+x.id+'" '+(x.id===active?'':'hidden')+'>'+
   '<div><h3>'+e(x.name)+'</h3><span>'+e(x.learn)+'</span></div>'+para(x.message)+
   x.examples.map(v=>'<details><summary>'+e(v.id+'　'+v.scene)+'</summary>'+
    para(v.choice)+para(v.effect,'fine')+para(v.feelings.join('　'),'fine')+para(v.tags.join(' · '),'fine')+'</details>').join('')+
   (x.personal?para('你说：“'+x.personal+'”','evidenceQuote'):'')+para('试试看：'+x.advice,'hintTape')+'</article>').join('');
  return '<div class="growthGrid"><div class="barList" role="group" aria-label="职场五力">'+rows+
   '</div><div class="powerNotes" aria-live="polite">'+notes+'</div></div>'
 }
 function report(m){
  const a=m.atlas,p=a.policy;
  const index=i=>String(i+1).padStart(2,'0');
  const pageNames=['本次发现','三条路径','五力记录','给你的信'];
  const source=x=>'<a target="_blank" rel="noopener noreferrer" href="'+e(x.url)+'">'+e(x.source)+' · '+e(x.verifiedAt)+' ↗</a>';
  const resource=(label,body)=>'<div class="atlasSource"><b>'+label+'</b><div>'+body+'</div></div>';
  const revision=m.current?'第 '+m.version+' 版 · '+m.current.date:'第 1 版 · '+m.group+'体验';
  const evidence=a.possible.slice(0,3).map(x=>'<button data-trait="'+x.id+'"><b>'+e(x.title)+'</b>'+
   '<small>'+e(x.sample.id+' · '+x.sample.choice)+'</small></button>').join('');
  const portrait=a.traits.filter(t=>t.value!=null).length>=3?radar(a.traits):
   '<figure class="inkStamp"><img alt="" src="'+OrbiLooks.src+'"><figcaption>湾 畔　/　'+e(m.track)+'</figcaption></figure>';
  const first='<div class="identity"><div>'+para(m.salut+'：','dear')+
   '<div class="folio">'+e(revision)+'<span>'+m.count+' 次决定</span></div>'+
   '<h2 id="reportTitle">'+(m.current?'这一次，你有了新发现':'你有不止一种可能')+'</h2>'+
   para(m.current?'你说：“'+PairNotes.cut(m.current.text,125)+'”':m.opening,'atlasLead')+
   para(m.current?PairNotes.cut(m.current.advice,118):m.insight)+
   '<dl class="quickRead"><dt>下一步</dt><dd>'+e(m.next)+'</dd></dl></div>'+portrait+'</div>'+
   (evidence?'<div class="possibleList">'+evidence+'</div>':'')+
   '<details class="paperFacts"><summary>回看这次体验与感受</summary>'+para(m.outcome.title)+
   [...m.outcome.lines,...m.survey].map(v=>para(v)).join('')+
   m.decisions.map(v=>para(v.id+'　'+v.scene+' · '+v.choice+(v.tags?'　 /　'+v.tags:''),'fine')).join('')+
   para(a.traits.map(t=>t.name+'：'+t.lean).join('　'),'fine')+'</details>'+
   '<div class="ji-entry">'+para('看完这份手记后，你可以主动输入城市、方向或实习/校招偏好，由小饼启动公开岗位检索并生成可下载的 .md 报告。','fine')+
   bar(primary('post-job-intel','查找心仪岗位'))+'</div>';
  const policy=p?resource('延伸阅读','<strong>'+e(p.title)+' · '+e(Pathways.jobs[p.route].short)+'</strong>'+
   para('建议学习：'+p.learn)+'<span>'+e(p.need.map(s=>s.learn).join('、'))+'</span> '+source(p)):'';
  const directions='<div class="folio">02　/　职业地图</div><h2>三条路，不分先后</h2>'+
   (m.current?para('你给自己定下的下一步：'+m.next,'hintTape'):'')+
   '<div class="pathGrid">'+a.plans.map((r,i)=>'<article><span>'+index(i)+'　'+e(r.label)+'</span><h3>'+e(r.name)+'</h3>'+
   para(r.do)+para('线索：'+r.why,'pathWhy')+'<details><summary>把它试一小时</summary>'+
   [['还不知道',r.unknown],['投入上限',r.limit],['可以先试',r.try],['再想一想',r.review]].map(([k,v])=>'<p><b>'+k+'</b>　'+e(v)+'</p>').join('')+'</details></article>').join('')+'</div>'+policy;
  const jobs=a.openings.length?resource('公开岗位资料',a.openings.map(job=>'<div class="jobLink"><strong>'+e(job.title)+'</strong>　'+
   source(job)+para('岗位涉及：'+job.need.map(x=>x.name).join('、'))+(job.learn?para(job.learn):'')+'</div>').join('')):'';
  const potential='<div class="folio">03　/　行动与体感</div><h2>五种能力，回到现场去看</h2>'+
   para('点选能力，再展开对应场景，回看你做了什么、发生了什么。这里只记线索，不打分或排名。','fine')+powers(a)+jobs;
  const previous=m.visits.length?'<details class="paperFacts"><summary>回访记录 · '+(m.version>25?'最近 ':'')+m.visits.length+' 次</summary>'+
   m.visits.slice().reverse().map((v,i)=>'<article><b>第 '+(m.version-i)+' 版　·　'+e(v.date)+'</b>'+para(v.text)+para('小饼：'+v.advice)+para('下一步：'+v.action)+'</article>').join('')+'</details>':'';
  const wish='<div class="postscript"><div><h2>还有无限种可能</h2>'+
   para(m.salut+'：')+m.note.map(x=>para(x)).join('')+
   para('小饼　于湾畔','signature')+'</div><div class="stampPet"><img alt="" data-avatar><span>湾 畔　·　来 信</span></div></div>'+
   '<div class="ji-entry ef-entry">'+para('关掉页面后，也可以让 EigenFlux 帮你生成 Agent 描述与机会广播，持续寻找贴合你偏好的实习、校招与探索机会。','fine')+
   bar(primary('post-eigenflux','让 EigenFlux 继续找'))+'</div>'+previous;
  return '<article class="reportPage atlas"><header><div class="letterHead">'+crest+'<div><b>小饼的来信</b><small>职业探索手记</small></div></div>'+
   '<nav class="atlasNav" aria-label="职业报告章节"><i></i>'+pageNames.map((n,i)=>'<button type="button" data-sheet="'+i+'" aria-pressed="'+(i===0)+'"><span>'+index(i)+'</span>'+n+'</button>').join('')+'</nav>'+
   btn('post-close',m.archive?'回到首页　×':'回到手记　×','backNote')+'</header>'+
   '<div class="sheetScroll" tabindex="0">'+[first,directions,potential,wish].map((p,i)=>'<section class="atlasPanel" aria-label="'+pageNames[i]+'"'+(i?' hidden':'')+'>'+p+'</section>').join('')+'</div>'+
   '<footer><div class="pairEntry">'+btn('post-visit','和小饼聊聊 · 更新报告','visitLink')+'</div>'+
   '<details class="letterMore"><summary>更多 ▾</summary><div class="letterMoreMenu">'+
   '<button type="button" class="moreItem holdReport" data-store-letter>保存到本机，日后继续</button>'+
   (m.archive?'':btn('post-talk','解读报告','moreItem')+btn('post-replay','重播短片','moreItem'))+
   btn('post-download','下载 TXT','moreItem')+'</div></details>'+
   '<div class="sheetPager"><button type="button" class="prevSheet" data-flip="-1" disabled>上一页</button><button type="button" class="primary" data-flip="1">下一页　→</button></div></footer></article>'
 }
 return {envelope,offer,timeline,report}
})();
