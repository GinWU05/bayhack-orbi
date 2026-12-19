// Opening conversation → editable, opt-in context. The voice client owns audio.
// Keep parsed candidates (not a transcript) in memory; only confirmed fields may
// survive a reload in the current tab. Never merge a previous visitor's profile.
window.OpeningCard=(()=>{
 const limits={name:16,background:48,interest:56,goal:64};
 const short=(value,n)=>typeof value==='string'?value.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n):'';
 function clean(data={}){
  const q={};
  for(const [k,n] of Object.entries(limits))q[k]=short(data?.[k],n);
  q.experience=['yes','no'].includes(data?.experience)?data.experience:'';
  const answers=data?.answers;
  q.answers=Array.isArray(answers)&&answers.length===10&&answers.some(Boolean)&&answers.every(x=>['','A','B','C'].includes(x))?answers.slice():[];
  return q
 }
 const compact=o=>Object.fromEntries(Object.entries(o).filter(([,x])=>x?.length));
 function extract(line){
  const value=short(line,400);
  // Restrict automatic capture to a stated name, study/work stage and interests.
  // A non-match stays blank; no inferred locations, ages, addresses or contact info.
  const result={},safe=s=>s&&!/电话|微信|邮箱|身份证|地址|住在|账号|密码|@|\d{5}/.test(s);
  const name=value.match(/(?:我叫|叫我|称呼我为?|我的名字是|我姓)([\p{L}·]{1,16}?)(?=[，。！？、；,.!\s]|我是|目前|现在|今年|就好|就行|$)/u)
   ||value.match(/我是(小[\p{L}]{1,3})(?=[，。！？、；,.!\s]|$)/u);
  if(name&&safe(name[1])&&!/学生|小学|什么|谁|名字|专业|小饼/.test(name[1]))result.name=name[1];
  const grade=value.match(/([大研博][一二三四五])/)?.[1];
  const edu=value.match(/(?:我是|我在读|我读|我学的?是?|目前是?|现在是|我今年|，是)(?:一名|一个|个)?([^，。！？；,!.\n]{1,30}?(?:专业(?:的?学生)?|研究生|本科生|高中生|大学生|实习生|应届生|设计师|工程师|上班族|律师|老师|学生))(?=[，。！？；,.!\s]|$)/)
   ||value.match(/(?:我的专业是|专业是|我在读|我在做|我学的是|我从事|在学|主修)([^，。！？；,.!\n]{2,25})/);
  if(edu&&safe(edu[1])&&!/想当|想做|考虑|希望|将来|不是/.test(edu[1])){
   const field=edu[1].replace(/^(?:一名|一个)/,'');
   result.background=(grade&&!field.includes(grade)?grade+'，':'')+field
  }else if(grade)result.background=grade;
  const goal=value.match(/(?:我计划|计划去|我的目标是|我打算|我想成为|以后想|未来想|我希望)([^，。！？；,.!\n]{1,60})/);
  if(goal&&safe(goal[1]))result.goal=goal[1];
  for(const part of value.split(/[，。！？；,.!\n]/)){
   if(/(?:不(?:太|怎么|是很)?喜欢|不(?:太|怎么)?感兴趣|没兴趣|不想|不擅长|不太好奇)/.test(part))continue;
   const like=part.match(/对(.{1,48}?)(?:很|挺|特别|比较|也)?(?:感兴趣|有兴趣|好奇)/)
    ||part.match(/(?:我的兴趣是|想试试|想体验|想了解|我擅长|平时喜欢|我喜欢|喜欢|很想做)(.{1,48})/);
   if(like&&safe(like[1])){result.interest=like[1].trim();break}
  }
  if(/(?:没有|暂无|不足|不到|未满).{0,4}(?:全职|两年工作)|没[有做]?过全职/.test(value))result.experience='no';
  else if(/(?:[两二三四五六七八九十]|[2-9]|\d{2})年(?:以上)?(?:的)?全职|全职工作(?:了)?(?:[两二三四五六七八九十]|[2-9]|\d{2})年/.test(value))result.experience='yes';
  return compact(clean(result))
 }
 function option(value,index){
  const line=short(value,90).replace(/[\s，。,.!?！？、]/g,'').toUpperCase();
  if(/不选|不想|都行|都可以|都喜欢|不确定|还没想好|怎么选|不知道/.test(line))return '';
  const found=/^(?:(?:我)?(?:更)?(?:想)?(?:选|选择|倾向于|是|觉得|喜欢|偏向))?(?:第|选项)?([ABC一二三123])(?:个|项|种|吧|选项)?$/.exec(line);
  if(found)return 'ABC'['ABC一二三123'.indexOf(found[1])%3];
  const ix=Internship.questions[index]?.slice(1).findIndex(answer=>line===answer.replace(/[，、\s]/g,'').toUpperCase());
  if(ix>=0)return 'ABC'[ix];
  if(/不|或者|还是|[?？]/.test(value))return '';
  const hit=Internship.voiceCues[index]?.slice(1).map((pattern,i)=>new RegExp(pattern).test(line)?'ABC'[i]:'').filter(Boolean);
  return hit?.length===1?hit[0]:''
 }
 function question(value){
  const text=short(value,550);
  const num=/(?:第\s*|\bQ)(10|[1-9]|[一二三四五六七八九十])\s*(?:题|个问题|[.：:])/i.exec(text);
  if(num)return Number(num[1])?Number(num[1])-1:'一二三四五六七八九十'.indexOf(num[1]);
  const matches=Internship.voiceCues.map(([pattern],i)=>new RegExp(pattern).test(text)?i:-1).filter(i=>i>=0);
  return matches.length===1?matches[0]:-1
 }
 function create({overlay,notify,agent,beforeWork,refresh}){
  const key='orbi.intro.v3',dialog=document.getElementById('logbook'),U=RotationUI;
  let confirmed=null,draft=null,turns=new Map(),voiceTurns=new Map(),pending=false,recording=false,index=-1;
  const promptOpen=()=>dialog.open&&!!dialog.querySelector('.introForm');
  let cursor=-1,spoken=[];
  const answerTurns=new Map();
  const count=()=>spoken.filter(Boolean).length;
  const spokenList=()=>Array.from({length:10},(_,i)=>spoken[i]||'');
  const dirty=()=>pending&&(turns.size>0||count()>0);
  const hasInfo=q=>Object.keys(compact(q||{})).length>0;
  function updated(){
   document.body.classList.toggle('introReady',dirty());
   document.getElementById('checkIntro').hidden=!dirty();
   const title=document.getElementById('introChat');
   title.hidden=!beforeWork();
   title.textContent=dirty()?'核对小记'+(count()?' · '+count()+'/10':''):'开场小记'
  }
  function reset(resume=false){
   index=-1;draft=confirmed=null;turns.clear();voiceTurns.clear();pending=recording=false;
   cursor=-1;spoken=[];answerTurns.clear();
   try{
    if(!resume)sessionStorage.removeItem(key);
    else{
     const found=clean(JSON.parse(sessionStorage.getItem(key)||'null'));
     if(hasInfo(found))confirmed=found
    }
   }catch{/* Memory-only is a valid fallback. */}
   updated()
  }
  function forget(){
   reset();if(promptOpen())dialog.close();
   refresh()
  }
  // The newer service hosts its own interview; it can repeat questions or
  // correct an earlier answer. The original service uses our explicit quiz.
  function interview(on){
   cursor=on&&beforeWork()?0:-1;
   answerTurns.clear()
  }
  function hearQuestion({text,statusTag,remove}){
   if(cursor<0||!beforeWork()||remove||statusTag||!text)return;
   const next=question(text);
   if(next>=0)cursor=next
  }
  function hear({turn,text,statusTag}){
   if(statusTag==='识别中'||!beforeWork()||!text)return;
   const id=turn==null?'turn-'+(turns.size+voiceTurns.size+answerTurns.size+1):String(turn);
   if(voiceTurns.has(id)){
    const i=voiceTurns.get(id),choice=option(text,i);
    if(choice&&promptOpen()&&i<draft.answers.length)draft.answers[i]=choice;
    return
   }
   if(promptOpen()&&index>=0){
    const choice=option(text,index);
    if(choice){voiceTurns.set(id,index);choose(choice)}
    return
   }
   if(cursor>=0&&!promptOpen()){
    const i=answerTurns.get(id)??cursor,choice=option(text,i);
    if(i<10&&(choice||answerTurns.has(id))){
     spoken[i]=choice;answerTurns.set(id,i);
     if(choice&&cursor===i)cursor++;
     if(statusTag!=='文字')recording=true;
     pending=true;updated()
    }
   }
   const fields=extract(text);
   if(!Object.keys(fields).length&&!turns.has(id))return;
   const previous=turns.get(id)||{};
   if(Object.keys(fields).length)turns.set(id,fields);else turns.delete(id);
   // Correct a late transcription while the confirmation form is still open.
   // Do not overwrite anything the player already edited by hand.
   if(promptOpen()){
    for(const el of dialog.querySelectorAll('[data-intro]')){
     const k=el.dataset.intro;
     if(el.value===(previous[k]||'')&&(k in fields||k in previous))el.value=fields[k]||''
    }
   }
   if(turns.size>24)turns.delete(turns.keys().next().value);
   if(statusTag!=='文字')recording=true;
   pending=true;updated()
  }
  function capture(){
   if(!promptOpen()||index!==-1)return;
   for(const el of dialog.querySelectorAll('[data-intro]'))draft[el.dataset.intro]=el.value;
   for(const el of dialog.querySelectorAll('[data-answer]'))draft.answers[+el.dataset.answer]=el.value
  }
  function review(){
   const n=draft.answers.filter(Boolean).length;
   if(!n)return '';
   return '<details class="reviewAnswers"><summary>核对偏好 · '+n+' / 10 题</summary>'+
    U.para(n===10?'点任一行就可以改答案。':'可以在这里补答。每两题一组，来信会用到答完的组。','fine')+
    Internship.questions.map(([q,...items],i)=>'<label>'+(i+1)+'. '+U.e(q)+
     '<select data-answer="'+i+'"><option value="">选择一项…</option>'+
     items.map((text,k)=>'<option value="'+'ABC'[k]+'" '+(draft.answers[i]==='ABC'[k]?'selected':'')+'>'+'ABC'[k]+' · '+U.e(text)+'</option>').join('')+
     '</select></label>').join('')+'</details>'
  }
  function render(){
   const live=agent()?.inCall&&!(index>=0&&agent()?.hostedInterview);
   const voice=live?'<div class="inCall">语音仍连接，可直接说 A、B 或 C。'+U.btn('end-intro-call','挂断语音','under')+'</div>':'';
   const header='<div class="introForm"><span class="eyebrow">小饼　/　开场小记</span>';
   if(index>=0){
    const [question,...items]=Internship.questions[index];
    overlay(header+'<h2 id="bookTitle">第 '+(index+1)+' / 10 题</h2><progress max="10" value="'+index+'"></progress>'+
     U.para(question,'quizLead')+'<div class="choices">'+items.map((item,i)=>
      '<button class="pick" data-action="quiz-choice:'+'ABC'[i]+'"><i>'+'ABC'[i]+'</i><span>'+U.e(item)+'</span></button>').join('')+
     '</div>'+voice+U.bar(index?U.btn('quiz-prev','上一题'):'',U.btn('quiz-stop','先不做，返回小记'))+'</div>');
    return
   }
   const field=(k,label,example)=>'<label>'+label+'<input autocomplete="off" maxlength="'+limits[k]+'" placeholder="'+example+'" data-intro="'+k+'" value="'+U.e(draft[k])+'"></label>';
   const source=dirty()?(recording?'从录音里':'从你开场的文字里')+'整理了几处。':'';
   overlay(header+'<h2 id="bookTitle">'+(source?'我听对了吗？':'想让我怎么称呼你？')+'</h2>'+
    U.para(source+'确认后用于片尾来信。','fine')+
    '<div class="introFields">'+field('name','称呼','如：小南')+field('background','学习或工作','如：大三，计算机专业')+
    field('interest','感兴趣的事','如：写代码、和人沟通')+
    field('goal','想尝试的工作','如：去律所实习')+
    '<label>全职已满两年？<select data-intro="experience">'+[['','不填写'],['no','没有'],['yes','是']].map(([v,t])=>
     '<option value="'+v+'" '+(draft.experience===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div>'+
    review()+(beforeWork()?U.btn('quiz',agent()?.hostedInterview?'挂断并改用点选，从第一题开始':draft.answers.some(Boolean)?'从第一题重新答':'工作偏好 · 10 题（可选）','startQuiz'):
     U.para('这次来信会沿用开场时的偏好。','fine'))+
    (live?'<div class="inCall">语音仍连接。'+U.btn('end-intro-call','挂断语音','under')+'</div>':'')+
    U.bar(U.btn('forget-intro','清除小记','under'),U.primary('use-intro','确认用于来信'))+'</div>')
  }
  function ask(){
   if(agent()?.inCall&&!agent()?.hostedInterview&&index>=0)agent().askPrompt?.(index)
  }
  function choose(choice){
   if(!promptOpen()||index<0||!['A','B','C'].includes(choice))return;
   draft.answers[index++]=choice;
   if(index===10)index=-1;
   render();ask()
  }
  function proposal(){
   const result=clean(Object.assign({},confirmed||{},...turns.values()));
   if(count())result.answers=spokenList();
   return result
  }
  function commit(data){
   confirmed=clean(data);pending=false;cursor=-1;spoken=[];answerTurns.clear();turns.clear();voiceTurns.clear();recording=false;
   if(!hasInfo(confirmed))confirmed=null;
   try{if(confirmed)sessionStorage.setItem(key,JSON.stringify(confirmed));else sessionStorage.removeItem(key)}catch{}
   updated();refresh()
  }
  function open(){
   if(agent()?.open)agent().close(true);
   draft=proposal();
   index=-1;render()
  }
  function dispatch(a,b){
   if(a==='intro'){open();return true}
   if(!promptOpen())return false;
   switch(a){
    case 'end-intro-call':capture();entryVoice.cancel();render();break;
    case 'quiz':if(beforeWork()){
     // If the service is already asking the same ten questions, switch to
     // point-and-click rather than starting two competing voice interviews.
     if(agent()?.hostedInterview)entryVoice.cancel();
     capture();voiceTurns.clear();draft.answers=[];index=0;render();ask()
    }break;
    case 'quiz-choice':choose(b);break;
    case 'quiz-prev':if(index>0){
     index--;draft.answers.length=index;
     for(const [turn,i] of voiceTurns)if(i>=index)voiceTurns.delete(turn);
     render();ask()
    }break;
    case 'quiz-stop':index=-1;voiceTurns.clear();draft.answers=count()?spokenList():[...(confirmed?.answers||[])];render();break;
    case 'forget-intro':forget();notify('本页的开场小记已清除。');break;
    case 'use-intro':
     capture();dialog.close();commit(draft);
     notify(confirmed?'小记已确认。':'这次只看游戏里的选择。');break;
    default:return false
   }
   return true
  }
  return {dispatch,reset,hear,interview,hearQuestion,updated,forget,proposal,commit,get atStart(){return beforeWork()},get confirmed(){return confirmed},get pending(){return dirty()}}
 }
 return {clean,extract,option,question,create}
})();
