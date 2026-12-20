// One modal, four views. Presentation only; source selection and checks stay on the service.
'use strict';
window.orbiJobIntel=(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const base=location.protocol==='file:'?'http://127.0.0.1:8000':location.origin;
 const motion=()=>!document.body.classList.contains('still');
 const curve='cubic-bezier(.2,.76,.24,1)';
 const xButton='<button type="button" aria-label="关闭" class="ji-dismiss" data-ji="close">×</button>';
 const avatar='<img src="art/orbi/pair/jobseeker.webp" alt="" draggable="false">';
 function href(value){
  try{
   const u=new URL(value);
   return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:''
  }catch{return ''}
 }
 // Some official URLs represent dozens of branches. The title stays singular;
 // no employer or city is lost in the compact view.
 const clean=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
 const unique=items=>[...new Set(items.map(clean).filter(Boolean))];
 const split=v=>unique((typeof v==='string'?v:'').split(/[\/／|｜;；\n]+/));
 const printable=v=>clean(v).replace(/\s*[\/／|｜]+\s*/g,'、');
 function geography(r){
  const inText=clean(r.evidence_excerpt).match(/(?:工作地点|实习地点|工作城市|工作地)\s*[:：]\s*([\u4e00-\u9fff、/／·]{2,28})(?=$|[;；。！,，\s])/);
  const raw=clean(r.location_text)||inText?.[1]||'';
  const sites=unique(raw.split(/[、,，;；/／|｜]/)).filter(x=>!['未标注','未限定','未知','待定','不限'].includes(x));
  if(sites.length)return {label:'工作地',list:sites};
  // Registry coverage is not the address of a job.
  const regions=Array.isArray(r.regions)?r.regions:[];
  const cities=unique(regions.map(v=>clean(v?.city)||clean(v?.province))).filter(v=>!['全国','未限定','未标注'].includes(v));
  return {label:'来源地区',list:cities}
 }
 function row(r,i){
  const url=href(r.url)||href(r.application_url);
  const names=split(r.employer),sources=split(clean(r.source_name).replace(/\s*[-—–｜|]\s*招聘$/,''));
  const official=['employer_official','industry_association','government','university_official'].includes(r.source_type);
  const isIndex=r.record_type==='recruitment_page';
  const title=printable(r.display_title||r.title);
  const org=(names.length>1&&r.source_type==='employer_official'&&sources[0])||names[0]||sources[0]||title||'公开招聘';
  const secondary=sources.filter(n=>n!==org&&!names.includes(n));
  const source=names.length&&r.source_type!=='employer_official'?secondary.shift():'';
  const other=unique([...names.filter(n=>n!==org),...secondary]);
  const date=clean(r.published_at).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const job=!isIndex&&title!==org?title:'';
  const type=printable(r.employment_type);
  const badge=isIndex&&type?'<span class="ji-kind">'+esc(type)+'</span>':'';
  const info=unique([job,source,!isIndex&&type,date?date+' 发布':'']);
  const {list,label}=geography(r);
  const more=other.length||list.length>3;
  const detailsId='ji-places-'+i;
  const item=more?'<button type="button" class="ji-expand" data-ji="expand" aria-controls="'+detailsId+'" aria-expanded="false">'+
   (other.length?(org.includes('律师事务所')?'分所信息':'机构详情'):'全部地区')+'<i>⌄</i></button>':'';
  const cities=list.slice(0,list.length>3?2:3).map(printable).join('、');
  const count=list.length>3?'<span class="ji-count-places">等 '+list.length+' 地</span>':'';
  const place=list.length?'<small'+(label==='工作地'?' class="ji-explicit"':'')+'>'+label+'</small><span>'+esc(cities)+count+'</span>':'<span>见原文</span>';
  const extra=more?'<div class="ji-extra" id="'+detailsId+'" inert><div><dl>'+
   (other.length?'<dt>相关机构</dt><dd class="ji-firms">'+other.map(n=>'<span>'+esc(n)+'</span>').join('')+'</dd>':'')+
   (list.length>3?'<dt>'+label+'</dt><dd>'+list.map(n=>'<span>'+esc(printable(n))+'</span>').join('')+'</dd>':'')+
   '</dl></div></div>':'';
  const link=url?'<a class="ji-origin" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(org+'，'+(job?job+'，':'')+'打开原文')+'">'+
    (official?'打开官方原文':'打开原文')+' <i>↗</i></a>':'<span class="ji-nolink">暂无原文</span>';
  return '<article class="ji-record"><div class="ji-row">'+
   '<span class="ji-index">'+String(i+1).padStart(2,'0')+'</span>'+
   '<div class="ji-source"><div><b>'+esc(org)+'</b>'+badge+item+'</div>'+
    (info.length?'<small>'+info.map(v=>'<span>'+esc(v)+'</span>').join('')+'</small>':'')+'</div>'+
   '<div class="ji-base">'+place+'</div>'+link+'</div>'+extra+'</article>'
 }
 function summaryLine(records,summary){
  const pages=records.filter(r=>r.record_type==='recruitment_page').length;
  const notices=records.length-pages;
  const entries=[];
  if(notices)entries.push(notices+' 条招聘信息');
  if(pages)entries.push(pages+' 个招聘主页');
  const {probed_count:count,probe_pass:passed}=summary||{};
  const checked=Number.isInteger(count)&&Number.isInteger(passed)&&count>0&&passed>=0&&passed<=count;
  if(checked)entries.push('已核查 '+count+' 个来源，其中 '+passed+' 个通过');
  return entries.length?'<div class="ji-count">'+entries.map(t=>'<span>'+t+'</span>').join('')+'</div>':''
 }
 function open(options={}){
  const dialog=document.getElementById('logbook');
  if(!dialog||dialog.open)return;
  let prompt=options.query||'',limit=options.limit||10,records=options.records,summary=options.summary;
  let active=null,request=null,closing=false,resultsTop=0;
  const life=new AbortController();
  const mask=document.createElement('div');
  mask.className='ji-mask';
  dialog.replaceChildren(mask);
  dialog.classList.add('jobFlow');
  const listen=(type,callback)=>dialog.addEventListener(type,callback,{signal:life.signal});
  function clear(){
   request?.abort();life.abort();
   dialog.classList.remove('jobFlow');
   delete dialog.dataset.jobs;
   for(const el of dialog.querySelectorAll('.ji-screen,.ji-mask'))el.remove()
  }
  function finish(next){
   if(closing)return;
   closing=true;request?.abort();
   // Fade the letter beneath the scrim, without flashing it on the way to the phone.
   next?.();
   const done=()=>{if(life.signal.aborted)return;dialog.close();clear()};
   if(!motion())return done();
   active.inert=true;
   active.animate([{opacity:getComputedStyle(active).opacity,transform:getComputedStyle(active).transform},{opacity:0,transform:'translateY(16px) scale(.965)'}],
    {duration:310,easing:curve,fill:'forwards'});
   mask.animate([{opacity:getComputedStyle(mask).opacity},{opacity:0}],{duration:next?560:390,easing:'ease-in-out',fill:'forwards'}).onfinish=done
  }
  function screen(view,html,back=false){
   const old=active;
   const sign=back?-1:1;
   if(old){
    old.inert=true;old.setAttribute('aria-hidden','true');
    old.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
    if(!motion())old.remove();
    else old.animate([{opacity:getComputedStyle(old).opacity,transform:getComputedStyle(old).transform},
     {opacity:0,transform:`translateX(${-sign*30}px) scale(.965)`}],{duration:310,easing:curve,fill:'forwards'}).onfinish=()=>old.remove()
   }
   dialog.dataset.jobs=view;
   active=document.createElement('section');
   active.className='ji-screen ji-'+view;
   active.tabIndex=-1;active.innerHTML=html;
   dialog.append(active);
   if(!dialog.open)dialog.showModal();
   if(motion())active.animate([
    {opacity:0,transform:old?`translateX(${sign*38}px) scale(.975)`:'translateY(22px) scale(.94)'},
    {opacity:1,transform:'none'}],{duration:old?460:520,easing:curve});
   (active.querySelector('textarea')||active).focus({preventScroll:true});
   return active
  }
  function form(error='',back=false){
   const hint='你想找什么样的机会？\n比如：我读大三，想在深圳找律所诉讼实习，每周能到岗 4 天，连续实习 3 个月。也可以写下你想做的工作。';
   const page=screen('query',`${xButton}
    <div class="ji-heading">${avatar}<h2 id="bookTitle">查找心仪的就职机会</h2></div>
    <form id="jiForm">
     <textarea id="jiPrompt" class="ji-prompt" name="prompt" aria-label="你想找什么样的机会？" rows="4" maxlength="500" required placeholder="${esc(hint)}">${esc(prompt)}</textarea>
     ${error?`<p class="ji-error" role="alert">${esc(error)}</p>`:''}
     <div class="ji-line">
      <label>探索来源上限<select id="jiMaxSources" class="ji-limit">${[6,10,16].map(n=>`<option value="${n}" ${n===limit?'selected':''}>${n} 个</option>`).join('')}</select></label>
      <button type="submit" class="ji-go">搜索来源 <i>→</i></button>
     </div>
    </form>`,back);
   const input=page.querySelector('textarea');
   input.oninput=()=>input.setCustomValidity('');
   page.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    if(page!==active||request||closing)return;
    prompt=input.value.trim();
    limit=Number(page.querySelector('select').value);
    if(prompt.length<2){input.setCustomValidity('请再写一点，比如想去的城市或岗位。');input.reportValidity();return}
    search()
   }
  }
  function results(back=false){
   const page=screen('results',`${xButton}
    <div class="ji-heading">${avatar}<div><h2 id="bookTitle">求职情报</h2>${summaryLine(records,summary)}</div></div>
    ${records.length?`<div class="ji-columns"><span>招聘单位与岗位</span><span>地点</span><span>查看详情</span></div>
     <div class="ji-rows" tabindex="0" aria-label="招聘来源">${records.map(row).join('')}</div>`:
     '<p class="ji-none">暂时没找到合适的机会，换个城市或岗位试试。</p>'}
    <div class="ji-line">
     <button class="ji-back" data-ji="phone"><i>←</i> ${options.onPhone?'返回手机':'返回来信'}</button>
     <button class="ji-follow" data-ji="eigenflux">用 EigenFlux 持续关注</button>
     <button class="ji-go" data-ji="new-search">调整提示词重搜 <i>→</i></button>
    </div>`,back);
   const list=page.querySelector('.ji-rows');
   if(list&&back)list.scrollTop=resultsTop
  }
  async function search(){
   const task=new AbortController();request=task;
   const loading=screen('waiting',`<div role="status" aria-live="polite">
     <h2 id="bookTitle">小饼正在找机会<span class="ji-dots" aria-hidden="true">…</span></h2>
     <p>从你在模拟中喜欢的工作出发，寻找现实中可以申请的岗位。</p></div>
     <div class="ji-biscuit" aria-hidden="true"><img src="art/orbi/pair/idle.webp" alt=""></div>
     <p class="ji-proof">我们自建的招聘数据库收录了<b>中国公共招聘网、中国国家人才网</b>和律所官网。<br>每次检索，我们都用自研工具逐一复查原文链接，过滤失效页面，核对已标注的发布日期。</p>
     <button type="button" data-ji="cancel">取消搜索</button>`);
   window.animateJobBiscuit(loading.querySelector('.ji-biscuit'),task.signal);
   const timer=setTimeout(()=>task.abort('timeout'),180000);
   try{
    const response=await fetch(base+'/api/job-intel/search',{
     method:'POST',headers:{'Content-Type':'application/json'},signal:task.signal,
     body:JSON.stringify({prompt,career_context:options.careerContext||'',max_sources:limit,
      max_details_per_source:8,include_national:true})
    });
    const data=await response.json();
    if(closing||request!==task||!dialog.open)return;
    if(!response.ok||!Array.isArray(data.records))throw Error('search');
    summary=data.summary;resultsTop=0;
    records=data.records.filter(r=>r&&typeof r==='object');
    results()
   }catch(err){
    if(!closing&&request===task&&dialog.open)
     form(task.signal.reason==='timeout'?'搜索用时较长，试试减少来源。':'暂时无法检索，请检查本地服务后重试。',true)
   }finally{
    clearTimeout(timer);
    if(request===task)request=null
   }
  }
  function broadcast(){
   resultsTop=active?.querySelector('.ji-rows')?.scrollTop||0;
   const host=screen('broadcast','');
   window.orbiEigenFlux.open({track:options.track,againText:options.againText,tiringText:options.tiringText,
    searchPrompt:prompt,host,onClose:back})
  }
  function back(){
   if(dialog.dataset.jobs==='waiting'){
    request?.abort();request=null;form('',true)
   }else if(dialog.dataset.jobs==='broadcast'&&records)results(true);
   else finish()
  }
  listen('close',clear);
  listen('cancel',e=>{e.preventDefault();if(!closing)back()});
  listen('click',e=>{
   if(closing)return;
   if(e.target===mask||e.target===dialog)return back();
   const action=e.target.closest('[data-ji]')?.dataset.ji;
   if(action==='close')finish();
   if(action==='cancel')back();
   if(action==='new-search')form('',true);
   if(action==='expand'){
    const btn=e.target.closest('[data-ji]'),item=btn.closest('.ji-record');
    const more=item.querySelector('.ji-extra'),opened=more.inert;
    more.inert=!opened;
    btn.setAttribute('aria-expanded',String(opened));
    if(opened){
     const show=()=>{if(!more.inert&&item.isConnected)item.scrollIntoView({block:'nearest',behavior:motion()?'smooth':'instant'})};
     if(motion())more.addEventListener('transitionend',show,{once:true});
     else show()
    }
   }
   if(action==='phone')finish(()=>{
    if(options.onPhone)options.onPhone(()=>open({...options,query:prompt,limit,records,summary}),records.length)
   });
   if(action==='eigenflux')broadcast()
  });
  if(options.broadcast)broadcast();else if(records)results();else form()
 }
 return {open}
})();
