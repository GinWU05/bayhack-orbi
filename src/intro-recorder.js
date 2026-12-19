// Voice room. The team's existing connection and local voice notes never
// capture at the same time. Recordings and provisional turns live in RAM only.
window.createIntroRecorder=function({home,play,agent,profile,atTitle,wake,prepareLive}){
 const $=id=>document.getElementById(id),room=$('openingRoom'),body=$('roomBody'),speaker=$('memoVoice');
 const U=RotationUI,lines=OpeningLines,questions=['hobby','plan','people','value','future'];
 const key=()=>questions[step],active=()=>room.open;
 const clock=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':');
 const mic='<img class="roomMicArt" alt="" src="'+OrbiLooks.art.mic+'">';
 const button=(id,text,cls='')=>'<button id="'+id+'" type="button" class="'+cls+'">'+text+'</button>';
 const actions=(...items)=>'<div class="roomActions">'+items.join('')+'</div>';
 const title=text=>'<h2 id="roomLine" aria-live="polite">'+U.e(text)+'</h2>';
 const status=text=>'<div class="roomStatus" role="status" id="memoStatus">'+U.e(text)+'</div>';
 let version=0,speech=0,media,stream,recognizer,meter,frame,limit,player,started;
 let hosted=false,live=false,muted=false,step=0,replies=[],saved=null,method='',taking=false,duration=0;
 let wantLive=false,preInterview=false,playbackRate=1.25,currentQ=0,quizIndex=0,quizAnswers=Array(10).fill('');
 const SPEEDS=[1.0,1.25,1.5];
 const liveTurns=new Map(),liveAnsweredTurns=new Set(),lockedRuns=new Set();
 function syncSpeedBtn(){
  const b=$('roomSpeed');if(b)b.textContent='语速 '+playbackRate+'x'
 }
 function applySpeed(rate){
  playbackRate=rate;speaker.playbackRate=rate;agent()?.setSpeed?.(rate);syncSpeedBtn()
 }
 function formatQ(i){
  const q=window.Internship?.questions?.[i];
  return q?'Q'+(i+1)+'：'+q[0]+'\nA：'+q[1]+'\nB：'+q[2]+'\nC：'+q[3]:''
 }
 function scrollLogBottom(){
  const log=$('roomLine');
  if(!log)return;
  log.scrollTop=log.scrollHeight;
  requestAnimationFrame(()=>{if($('roomLine')===log)log.scrollTop=log.scrollHeight})
 }
 function revealFull(){
  if(!active())return;
  if(room.dataset.screen==='live'){
   const interruptedId=agent()?.interruptVoice?.();
   if(interruptedId)lockedRuns.add('a_'+interruptedId);
   const entries=[...liveTurns.entries()];
   const lastEntry=entries.at(-1);
   const lastIsAi=Boolean(lastEntry&&lastEntry[0].startsWith('a_'));
   if(lastIsAi){
    const detected=OpeningCard.question(lastEntry[1].text.textContent||'');
    if(detected>=0)currentQ=detected
   }
   const full=formatQ(Math.min(9,currentQ));
   if(full){
    if(lastIsAi){
     lockedRuns.add(lastEntry[0]);
     lastEntry[1].text.textContent=full;
     lastEntry[1].tag.textContent='完整题面';lastEntry[1].tag.hidden=false
    }else{
     const fk='full_'+currentQ+'_'+Date.now();
     caption({runId:fk,text:full,statusTag:'完整题面'},false);
     lockedRuns.add('a_'+fk)
    }
    scrollLogBottom()
   }
   return
  }
  if(room.dataset.screen==='question'){
   quiet();
   const hint=$('memoStatus');
   if(hint)hint.textContent=hint.textContent.replace('小饼在说话','轮到你了')
  }
 }
 function release(){
  cancelAnimationFrame(frame);clearTimeout(limit);
  if(meter){meter.close().catch(()=>{});meter=null}
  if(stream){for(const track of stream.getTracks())track.stop();stream=null}
 }
 function quiet(){
  speech++;speaker.onended=speaker.onerror=null;speaker.pause();player?.pause();
  delete room.dataset.talk
 }
 function cancel(){
  version++;quiet();player=null;
  if(media?.state==='recording')media.stop();
  media=null;release();taking=false;
  try{recognizer?.abort()}catch{}
  recognizer=null;
  if(live){live=false;liveTurns.clear();entryVoice.cancel();if(agent()?.open)agent().close()}
 }
 function discard(i){
  if(replies[i]?.url)URL.revokeObjectURL(replies[i].url);
  delete replies[i]
 }
 function clear(){
  cancel();replies.forEach((_,i)=>discard(i));replies=[];saved=null;step=0;method='';hosted=false;
  wantLive=false;preInterview=false;currentQ=0;quizIndex=0;quizAnswers=Array(10).fill('');
  liveAnsweredTurns.clear();lockedRuns.clear()
 }
 function leave(){
  cancel();room.close();body.replaceChildren();wake()
 }
 function exit(){leave();clear();home()}
 function game(data){leave();play(data)}
 function screen(name,html){
  room.dataset.screen=name;room.scrollTop=0;
  $('roomSkip').hidden=['review'].includes(name);
  $('roomSound').hidden=live||['profile','quiz'].includes(name);
  if($('roomSpeed'))$('roomSpeed').hidden=['profile','review','quiz'].includes(name);
  body.innerHTML=html
 }
 function say(keys,done){
  quiet();
  const id=speech;
  function next(){
   if(!active()||speech!==id)return;
   if(!keys.length||muted){delete room.dataset.talk;done?.();return}
   room.dataset.talk='yes';
   const line=keys.shift();
   speaker.src=lines[line][0];
   speaker.playbackRate=playbackRate;
   let finished=false;
   speaker.onended=speaker.onerror=()=>{if(!finished){finished=true;next()}};
   speaker.play().catch(()=>{if(speech===id)speaker.onerror?.()})
  }
  next()
 }
 function writing(value=''){
  return '<div class="memoInput"><input type="text" autocomplete="off" id="memoWords" maxlength="500" aria-label="回答小饼" value="'+
   U.e(value)+'" placeholder="'+(step===0?'比如：我喜欢画画，最近在做一本绘本。':step===1?'比如：想进设计公司，看看项目怎么落地。':'说说你的想法…')+'">'+
   button('memoSend',step===0?'下一问':'说完了','main')+'</div>'
 }
 function prompt(greeting=false,typing=false,note=''){
  cancel();
  const lead=step===0?'聊聊兴趣和规划，帮你找到想试的工作。':step===1?'接着，聊聊你想去的地方。':'再聊聊你在乎的事。';
  const last=replies[0]?.text||'';
  const subject=OpeningCard.extract(last).interest;
  const intro=step===1&&subject?'你提到了「'+subject.slice(0,18)+'」。':lead;
  screen('question',status((step<2?'第 '+(step+1)+' / 2 问':'深入聊聊')+'　·　随时可以结束')+
   '<p class="roomWhy">'+U.e(intro)+'</p>'+title(lines[key()][1])+
   (note?'<p class="roomNote">'+U.e(note)+'</p>':'')+
   (typing?writing(replies[step]?.text):'')+
   actions(button('recordIntro',mic+(typing?'用语音':'开场录音'),typing?'plain':'main'),
    typing?'':button('memoType','打字聊'),button('memoEnd','结束对话','plain'))+
   '<p class="roomFine">录音留在本页 · 每次最多 90 秒</p>');
  if(typing)$('memoWords').focus();
  if(!note&&!typing){
   const hint=$('memoStatus');
   const stepLabel=hint.textContent.split('　')[0];
   if(!muted)hint.textContent=stepLabel+'　·　小饼在说话，随时可结束';
   say(greeting?['hello',key()]:[key()],()=>{
    hint.textContent=stepLabel+'　·　轮到你了，随时可结束';
    if(method==='voice'&&step===1)start()
   })
  }else if(step>0&&!note)say([key()])
 }
 async function transcribe(id,track,row){
  // Only an already installed, on-device language pack may be used here.
  const STT=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!STT?.available||!('processLocally' in STT.prototype))return;
  try{
   if(await STT.available({langs:['zh-CN'],processLocally:true})!=='available'||
     id!==version||!active()||media?.state!=='recording')return;
   const r=recognizer=new STT();
   r.lang='zh-CN';r.processLocally=true;r.continuous=true;r.interimResults=true;
   r.onresult=e=>{
    if(!active()||!replies.includes(row)&&version!==id)return;
    const text=Array.from(e.results).map(v=>v[0].transcript).join('，').slice(0,500);
    if(!row.edited)row.text=text;
    if(version===id&&$('memoHeard'))$('memoHeard').textContent=text;
    if(room.dataset.screen==='review'&&row===replies[step]&&!row.edited&&$('memoEdit'))$('memoEdit').value=text
   };
   r.start(track)
  }catch{/* the recording still has a local replay */}
 }
 function monitor(id){
  const stamp=$('memoTime'),bars=[...body.querySelectorAll('.memoMeter i')];
  let analyser,samples;
  try{
   meter=new AudioContext();meter.resume().catch(()=>{});
   analyser=meter.createAnalyser();analyser.fftSize=256;
   meter.createMediaStreamSource(stream).connect(analyser);
   samples=new Uint8Array(analyser.frequencyBinCount)
  }catch{analyser=null}
  function update(){
   if(version!==id||media?.state!=='recording')return;
   stamp.textContent=clock(Math.min(90,(performance.now()-started)/1000));
   if(analyser){
    analyser.getByteFrequencyData(samples);
    bars.forEach((b,i)=>b.style.height=(5+Math.min(36,samples[Math.abs(12-i)+1]/6))+'px')
   }
   frame=requestAnimationFrame(update)
  }
  update();limit=setTimeout(()=>stop(true),90000)
 }
 function fail(id,error){
  if(id!==version||!active())return;
  prompt(false,true,error?.name==='NotAllowedError'?'麦克风未授权。可以打字，也可以重试语音。':'可先打字，接好麦克风再试。')
 }
 let finishNow=false;
 function stop(end){
  if(media?.state!=='recording')return;
  finishNow=end||step!==0;
  duration=Math.min(90,Math.max(1,(performance.now()-started)/1000));
  try{recognizer?.stop()}catch{}
  media.stop();release();$('memoStop').disabled=true
 }
 async function start(){
  cancel();method='voice';taking=true;
  const id=version,row={text:''};
  screen('capture',status('请允许使用麦克风')+title(lines[key()][1])+
   '<div class="roomWave"><div class="memoMeter" aria-hidden="true">'+'<i></i>'.repeat(25)+'</div>'+
   '<time id="memoTime">00:00</time> / 01:30</div>'+
   '<p id="memoHeard">现在可以说话，讲一件小事就好。</p>'+
   actions('<button class="main" type="button" id="memoStop" disabled>'+(step?'说完了':'说完了，下一问')+'</button>',
    button('memoType','打字聊'),button('memoEnd','结束对话','plain')));
  try{
   if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return fail(id);
   const input=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   if(id!==version||!active()){input.getTracks().forEach(t=>t.stop());return}
   stream=input;
   const take=media=new MediaRecorder(stream),parts=[];
   take.ondataavailable=e=>{if(id===version&&e.data.size)parts.push(e.data)};
   take.onerror=e=>fail(id,e.error);
   take.onstop=()=>{
    if(id!==version)return;
    release();media=null;taking=false;
    if(!active())return;
    if(!parts.length)return fail(id);
    discard(step);row.duration=duration;
    row.url=URL.createObjectURL(new Blob(parts,{type:take.mimeType||parts[0].type}));
    replies[step]=row;
    if(finishNow)review();else{step=1;prompt()}
   };
   take.start();started=performance.now();
   $('memoStop').disabled=false;
   $('memoStatus').textContent='小饼在听 · '+(step>=2?'深入聊聊':'第 '+(step+1)+' / 2 问');
   monitor(id);transcribe(id,stream.getAudioTracks()[0],row)
  }catch(err){fail(id,err)}
 }
 function send(end){
  const text=$('memoWords')?.value.trim();
  if(text){discard(step);replies[step]={text};method='text'}
  else if(!end){$('memoWords')?.focus();return}
  if(end||step>0)review();else{step=1;prompt(false,true)}
 }
 function playback(row){
  const audio=player=$('memoPlayback'),listen=$('memoListen'),progress=$('memoProgress'),counter=$('memoCounter');
  progress.max=row.duration;
  function update(){
   const pos=audio.ended?row.duration:Math.min(audio.currentTime,row.duration);
   progress.value=pos;counter.textContent=clock(pos)+' / '+clock(row.duration);
   listen.textContent=audio.ended?'再听':audio.paused?'回听':'暂停'
  }
  audio.ontimeupdate=audio.onplay=audio.onpause=audio.onended=update;
  listen.onclick=()=>{
   if(audio.paused){quiet();audio.play().catch(()=>{if(player===audio)listen.textContent='重试'})}
   else audio.pause()
  };
  audio.src=row.url
 }
 function mergedSaved(){
  const base=OpeningCard.clean(saved||{});
  if(quizAnswers.some(Boolean))base.answers=quizAnswers.slice();
  return base
 }
 function quizScreen(i=0){
  cancel();quizIndex=Math.max(0,Math.min(9,i));
  const qs=window.Internship?.questions||[];
  const item=qs[quizIndex];
  if(!item){review(false);return}
  const [q,...opts]=item,chosen=quizAnswers[quizIndex];
  screen('quiz',status('工作偏好问答　·　第 '+(quizIndex+1)+' / 10 题')+
   '<progress class="roomProgress" max="10" value="'+(quizIndex+1)+'"></progress>'+
   title(q)+
   '<div class="roomQuizChoices">'+opts.map((txt,k)=>{
    const letter='ABC'[k];
    return '<button type="button" class="roomPick" data-quiz-pick="'+letter+'" aria-pressed="'+(chosen===letter)+'"><i>'+letter+'</i><span>'+U.e(txt)+'</span></button>'
   }).join('')+'</div>'+
   actions(quizIndex?button('roomQuizPrev','← 上一题'):'',button('memoEnd','结束对话','plain'))+
   '<p class="roomFine">凭直觉选就好，随时可以修改或直接进入游戏。</p>');
 }
 function startInterview(){
  preInterview=false;
  const data=mergedSaved();
  if(wantLive&&entryVoice.enabled){
   prepareLive?.(data);
   call();
   return
  }
  quizScreen(quizIndex)
 }
 function review(voice=true){
  cancel();
  const row=replies[step],tabs=replies.map((r,i)=>r?'<button data-turn="'+i+'" aria-pressed="'+(step===i)+'">'+
   ['兴趣','规划','相处方式','成就感','新技能'][i]+'</button>':'').join('');
  const liveCount=profile?.proposal?.()?.answers?.filter(Boolean).length||0;
  const doneCount=Math.max(quizAnswers.filter(Boolean).length,liveCount);
  const hasProfile=saved&&['name','background','interest','goal'].some(k=>saved[k]);
  const summaryParts=[hasProfile?'已记录个人档案':'',doneCount?'已完成 '+doneCount+' / 10 题偏好问答':''].filter(Boolean).join('　·　');
  screen('review',status('对话已结束 · 麦克风已关闭')+title(doneCount>=10?'都记好啦，准备出发吧':'接下来，想怎么开始？')+
   (summaryParts?'<p class="roomWhy">'+U.e(summaryParts)+'</p>':'')+
   (tabs?'<div class="roomTabs">'+tabs+button('memoAgain',row?.url?'重录':'重答','plain')+button('memoClear','清除','plain')+'</div>':'')+
   (row?.url?'<div class="memoReview"><audio id="memoPlayback" hidden preload="auto"></audio>'+
    button('memoListen','回听')+'<progress id="memoProgress" aria-label="播放进度" value="0"></progress>'+
    '<time id="memoCounter">00:00 / '+clock(row.duration)+'</time></div>':'')+
   (row?'<input id="memoEdit" aria-label="核对回答" maxlength="500" placeholder="把想写进档案的内容补在这里（可选）" value="'+U.e(row.text)+'">':'')+
   actions(button('roomPlay','开始体验　→','main'),
    doneCount<10?button('roomResumeInterview','继续刚才的问答'):'',
    button('roomBuild','修改个人档案','plain'))+
   '<p class="roomFine">档案与问答记录会用于本局片尾来信，随时可在局内修改。</p>');
  if(row?.url)playback(row);
  if(row)$('memoEdit').oninput=e=>{row.text=e.target.value;row.edited=true;saved=null};
  if(voice)say(['ready'])
 }
 function build(initial=false){
  quiet();
  preInterview=initial;
  const suggested=atTitle()?OpeningCard.clean():profile.proposal();
  replies.forEach((r,i)=>{
   if(!r?.text)return;
   const info=OpeningCard.extract(r.text);
   if(i===1&&info.interest&&!info.goal){info.goal=info.interest;delete info.interest}
   if(i<2&&!Object.keys(info).length&&r.text.length<=48&&!/[\d@]|电话|微信|地址|邮箱|账号|密码/.test(r.text))info[i?'goal':'interest']=r.text;
   Object.assign(suggested,info)
  });
  saved=OpeningCard.clean(saved||suggested);
  const fields=[['name','称呼','怎么称呼你？',16],['background','学习或工作','例如：大三，学法学',48],
   ['interest','兴趣','你喜欢做什么？',56],['goal','职业规划','例如：试试律师或法务',64]];
  screen('profile',status(initial?'个人档案　·　第 1 / 2 步':'本局个人档案')+
   title(initial?'先认识一下你吧':'看看小饼记对了吗？')+
   '<div class="roomFields">'+fields.map(([k,label,hint,n])=>'<label>'+label+'<input autocomplete="off" data-room-field="'+k+'" value="'+
    U.e(saved[k])+'" placeholder="'+hint+'" maxlength="'+n+'"></label>').join('')+'</div>'+
   '<p class="roomFine">'+(initial?'全部选填。填完后进入 10 道语音偏好问答，结果用于本局片尾来信。':'可直接修改。确认后用于本局的片尾来信。')+'</p>'+
   (initial
    ?actions(button('roomSkipProfile','跳过，直接问答'),button('roomToInterview','保存档案，开始 10 题问答　→','main'))
    :actions(button('roomBack','返回'),button('roomSave','保存并开始体验　→','main'))));
  for(const el of body.querySelectorAll('[data-room-field]'))el.oninput=()=>{saved[el.dataset.roomField]=el.value}
 }
 function call(){
  cancel();live=true;hosted=true;currentQ=0;liveTurns.clear();liveAnsweredTurns.clear();lockedRuns.clear();
  screen('live',status('正在连接小饼')+
   '<div id="roomLine" class="roomLog" role="log" aria-live="polite" title="轻点立即显示当前完整题目"><p class="roomLogHint">聊聊工作偏好（共 10 题），对话记录会保留在这里。轻点文字区或下方按钮可跳过朗读、直接显示完整题目。</p></div>'+
   '<p id="roomMicGuide" class="roomMicGuide" role="status">当前默认关麦 · 接通后点下方「开麦」说话，或直接打字</p>'+
   '<div class="memoInput roomLiveInput"><input type="text" autocomplete="off" id="roomWords" maxlength="500" aria-label="打字回复小饼" placeholder="连接后可在这里打字回复小饼…" disabled>'+
   button('roomSend','发送','main')+'</div>'+
   actions(button('roomMic','开麦','micPrompt'),button('roomReveal','完整显示题目'),button('roomChat','查看对话'),button('memoEnd','结束对话','plain'))+
   '<p class="roomFine">右上角可切语速，结束后可直接进入体验。</p>');
  $('roomMic').disabled=true;$('roomMic').setAttribute('aria-pressed','true');
  $('roomSend').disabled=true;
  agent().enter()
 }
 function state(s){
  if(!live||!active()||!$('roomMic'))return;
  const ready=Boolean(s.bridgeReady&&!s.closing);
  $('roomMic').disabled=!ready;
  $('roomMic').textContent=s.muted?'开麦':'关麦';
  $('roomMic').setAttribute('aria-pressed',String(Boolean(s.muted)));
  $('roomMic').classList.toggle('micPrompt',ready&&Boolean(s.muted));
  if($('roomWords')){$('roomWords').disabled=!ready;$('roomWords').placeholder=ready?'可直接打字回复小饼，按 Enter 发送…':'连接后可在这里打字回复小饼…'}
  if($('roomSend'))$('roomSend').disabled=!ready;
  const guide=$('roomMicGuide');
  if(guide){
   if(!s.callActive)guide.hidden=true;
   else if(!ready){guide.hidden=false;guide.textContent='当前默认关麦 · 接通后点下方「开麦」开始说话，或直接打字回复'}
   else if(s.muted){guide.hidden=false;guide.textContent='引导：麦克风当前已关，点击下方「开麦」即可语音对话，也可以直接打字'}
   else{guide.hidden=true}
  }
  room.toggleAttribute('data-talk',!!s.aiActive);
  $('memoStatus').textContent=!s.callActive?'通话已结束':!s.bridgeReady?'连接中…':s.aiActive?(s.muted?'小饼在说话 · 已关麦':'小饼在说话'):s.muted?'麦克风已关 · 可点开麦或打字':'小饼在听'
 }
 function sendLive(){
  if(!live||!active())return;
  const input=$('roomWords'),text=input?.value.trim();
  if(!text){input?.focus();return}
  if(!agent()?.sendLiveText?.(text))return;
  caption({turn:'txt_'+Date.now(),text,statusTag:'文字'},true);
  input.value='';input.focus()
 }
 function caption(data,mine){
  if(!live||!active())return;
  const log=$('roomLine');if(!log)return;
  const key=mine?('u_'+String(data.turn||'live')):('a_'+String(data.runId||'live'));
  if(!mine&&lockedRuns.has(key))return;
  if(data.remove){
   const old=liveTurns.get(key);
   if(old){old.el.remove();liveTurns.delete(key)}
   return
  }
  const clean=String(data.text||'').replace(/\b(Orbi|MOSS)\b/gi,'小饼').trim();
  if(!clean)return;
  if(!mine){
   const q=OpeningCard.question(clean);
   if(q>=0)currentQ=q
  }else if(data.statusTag!=='识别中'&&!liveAnsweredTurns.has(key)&&currentQ<10){
   const pick=OpeningCard.option(clean,currentQ);
   if(pick){
    liveAnsweredTurns.add(key);
    quizAnswers[currentQ]=pick;
    if(currentQ<9)currentQ++
   }
  }
  const hint=log.querySelector('.roomLogHint');if(hint)hint.remove();
  const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<80;
  let rec=liveTurns.get(key),isNew=false;
  if(!rec){
   isNew=true;
   const el=document.createElement('p');
   el.className='roomTurn '+(mine?'roomTurnMine':'roomTurnAi');
   const who=document.createElement('b');who.className='roomTurnWho';who.textContent=mine?'你':'小饼';
   const text=document.createElement('span');text.className='roomTurnText';
   const tag=document.createElement('span');tag.className='roomTurnTag';tag.hidden=true;
   el.append(who,text,tag);
   log.appendChild(el);
   rec={el,text,tag};
   liveTurns.set(key,rec)
  }
  rec.text.textContent=clean;
  if(data.statusTag!==undefined){
   rec.tag.textContent=data.statusTag||'';
   rec.tag.hidden=!data.statusTag
  }
  if(nearBottom||mine||isNew)scrollLogBottom()
 }
 function connected(ok){
  if(!active()||!live||ok||!$('roomMic'))return;
  $('memoStatus').textContent='实时语音未接通';
  if($('roomMicGuide'))$('roomMicGuide').hidden=true;
  if($('roomWords'))$('roomWords').disabled=true;
  if($('roomSend'))$('roomSend').disabled=true;
  if($('roomLine'))$('roomLine').textContent=lines.hobby[1];
  $('roomMic').classList.remove('micPrompt');
  $('roomMic').disabled=false;$('roomMic').textContent='改用点选 10 题';$('roomMic').id='roomQuiz'
 }
 function open(useLive=false,startWithProfile=false){
  if(active())return;
  muted=$('mute').getAttribute('aria-pressed')==='true';
  playbackRate=agent()?.getSpeed?.()||1.25;syncSpeedBtn();
  $('roomSound').textContent=muted?'开声音':'静音';$('roomSound').setAttribute('aria-pressed',String(muted));
  room.showModal();wake();
  if(startWithProfile){wantLive=useLive;build(true);return}
  if(useLive){wantLive=true;call()}
  else if(replies.some(Boolean)||quizAnswers.some(Boolean))review(false);
  else quizScreen(0)
 }
 room.addEventListener('click',e=>{
  if(e.target.closest('#roomLine')&&!e.target.closest('button')){revealFull();return}
  const quizBtn=e.target.closest('[data-quiz-pick]');
  if(quizBtn){
   quizAnswers[quizIndex]=quizBtn.dataset.quizPick;
   if(quizIndex<9)quizScreen(quizIndex+1);else review(false);
   return
  }
  const el=e.target.closest('button');if(!el||el.disabled)return;
  if(el.hasAttribute('data-turn')){step=Number(el.dataset.turn);review(false);return}
  switch(el.id){
   case 'roomHome':exit();break;
   case 'roomSpeed':{
    const idx=SPEEDS.indexOf(playbackRate);
    applySpeed(SPEEDS[(idx+1)%SPEEDS.length]);break
   }
   case 'roomSound':
    muted=!muted;el.textContent=muted?'开声音':'静音';el.setAttribute('aria-pressed',String(muted));
    if(muted){
     quiet();
     if(room.dataset.screen==='question')$('memoStatus').textContent=$('memoStatus').textContent.replace('小饼在说话','轮到你了')
    }else if(room.dataset.screen==='question')say([key()]);break;
   case 'roomSkip':case 'roomPlay':game(mergedSaved());break;
   case 'roomSave':game(mergedSaved());break;
   case 'roomSkipProfile':case 'roomToInterview':startInterview();break;
   case 'roomResumeInterview':
    if(hosted&&entryVoice.enabled)call();else quizScreen(quizAnswers.findIndex(v=>!v)<0?0:quizAnswers.findIndex(v=>!v));break;
   case 'roomQuiz':hosted=false;wantLive=false;quizScreen(Math.min(9,currentQ));break;
   case 'roomQuizPrev':if(quizIndex>0)quizScreen(quizIndex-1);break;
   case 'roomReveal':revealFull();break;
   case 'roomBuild':build(false);break;
   case 'roomBack':review(false);break;
   case 'roomMore':
    step=step<2||step===4?2:step+1;
    if(hosted)call();else prompt(false,method==='text');
    break;
   case 'roomMic':$('voiceMuteBtn').click();break;
   case 'roomSend':sendLive();break;
   case 'roomChat':live=false;leave();break;
   case 'roomLocal':hosted=false;prompt(true);break;
   case 'recordIntro':start();break;
   case 'memoStop':stop(false);break;
   case 'memoSend':send(false);break;
   case 'memoEnd':
    if(media?.state==='recording')stop(true);
    else if($('memoWords'))send(true);
    else if(!media)review(room.dataset.screen==='question');
    break;
   case 'memoType':prompt(false,true);quiet();break;
   case 'memoAgain':saved=null;if(replies[step]?.url)start();else prompt(false,true);break;
   case 'memoClear':clear();prompt();break
  }
 });
 room.addEventListener('cancel',e=>{e.preventDefault();if(live||taking){cancel();review(false)}else exit()});
 room.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.isComposing||e.repeat)return;
  if(e.key==='Enter'&&e.target.id==='memoWords'){e.preventDefault();send(false)}
  if(e.key==='Enter'&&e.target.id==='roomWords'){e.preventDefault();sendLive()}
  if(e.key==='Home'&&!e.target.matches('input')){e.preventDefault();exit()}
 });
 window.addEventListener('pagehide',clear);
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden||!active())return;
  quiet();
  if(media?.state==='recording')stop(true);
  else if(taking||live)review(false)
 });
 return {open,clear,cancel,caption,state,connected,get active(){return active()},get deeper(){return live&&step>=2},
  get currentQuestion(){return currentQ},get hasAudio(){return replies.some(r=>r?.url)}}
};
