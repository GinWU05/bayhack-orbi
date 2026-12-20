// Unified Orbi AI Pet Career Companion UI:
// - Full-duplex MOSS Live 1.1 real-time voice
// - Streaming DeepSeek Flash multi-turn text chat with emotion & scene awareness
// - Opt-in consent, 8-dimension structured profile (confirmed vs. tentative inference),
//   long-term memory / 14-day micro-experiments, and game pre/post guidance.
'use strict';
window.createCompanion = function ({ context, freeze, resume, guide, opening, room }) {
 const companionText = value => String(value || '').replace(/\bOrbi\b/gi,'小饼').replace(/\bMOSS(?: Live)?\b/gi,'语音服务');

 const $ = id => document.getElementById(id);
 const panel = $('conversation');
 const chatView = $('chatView');
 const profileView = $('profileView');
 const profileBody = $('profileBody');
 const profileBtn = $('profile');
 const profileBadge = $('profileBadge');
 const profileBackBtn = $('profileBackBtn');
 const profileExtractBtn = $('profileExtractBtn');
 const consentBar = $('consentBar');
 const consentAcceptBtn = $('consentAcceptBtn');
 const consentDeclineBtn = $('consentDeclineBtn');

 const log = $('history');
 const options = $('replies');
 const box = $('sayText');
 const sendBtn = $('saySendBtn');

 const statusDot = $('voiceStatusDot');
 const statusText = $('voiceStatusText');
 const cfgBtn = $('voiceCfgBtn');
 const settingsBox = $('voiceSettings');
 const voiceSelect = $('voiceSelect');
 const scenarioSelect = $('scenarioSelect');
 const speedSelect = $('speedSelect');
 const apiBaseInput = $('apiBaseInput');
 const backendHint = $('voiceBackendHint');

 const alertBox = $('voiceAlert');
 const alertText = $('voiceAlertText');
 const reconnectBtn = $('voiceReconnectBtn');

 const callBtn = $('voiceCallBtn');
 const muteBtn = $('voiceMuteBtn');
 const interruptBtn = $('voiceInterruptBtn');
 const timerEl = $('voiceTimer');
 const micFill = $('voiceMicFill');
 const outFill = $('voiceOutFill');

 const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

 let mode = 'first';          // 'first' | 'free' | 'pre_game' | 'in_game' | 'post_game' | 'returning'
 let activeProfileTab = 'profile';
 let autoScroll = true;
 let meterRaf = 0;
 let timerInterval = null;
 let greetTriggered = false;
 let bootstrapped = false;
 let hydratedFromDb = false;
 let textStreaming = false;
 let chatAbort = null;
 let snapshot = null;
 let llmConfigured = false;
 let interviewHost = false;
 let llmModel = 'deepseek-flash';
 let wasVoiceActive = false;

 const ephemeralHistory = [];           // In-memory history when user declines persistence
 const userTurnBubbles = new Map();     // turn -> { p, body, tag }
 const assistantRunBubbles = new Map(); // runId -> { p, body, tag, kind }

 const VOICE_LABELS = {
  disconnected: { text: '智能陪伴 · 待机', dot: '' },
  connecting: { text: '实时语音 · 连接中…', dot: 'accent' },
  listening: { text: '实时语音 · 聆听中', dot: 'ok' },
  muted: { text: '实时语音 · 已静音', dot: 'warn' },
  user_speaking: { text: '实时语音 · 你在说话', dot: 'ok' },
  thinking: { text: '实时语音 · 思考中…', dot: 'accent' },
  ai_speaking: { text: '实时语音 ·小饼回复中', dot: 'warm' },
  interrupted: { text: '实时语音 · 已打断', dot: 'warn' },
  paused: { text: '实时语音 · 休眠待机', dot: 'warn' },
  reconnecting: { text: '实时语音 · 重连中…', dot: 'warn' },
  closing: { text: '实时语音 · 挂断中…', dot: 'warn' },
  error: { text: '实时语音 · 连接异常', dot: 'danger' },
 };

 function scrollBottom() {
  if (autoScroll) log.scrollTop = log.scrollHeight;
 }

 log.addEventListener('scroll', () => {
  autoScroll = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
 });

 function trimHistory() {
  while (log.childElementCount > 80) {
   log.firstElementChild.remove();
  }
 }

 function message(text, mine = false, { tag = '', emotionLabel = '' } = {}) {
  const p = document.createElement('p');
  p.className = mine ? 'mine' : 'answer';
  const body = document.createElement('span');
  body.textContent = mine ? text : companionText(text);
  p.appendChild(body);
  if (tag) {
   const t = document.createElement('span');
   t.className = 'vtag';
   t.textContent = tag;
   p.appendChild(t);
  }
  if (emotionLabel && emotionLabel !== '平和' && emotionLabel !== '平静') {
   const e = document.createElement('span');
   e.className = 'etag';
   e.textContent = emotionLabel;
   p.appendChild(e);
  }
  log.appendChild(p);
  trimHistory();
  scrollBottom();
  if (!mine && !voice.active) {
   orbi.expression('talk', Math.min(4100, 650 + text.length * 60));
  }
  return { p, body };
 }

 function systemNote(text) {
  const p = document.createElement('p');
  p.className = 'sys';
  p.textContent = companionText(text);
  log.appendChild(p);
  trimHistory();
  scrollBottom();
 }

 function upsertUserBubble({ turn, text, stableText, statusTag }) {
  const key = String(turn || ('u_' + Date.now()));
  let rec = userTurnBubbles.get(key);
  if (!rec) {
   const p = document.createElement('p');
   p.className = 'mine';
   const body = document.createElement('span');
   const tag = document.createElement('span');
   tag.className = 'vtag';
   p.appendChild(body);
   p.appendChild(tag);
   log.appendChild(p);
   trimHistory();
   rec = { p, body, tag };
   userTurnBubbles.set(key, rec);
  }

  rec.body.textContent = '';
  if (stableText && text.startsWith(stableText) && stableText.length < text.length) {
   rec.body.appendChild(document.createTextNode(stableText));
   const interim = document.createElement('span');
   interim.className = 'interim';
   interim.textContent = text.slice(stableText.length);
   rec.body.appendChild(interim);
  } else {
   rec.body.textContent = text;
  }

  rec.tag.textContent = statusTag || '';
  rec.tag.hidden = !statusTag;
  scrollBottom();
 }

 function upsertAssistantBubble({ runId, text, statusTag, kind, remove }) {
  const key = String(runId || '');
  if (!key) return;
  let rec = assistantRunBubbles.get(key);
  if (remove) {
   if (rec) {
    rec.p.remove();
    assistantRunBubbles.delete(key);
   }
   return;
  }
  if (!rec) {
   const p = document.createElement('p');
   p.className = 'answer';
   const body = document.createElement('span');
   body.textContent = '…';
   const tag = document.createElement('span');
   tag.className = 'vtag';
   p.appendChild(body);
   p.appendChild(tag);
   log.appendChild(p);
   trimHistory();
   rec = { p, body, tag, kind: kind || 'speech' };
   assistantRunBubbles.set(key, rec);
  }
  if (typeof text === 'string') {
   rec.body.textContent = companionText(text) || '…';
  }
  if (statusTag !== undefined) {
   const label = rec.kind === 'backchannel' && !statusTag ? '附和' : statusTag;
   rec.tag.textContent = label || '';
   rec.tag.className = 'vtag' + (label === '已打断' ? ' interrupted' : label === '回复中' ? ' live' : '');
   rec.tag.hidden = !label;
  }
  scrollBottom();
 }

 function choices(...items) {
  options.replaceChildren();
  for (const [title, fn] of items) {
   const b = document.createElement('button');
   b.type = 'button';
   b.textContent = title;
   b.onclick = () => {
    if (!panel.hidden) {
     fn();
     scrollBottom();
    }
   };
   options.appendChild(b);
  }
 }

 function renderSuggestions(suggestions) {
  if (!Array.isArray(suggestions) || !suggestions.length) {
   idleMenu();
   return;
  }
  const pairs = [];
  for (const s of suggestions.slice(0, 4)) {
   if (!s || !s.label) continue;
   if (s.action === 'send' && s.text) {
    pairs.push([s.label, () => answer(s.text)]);
   } else if (s.action === 'profile') {
    pairs.push([s.label, () => showProfileView('profile')]);
   } else if (s.action === 'directions') {
    pairs.push([s.label, directions]);
   } else if (s.action === 'play') {
    pairs.push([s.label, play]);
   } else if (s.action === 'guide' && s.zone) {
    pairs.push([s.label, () => follow(Number(s.zone))]);
   } else if (s.action === 'pre_game') {
    pairs.push([s.label, () => triggerProactiveInChat('pre_game')]);
   } else if (s.action === 'debrief') {
    pairs.push([s.label, () => triggerProactiveInChat('post_game')]);
   } else if (s.action === 'work_status') {
    pairs.push([s.label, () => message(context().work)]);
   } else if (s.action === 'close') {
    pairs.push([s.label, skip]);
   }
  }
  if (!pairs.length) {
   idleMenu();
   return;
  }
  choices(...pairs);
 }

 function showAlert(msg, { warn = false, showReconnect = false } = {}) {
  alertText.textContent = companionText(msg);
  alertBox.classList.toggle('warn', Boolean(warn));
  reconnectBtn.hidden = !showReconnect;
  alertBox.hidden = false;
 }

 function clearAlert() {
  alertBox.hidden = true;
 }

 function formatClock(totalSec) {
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
 }

 function startMeterLoop() {
  if (meterRaf) return;
  const tick = () => {
   if (panel.hidden && !voice.active) {
    meterRaf = 0;
    return;
   }
   const lv = voice.getLevels();
   micFill.style.width = `${Math.round(lv.mic * 100)}%`;
   outFill.style.width = `${Math.round(lv.out * 100)}%`;
   meterRaf = requestAnimationFrame(tick);
  };
  meterRaf = requestAnimationFrame(tick);
 }

 function stopMeterLoop() {
  if (meterRaf) {
   cancelAnimationFrame(meterRaf);
   meterRaf = 0;
  }
  micFill.style.width = '0%';
  outFill.style.width = '0%';
 }

 function syncTimer() {
  if (voice.active && voice.ready) {
   if (!timerInterval) {
    timerEl.textContent = formatClock(voice.getElapsedSec());
    timerInterval = setInterval(() => {
     timerEl.textContent = formatClock(voice.getElapsedSec());
    }, 1000);
   }
  } else {
   if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
   }
   if (!voice.active) timerEl.textContent = '00:00';
  }
 }

 function syncOrbiExpression(voiceState) {
  if (panel.hidden) return;
  if (voiceState === 'ai_speaking') orbi.expression('talk');
  else if (voiceState === 'thinking') orbi.expression('thinking');
  else if (voiceState === 'listening' || voiceState === 'user_speaking' || voiceState === 'interrupted') orbi.expression('listen');
  else orbi.expression();
 }

 function syncVoiceControls(snap) {
  const meta = VOICE_LABELS[snap.voiceState] || VOICE_LABELS.disconnected;
  if (snap.callActive || snap.voiceState !== 'disconnected') {
   statusText.textContent = snap.subText && ['connecting', 'reconnecting', 'error'].includes(snap.voiceState)
    ? snap.subText
    : meta.text;
   statusDot.className = 'vdot ' + meta.dot;
  } else {
   statusText.textContent = llmConfigured ? `智能陪伴 · ${llmModel}` : meta.text;
   statusDot.className = 'vdot ' + (llmConfigured ? 'ok' : '');
  }

  if (snap.closing) {
   callBtn.textContent = '挂断中…';
   callBtn.className = 'vbtn hangup';
   callBtn.disabled = true;
  } else if (snap.callActive) {
   callBtn.textContent = '挂断语音';
   callBtn.className = 'vbtn hangup';
   callBtn.disabled = false;
  } else {
   callBtn.textContent = '开始语音对话';
   callBtn.className = 'vbtn call';
   callBtn.disabled = false;
  }

  const ready = snap.callActive && snap.bridgeReady && !snap.closing;
  muteBtn.disabled = !ready;
  muteBtn.setAttribute('aria-pressed', String(snap.muted));
  muteBtn.textContent = snap.muted ? '取消静音' : '静音';
  muteBtn.classList.toggle('active', snap.muted);

  interruptBtn.disabled = !snap.aiActive;
  scenarioSelect.disabled = snap.callActive;
  apiBaseInput.disabled = snap.callActive;

  $('minimizeCall').hidden = !ready;
  box.placeholder = ready
   ? '语音连线中，可直接开口说，也可在这里打字发送…'
   : '直接打字和小饼聊，或点上方「开始语音对话」…';

  syncOrbiExpression(snap.voiceState);
  syncTimer();
  if (snap.callActive && !panel.hidden) startMeterLoop();
  else stopMeterLoop();

  if (wasVoiceActive && !snap.callActive) {
   // Voice call just finished: refresh profile after server finishes async extraction
   setTimeout(() => refreshProfileSnapshot(), 2200);
  }
  wasVoiceActive = Boolean(snap.callActive);
 }

 const voice = window.createMossVoiceClient({
  onStateChange: snap => {
   window.entryVoice.update(snap);
   room?.state(snap);
   syncVoiceControls(snap);
   if (snap.callActive && snap.bridgeReady) liveMenu();
   else if (!snap.callActive && !panel.hidden && profileView.hidden) idleMenu();
  },
  onUserTranscript: data => {
   upsertUserBubble(data);
   room?.caption(data,true);
   opening?.hear(data);
  },
  onAssistantTranscript: data => {
   upsertAssistantBubble(data);
   room?.caption(data,false);
   opening?.hearQuestion(data)
  },
  onSystemNote: systemNote,
  onAlert: info => {
   window.entryVoice.failed(info.message);
   showAlert(info.message, info);
  },
  onClearAlert: clearAlert,
  onVoiceChanged: voiceId => {
   if (voiceSelect && voiceId) voiceSelect.value = voiceId;
  },
  onReady: data => {
   if (!data.resumed && !greetTriggered) {
    greetTriggered = true;
    orbi.react(true);
    const uname = snapshot?.user?.display_name || '';
    opening?.interview(interviewHost);
    const modeHint = room?.deeper
     ? '对方想继续深入聊职业规划。先问一件具体经历，再围绕他在意的工作条件追问，一次只问一件。'
     : interviewHost
     ? '请按第一阶段偏好小访谈的开场白开始，说出 Q1 的三个简短口语选项，然后等对方回答。'
     : introCall
     ? '请像初次见面那样，欢迎对方来到湾畔。你是小饼，可以陪对方聊职业方向。用两三句自然的口语，先让对方随意说说称呼、专业和感兴趣的事，可以不说。等对方回答。'
     : mode === 'post_game'
     ? '用户刚完成职业试玩并进入下班复盘，请结合上下文里的最近游戏行为，温暖开启复盘对话（2-4句，只问1个问题）。'
     : mode === 'pre_game'
      ? '用户在家收到律所实习邮件，请结合已知画像温暖引导他怎么开始试玩（2-4句，只问1个问题）。'
      : uname
       ? `请以温暖松弛的口语向刚接通语音的“${uname}”打个简短招呼，如有过往记忆可自然承接，并抛出 1 个核心问题（2-4 句话）。`
       : '请以温暖松弛的口语向刚接通语音的朋友打个简短招呼，并自然抛出第 1 个核心问题（2-4 句话，只问 1 个问题）。';
    const goal=introCall&&!room?.deeper?'先说明目的是聊兴趣和职业规划，帮助对方找想体验的工作，随时可以点结束对话。':'';
    voice.triggerResponse('你的名字是小饼。'+goal+modeHint, { interrupt: false });
   }
  },
 });

 const agentApi = window.createOrbiAgentClient({
  getApiBase: () => voice.getApiBase(),
  getUserId: () => voice.getUserId(),
 });

 function syncSnapshotUI(nextSnap) {
  if (!nextSnap||!bootstrapped) return;
  snapshot = nextSnap;
  const stats = snapshot.stats || {};
  const pendingReview = (stats.inferred_count || 0) + (stats.conflict_count || 0);
  const totalItems = (stats.confirmed_count || 0) + (stats.inferred_count || 0);
  if (pendingReview > 0) {
   profileBadge.textContent = String(pendingReview);
   profileBadge.title = `有 ${pendingReview} 条待核对推测/变更`;
   profileBadge.hidden = false;
  } else if (totalItems > 0) {
   profileBadge.textContent = String(totalItems);
   profileBadge.title = `已记录 ${totalItems} 条档案项`;
   profileBadge.hidden = false;
  } else {
   profileBadge.hidden = true;
  }

  const consent = snapshot.user?.consent || {};
  consentBar.hidden = Boolean(consent.decided) || !profileView.hidden;

  if (!profileView.hidden) {
   renderProfileView();
  }
 }

 // A hosted launch uses the same client, meters and call controls as the chat.
 // No profile, draft or gameplay context is attached to an opening call.
 let introCall = false;
 window.entryVoice.bind(voice, async probe => {
  if (voice.active || voice.closing) return;
  interviewHost=Boolean(probe?.info?.moss_prompt_loaded);
  introCall = true;
  greetTriggered = false;
  $('voiceBar').hidden = false;
  await voice.start({mode:'pre_game', muted:true});
 }, probe => connectBackend(probe));
 const sameOrigin = () => /^https?:$/.test(location.protocol) && voice.getApiBase()===location.origin;
 let manuallyOffline=false;
 function enter() {
  if (!window.entryVoice.enabled) return;
  manuallyOffline=false;
  open();
  mode='free';
  idleMenu();
  $('voiceBar').hidden=false;
  // Opening the panel and the voice session is one gesture. No second LLM
  // greeting competes with the live session or delays a microphone prompt.
  return window.entryVoice.begin().then(async () => {
   room?.connected(voice.active&&!voice.closing);
   if (panel.hidden || !profileView.hidden || voice.active || log.childElementCount) return;
   if (ready() && llmConfigured) await triggerProactiveInChat('greeting');
   else message('你好，我是小饼。想先聊聊你对哪种工作好奇，还是直接去看看手机上的实习消息？');
  });
 }

 const profile={name:'',stage:'',aim:''};
 const connect=$('connectAgent');
 const ready=()=>bootstrapped&&navigator.onLine!==false;
 let pendingConsent=false,shareGame=false;
 const mayShare=()=>ready()&&!pendingConsent&&shareGame&&snapshot?.user?.consent?.game===true&&!!window.LESSON&&window.LESSON===window.BUNDLED_LESSON;
 function localState(){
  if(voice.active)return;
  $('voiceBar').hidden=false;
  $('profileLabel').textContent='我的信息';
  statusText.textContent='本局陪伴';
  statusDot.className='vdot';
  backendHint.textContent=location.protocol==='file:'
   ? '这是离线页面。请在游戏目录运行 python start.py，在自动打开的页面使用小饼的语音与档案。'
   : '可在这里连接小饼语音、文字对话与档案服务。';
  connect.textContent='连接服务';
  consentBar.hidden=profileBadge.hidden=true;
  box.placeholder='试试问「怎么走」「笔记进度」或「下一步」…';
 }
 function localReply(trigger){
  const day=context();
  if(trigger==='post_game'&&day.review){
   message(day.work+' 回想一下，哪一个环节最让你想再试一次？',false,{tag:'本局回顾'});
  }else if(trigger==='post_game'&&day.reflect){
   mode='local_review';
   message(day.work+'\n回想一下，哪一步你还愿意再做一次？',false,{tag:'本局回顾'});
   return choices(...['再追问','对照材料','都不想','还不确定'].map(s=>[s,()=>localReflection(s)]),['回到手记',skip])
  }else if(trigger==='pre_game'){
   message('诉讼组找证据，帮工厂追款。非诉组查公司，帮买方谈收购。');
   if(day.mail)return choices(['打开录用邮件',()=>{skip();day.mail()}],['回到窗边',skip])
  }else message(day.greet+' '+day.hint);
  idleMenu()
 }
 function localReflection(choice){
  const save=context().reflect;
  if(!save)return idleMenu();
  message(choice,true);save(choice);
  const reply={
   '再追问':'回到初访记录，看看还有哪个问题没问。想好后，点手记里的「重试访谈」。',
   '对照材料':'试试把招聘沟通和合同并排放好，看看两份材料各自写了什么。点「重试对照」就能接着做。',
   '都不想':'那今天就到这里吧。可以导出底稿，再回家翻翻今天的手记。',
   '还不确定':'不用现在做决定。回家翻手记，看看今天哪些原话让你停下来多看了一遍。'
  };
  message(reply[choice]);mode='free';
  choices(['回到手记',skip],['换个选择',()=>localReply('post_game')])
 }
 let linking=0;
 function disconnect(){
  window.entryVoice.cancel();
  linking++;bootstrapped=llmConfigured=hydratedFromDb=interviewHost=false;
  snapshot=null;ephemeralHistory.length=0;shareGame=pendingConsent=false;
  consentAcceptBtn.disabled=consentDeclineBtn.disabled=false;
  chatAbort?.abort();chatAbort=null;textStreaming=sendBtn.disabled=false;
  profileBody.replaceChildren();clearAlert();
  if(voice.active)voice.stop({sendClose:true});
  showChatView();localState();idleMenu()
 }
 connect.onclick=()=>{
  manuallyOffline=bootstrapped;
  if(bootstrapped)disconnect();else connectBackend()
 };
 async function connectBackend(checked){
  if(bootstrapped || connect.disabled)return;
  if(navigator.onLine===false){localState();backendHint.textContent='当前离线，可以继续在本机完成练习。';return}
  const id=++linking;
  connect.disabled=true;apiBaseInput.disabled=true;
  backendHint.textContent='正在检查 '+voice.getApiBase()+' …';
  try{
   const probe=checked||await refreshBackendHealth();
   if(!probe?.ok||id!==linking||probe.base!==voice.getApiBase())return;
   if(checked)describeHealth(probe);
   const hello=await bootstrapAgent(id);
   if(id!==linking)return;
   if(!hello){
    const note=backendHint.textContent;
    localState();backendHint.textContent=note+' · 档案服务未就绪';return
   }
   $('voiceBar').hidden=false;
   $('profileLabel').textContent='我的档案';
   connect.textContent='断开服务';
   if(llmConfigured&&!voice.active)box.placeholder='直接打字和小饼聊…';
   if (mode==='first') mode='free';
   if (voice.ready) liveMenu();else if(!voice.active) idleMenu();
   return true
  }catch{
   localState();backendHint.textContent='没有连接成功，可检查服务地址。'
  }finally{
   connect.disabled=false;apiBaseInput.disabled=voice.active||textStreaming
  }
 };

 async function bootstrapAgent(id) {
  try {
   const res = await agentApi.bootstrap();
   if (id!==linking) return null;
   bootstrapped = true;
   shareGame=res.snapshot?.user?.consent?.game===true;
   llmConfigured = Boolean(res.llm_configured);
   llmModel = res.llm_model || 'deepseek-flash';
   syncSnapshotUI(res.snapshot);

   // Hydrate persisted recent messages once on page load if user opted in
   const recent = res.snapshot?.recent_messages || [];
   if (!hydratedFromDb && res.snapshot?.user?.consent?.memory && recent.length && !log.childElementCount) {
    hydratedFromDb = true;
    systemNote('已载入你上次的对话记忆（可在「我的档案 → 授权与隐私」随时关闭或清空）。');
    for (const m of recent.slice(-12)) {
     message(m.content, m.role === 'user', { tag: m.channel === 'voice' ? '语音' : '' });
    }
   }
   if (!voice.active) {
    statusText.textContent = llmConfigured ? `智能陪伴 · ${llmModel}` : '本机档案已连接';
    statusDot.className = 'vdot ' + (llmConfigured ? 'ok' : 'warn');
   }
   return res;
  } catch (err) {
   console.debug('[companion] bootstrap failed:', err?.message);
   return null;
  }
 }

 async function refreshProfileSnapshot() {
  if (!ready()) return;
  const request=linking;
  try {
   const res = await agentApi.getProfile();
   if(request!==linking)return;
   if (res?.snapshot) syncSnapshotUI(res.snapshot);
   return res?.snapshot || null;
  } catch {
   return null;
  }
 }

 // Sync saved settings into controls
 function loadSettingsUI() {
  const cfg = voice.getSettings();
  if (voiceSelect) voiceSelect.value = cfg.voiceId;
  if (scenarioSelect) scenarioSelect.value = cfg.scenario;
  if (speedSelect) speedSelect.value = cfg.speed;
  if (apiBaseInput) apiBaseInput.value = cfg.apiBase;
 }
 loadSettingsUI();

 async function refreshBackendHealth() {
  const request=linking;
  const res = await voice.checkHealth();
  if(request!==linking)return null;
  if (!res.ok) {
   backendHint.textContent = `未连通后端（${res.base}），请先在 backend/ 启动 FastAPI 服务。`;
   if (!voice.active) {
    statusText.textContent = '智能陪伴 · 后端未启动';
    statusDot.className = 'vdot warn';
   }
   return res;
  }
  return describeHealth(res);
 }
 function describeHealth(res) {
  const info = res.info || {};
  interviewHost = Boolean(info.moss_prompt_loaded);
  llmConfigured = Boolean(info.llm_configured);
  llmModel = info.llm_model || 'deepseek-flash';

  const voiceOk = Boolean(info.api_key_configured && info.skill_loaded);
  if (!info.skill_loaded) {
   backendHint.textContent = `已连通 ${res.base}，但未找到 socratic-career-midwife 技能目录。`;
   showAlert('服务端缺少 socratic-career-midwife 技能文件，请检查 SKILL_DIR 配置。', { warn: false });
  } else {
   const parts = [
    llmConfigured ? `文字对话 ${llmModel} 就绪` : '文字模型未配置',
    voiceOk ? `小饼语音就绪` : '语音服务暂未配置',
    'SQLite 本地记忆已挂载',
   ];
   backendHint.textContent = parts.join(' · ');
   clearAlert();
   if (!voice.active) {
    statusText.textContent = llmConfigured ? `智能陪伴 · ${llmModel}` : '实时语音 · 就绪';
    statusDot.className = 'vdot ok';
   }
  }
  return res;
 }

 async function startVoiceSession() {
  if (voice.active || voice.closing) return;
  if(window.entryVoice.pending||connect.disabled)return;
  if(!ready() && !sameOrigin()){
   settingsBox.hidden=false;cfgBtn.setAttribute('aria-expanded','true');localState();return
  }
  const request=linking;
  const probe=await voice.checkHealth();
  if(panel.hidden||voice.active||voice.closing||request!==linking||probe.base!==voice.getApiBase())return;
  if(!probe.ok||probe.info?.service!=='orbi-moss-live')return showAlert('没有连上小饼，请运行 python start.py。');
  interviewHost=Boolean(probe.info.moss_prompt_loaded);
  if(!ready()){manuallyOffline=false;connectBackend(probe)}
  if(!probe.info.api_key_configured)return showAlert('小饼语音暂未配置，可以先打字。');
  if(!probe.info.skill_loaded)return showAlert('缺少语音技能，请检查 SKILL_DIR。');
  showChatView();
  introCall = false;
  greetTriggered = false;
  if (mode === 'first') mode = 'free';
  const sceneText = mayShare()?context().greet:'';
  await voice.start({
   userName: snapshot?.user?.display_name || '',
   userStage: '',userAim: '',
   sceneContext: sceneText,
   mode: mode || 'free',
  });
 }

 // Top-layer support when attachment dialog is open
 const reading = $('reading');
 const hosts = [$('chatShade'), $('pet'), panel];
 const marks = hosts.map(node => {
  const slot = document.createComment('小饼');
  node.before(slot);
  return slot;
 });
 let modal = false;

 function block(on) {
  if (on) modal = !!reading?.open;
  if (modal) {
   for (let i = 0; i < hosts.length; i++) {
    if (on) reading.appendChild(hosts[i]);
    else marks[i].after(hosts[i]);
   }
   for (const id of ['backread', 'readingChat', 'pagebody']) $(id).inert = on;
  }
  for (const e of document.querySelectorAll('body > :not(#chatShade,#conversation,#openingRoom,#pet,#vignette,#reading,#utilities,script)')) {
   e.inert = on;
  }
 }

 function showChatView() {
  profileView.hidden = true;
  chatView.hidden = false;
  panel.classList.remove('wide');
  if(!panel.hidden)orbi.focus?.(true);
  const consent = snapshot?.user?.consent;
  consentBar.hidden = !consent || Boolean(consent.decided);
 }

 function showProfileView(tab = activeProfileTab) {
  if(!ready()){info();return}
  activeProfileTab = tab;
  chatView.hidden = true;
  consentBar.hidden = true;
  profileView.hidden = false;
  panel.classList.add('wide');
  if(!panel.hidden)orbi.focus?.(true);
  for (const btn of profileView.querySelectorAll('.ptab')) {
   const isAct = btn.dataset.ptab === activeProfileTab;
   btn.classList.toggle('active', isAct);
   btn.setAttribute('aria-selected', String(isAct));
  }
  renderProfileView();
  refreshProfileSnapshot();
 }

 function renderProfileView() {
  if (!snapshot) {
   profileBody.innerHTML = '<p class="sub">正在连接本地档案库…</p>';
   return;
  }

  if (activeProfileTab === 'profile') {
   const stats = snapshot.stats || {};
   const dims = snapshot.dimensions || [];
   const dimOptions = dims.map(d => `<option value="${esc(d.id)}">${esc(d.label)}</option>`).join('');

   let html = `
    <div class="pstats">
     <span>已确认 <b>${esc(stats.confirmed_count || 0)}</b></span>
     <span>· 待验证推测 <b>${esc(stats.inferred_count || 0)}</b></span>
     ${stats.conflict_count ? `<span>· 待确认变更 <b>${esc(stats.conflict_count)}</b></span>` : ''}
     <span>· 区分「用户明确表达」与「系统推测」</span>
    </div>
    <details>
     <summary>+ 手动补充一条职业档案信息</summary>
     <form id="manualAddForm" class="paddForm">
      <select name="dimension">${dimOptions}</select>
      <input name="key" maxlength="40" placeholder="条目名，如：专业、意向城市" required />
      <input name="value" class="full" maxlength="220" placeholder="具体内容，如：法学大三，希望留在长三角…" required />
      <button type="submit" class="prime full">保存为已确认信息</button>
     </form>
    </details>
   `;

   for (const dim of dims) {
    const items = dim.items || [];
    html += `<div class="pdim">
     <div class="pdimHead"><h4>${esc(dim.label)}</h4><small>${esc(dim.description)}</small></div>`;
    if (!items.length) {
     html += '<p class="pempty">暂未记录，聊天或试玩后会自动提取，也可上方手动补充。</p>';
    } else {
     for (const item of items) {
      const hasConflict = Boolean(item.conflict_value);
      const cls = hasConflict ? 'conflict' : item.status === 'inferred' ? 'inferred' : 'confirmed';
      const badgeText = hasConflict
       ? '待确认变更'
       : item.status === 'confirmed'
        ? '用户明确表达 · 已确认'
        : `系统推测 · 待验证 (${Math.round((item.confidence || 0.65) * 100)}%)`;
      html += `<div class="pitem ${cls}" data-item-id="${esc(item.id)}">
       <div class="pitemTop">
        <span class="pitemKey">${esc(item.key)}</span>
        <span class="pstatus ${cls}">${badgeText}</span>
       </div>
       <div class="pitemVal">${esc(item.value)}</div>
       ${hasConflict ? `<div class="pitemMeta">新线索：「${esc(item.conflict_value)}」</div>` : ''}
       ${item.evidence_quote ? `<div class="pitemMeta">依据：「${esc(item.evidence_quote)}」</div>` : ''}
       ${item.verify_question && item.status !== 'confirmed' ? `<div class="pitemMeta">待求证：${esc(item.verify_question)}</div>` : ''}
       <div class="pitemOps">
        ${hasConflict ? `<button type="button" class="ok" data-pop="accept_conflict" data-id="${esc(item.id)}">更新为新线索</button><button type="button" data-pop="dismiss_conflict" data-id="${esc(item.id)}">保留原值</button>` : ''}
        ${!hasConflict && item.status === 'inferred' ? `<button type="button" class="ok" data-pop="confirm" data-id="${esc(item.id)}">确认属实</button><button type="button" data-pop="reject" data-id="${esc(item.id)}">不太符合</button>` : ''}
        <button type="button" data-pop="edit" data-id="${esc(item.id)}" data-val="${esc(item.value)}">编辑</button>
        <button type="button" class="danger" data-pop="delete" data-id="${esc(item.id)}">删除</button>
       </div>
      </div>`;
     }
    }
    html += '</div>';
   }
   profileBody.innerHTML = html;
   return;
  }

  if (activeProfileTab === 'memories') {
   const memories = snapshot.memories || [];
   const runs = snapshot.game_runs || [];
   const kindLabels = {
    session_summary: '对话记忆摘要',
    game_reflection: '职业试玩复盘',
    micro_experiment: '14 天微行动实验',
    career_milestone: '职业探索节点',
   };

   let html = '<div class="pstats"><span>长期记忆与持续陪伴记录，小饼会在下次聊天和试玩前后自动结合这些上下文。</span></div>';
   if (!memories.length) {
    html += '<p class="pempty">还没有长期记忆摘要。开启记忆授权并聊上几轮，或完成一次试玩复盘后会自动沉淀。</p>';
   } else {
    for (const m of memories) {
     const done = m.status === 'done';
     html += `<div class="pmem ${done ? 'done' : ''}">
      <div class="pmemHead">
       <b>${esc(m.title)}</b>
       <span class="pstatus ${done ? 'confirmed' : 'inferred'}">${esc(kindLabels[m.kind] || m.kind)}${done ? ' · 已完成' : ''}</span>
      </div>
      <p>${esc(m.summary)}</p>
      ${m.due_hint ? `<div class="pitemMeta">跟进提示：${esc(m.due_hint)}</div>` : ''}
      <div class="pitemOps">
       <button type="button" class="ok" data-mop="${done ? 'reopen' : 'done'}" data-id="${esc(m.id)}">${done ? '标为进行中' : '标为已完成'}</button>
       <button type="button" class="danger" data-mop="delete" data-id="${esc(m.id)}">删除</button>
      </div>
     </div>`;
    }
   }

   if (runs.length) {
    html += '<div class="pdim"><div class="pdimHead"><h4>最近职业试玩记录</h4><small>用于游戏后复盘</small></div>';
    const statusLabels={in_progress:'跟岗中',handed_off:'已交稿',evening:'下班复盘',debriefed:'已复盘'};
    for (const r of runs.slice(0, 3)) {
     const shift=['ORBIT-L','ORBIT-M'].includes(r.pack_id);
     html += `<div class="pitem confirmed">
      <div class="pitemTop">
       <span class="pitemKey">${esc(r.pack_title || r.pack_id)}</span>
       <span class="pstatus confirmed">${esc(statusLabels[r.status]||r.status)}</span>
      </div>
      <div class="pitemMeta">${shift?'已作答':('切入：'+(r.entry_choice==='material'?'先翻材料':r.entry_choice==='person'?'先听当事人':'自由进入')+' · 追问')} ${esc((r.asked || []).length)} 项 · 摘录 ${esc(r.evidence_count || 0)} 份 · 交稿 ${esc(r.draft_count || 0)} 次${r.pref ? ` · 下班自评「${esc(r.pref)}」` : ''}</div>
     </div>`;
    }
    html += '</div>';
   }
   profileBody.innerHTML = html;
   return;
  }

  // Privacy & consent tab
  const u = snapshot.user || {};
  const c = u.consent || {};
  profileBody.innerHTML = `
   <div class="pprivacy">
    <div class="pnameRow">
     <input id="privacyNameInput" maxlength="24" placeholder="想让小饼怎么称呼你？" value="${esc(u.display_name || '')}" />
     <button id="privacyNameSave" type="button" class="prime">保存称呼</button>
    </div>
    <label class="ptoggle">
     <input id="chkConsentMem" type="checkbox" ${c.memory ? 'checked' : ''} />
     <span><b>保存多轮对话与长期记忆</b><br><small>跨页面保留近期对话、阶段摘要和 14 天微行动进度（存放在本地 SQLite）。</small></span>
    </label>
    <label class="ptoggle">
     <input id="chkConsentProf" type="checkbox" ${c.profile ? 'checked' : ''} />
     <span><b>从自然对话提取 8 维职业画像</b><br><small>分开显示你说过的内容和等你确认的观察，用来回顾职业探索。</small></span>
    </label>
    <label class="ptoggle">
     <input id="chkConsentGame" type="checkbox" ${c.game ? 'checked' : ''} />
     <span><b>记录职业试玩行为用于复盘</b><br><small>把追问、材料对照、交稿和下班自评同步给小饼，用于生成个性化复盘。</small></span>
    </label>
    <div class="pitemMeta">本地身份标识：<code>${esc(u.user_id || '')}</code> · 已存消息 ${esc(snapshot.stats?.message_count || 0)} 条</div>
    <div class="pdangerRow">
     <button id="exportProfileBtn" type="button" class="secondary">导出档案 JSON</button>
     <button id="clearMsgsOnlyBtn" type="button" class="secondary">仅清空对话记录</button>
     <button id="wipeAllBtn" type="button" class="danger">彻底删除全部记忆与档案</button>
    </div>
   </div>
  `;
 }

 profileBody.addEventListener('submit', async e => {
  if (e.target.id !== 'manualAddForm') return;
  e.preventDefault();
  const fd = new FormData(e.target);
  const dimension = String(fd.get('dimension') || '');
  const key = String(fd.get('key') || '').trim();
  const value = String(fd.get('value') || '').trim();
  if (!key || !value) return;
  try {
   const res = await agentApi.addProfileItem({ dimension, key, value, status: 'confirmed' });
   syncSnapshotUI(res.snapshot);
   window.feedback?.('已保存到你的职业档案。');
  } catch (err) {
   showAlert('保存失败：' + err.message, { warn: true });
  }
 });

 profileBody.addEventListener('click', async e => {
  const popBtn = e.target.closest('[data-pop]');
  if (popBtn) {
   const op = popBtn.dataset.pop;
   const id = Number(popBtn.dataset.id);
   try {
    let res = null;
    if (op === 'confirm') res = await agentApi.updateProfileItem(id, { status: 'confirmed' });
    else if (op === 'reject') res = await agentApi.updateProfileItem(id, { status: 'rejected' });
    else if (op === 'accept_conflict') res = await agentApi.updateProfileItem(id, { acceptConflict: true });
    else if (op === 'dismiss_conflict') res = await agentApi.updateProfileItem(id, { dismissConflict: true });
    else if (op === 'edit') {
     const nextVal = prompt('修改这条档案内容：', popBtn.dataset.val || '');
     if (nextVal === null || !nextVal.trim()) return;
     res = await agentApi.updateProfileItem(id, { value: nextVal.trim(), status: 'confirmed' });
    } else if (op === 'delete') {
     res = await agentApi.deleteProfileItem(id);
    }
    if (res?.snapshot) syncSnapshotUI(res.snapshot);
   } catch (err) {
    showAlert('操作失败：' + err.message, { warn: true });
   }
   return;
  }

  const mopBtn = e.target.closest('[data-mop]');
  if (mopBtn) {
   const op = mopBtn.dataset.mop;
   const id = Number(mopBtn.dataset.id);
   try {
    let res = null;
    if (op === 'done') res = await agentApi.updateMemory(id, { status: 'done' });
    else if (op === 'reopen') res = await agentApi.updateMemory(id, { status: 'active' });
    else if (op === 'delete') res = await agentApi.deleteMemory(id);
    if (res?.snapshot) syncSnapshotUI(res.snapshot);
   } catch (err) {
    showAlert('操作失败：' + err.message, { warn: true });
   }
   return;
  }

  if (e.target.id === 'privacyNameSave') {
   const val = $('privacyNameInput')?.value?.trim() || '';
   try {
    const res = await agentApi.updateConsent({ displayName: val });
    syncSnapshotUI(res.snapshot);
    window.feedback?.(val ? `已保存称呼「${val}」。` : '已清空称呼。');
   } catch (err) {
    showAlert('保存称呼失败：' + err.message, { warn: true });
   }
   return;
  }

  if (e.target.id === 'exportProfileBtn' && snapshot) {
   const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
   const a = document.createElement('a');
   a.href = URL.createObjectURL(blob);
   a.download = 'orbi_career_profile.json';
   a.click();
   setTimeout(() => URL.revokeObjectURL(a.href), 1500);
   return;
  }

  if (e.target.id === 'clearMsgsOnlyBtn') {
   if (!confirm('确认仅清空对话记录？（你的 8 维职业档案和长期记忆会保留）')) return;
   try {
    const res = await agentApi.clearMessages();
    ephemeralHistory.length = 0;
    userTurnBubbles.clear();
    assistantRunBubbles.clear();
    log.replaceChildren();
    syncSnapshotUI(res.snapshot);
    window.feedback?.('对话记录已清空。');
   } catch (err) {
    showAlert('清空失败：' + err.message, { warn: true });
   }
   return;
  }

  if (e.target.id === 'wipeAllBtn') {
   if (!confirm('确认彻底删除你在本地的全部对话、8 维职业档案、长期记忆与试玩记录？此操作不可撤销。')) return;
   try {
    shareGame=false;
    const res = await agentApi.wipeAllData();
    opening?.forget();
    ephemeralHistory.length = 0;
    userTurnBubbles.clear();
    assistantRunBubbles.clear();
    log.replaceChildren();
    hydratedFromDb = false;
    syncSnapshotUI(res.snapshot);
    window.feedback?.('已彻底删除所有个人记录与档案。');
   } catch (err) {
    showAlert('删除失败：' + err.message, { warn: true });
   }
  }
 });

 // A late reply from a different connection must never re-authorize
 // this session. Revocation blocks outgoing progress immediately, even
 // if the server is slow or unavailable.
 async function consentChoice(next,note=''){
  if(!ready()||pendingConsent)return;
  const request=linking;
  shareGame=false;pendingConsent=true;
  consentAcceptBtn.disabled=consentDeclineBtn.disabled=true;
  const checks=profileBody.querySelectorAll('input[id^=chkConsent]');
  for(const e of checks)e.disabled=true;
  try{
   const res=await agentApi.updateConsent(next);
   if(request!==linking)return;
   shareGame=next.game===true&&res.snapshot?.user?.consent?.game===true;
   // Server history and the explicitly confirmed local letter are independent.
   syncSnapshotUI(res.snapshot);
   if(note)systemNote(note)
  }catch(err){
   if(request===linking)showAlert('设置没有保存，本次暂停同步练习记录。'+err.message,{warn:true})
  }finally{
   if(request===linking){
    pendingConsent=false;consentAcceptBtn.disabled=consentDeclineBtn.disabled=false;
    for(const e of checks)e.disabled=false
   }
  }
 }
 profileBody.addEventListener('change', e => {
  if (!['chkConsentMem','chkConsentProf','chkConsentGame'].includes(e.target.id)) return;
  consentChoice({
   memory: Boolean($('chkConsentMem')?.checked),
   profile: Boolean($('chkConsentProf')?.checked),
   game: Boolean($('chkConsentGame')?.checked)
  })
 });

 function close(keepCall=false) {
  if (panel.hidden) return;
  if(!keepCall){
   window.entryVoice.cancel();
   clearAlert();
  }
  if (chatAbort) {
   try { chatAbort.abort(); } catch {}
   chatAbort = null;
   textStreaming = sendBtn.disabled = false;
  }
  stopMeterLoop();
  showChatView();
  panel.hidden = $('chatShade').hidden = true;
  box.blur();
  block(false);
  resume();
  document.body.classList.remove('chatting');
  $(modal && reading?.open ? 'readingChat' : 'companion').focus({ preventScroll: true });
  modal = false;
  orbi.expression();
  orbi.clock();
  orbi.focus?.(false);
 }

 function open() {
  if (!panel.hidden) return;
  freeze();
  block(true);
  showChatView();
  panel.hidden = $('chatShade').hidden = false;
  document.body.classList.add('chatting');
  if(voice.active)startMeterLoop();
  if (orbi.away) $('petBack').click();
  if (orbi.quiet) orbi.sleep(false);
  orbi.focus?.(true);
  orbi.clock();
  scrollBottom();
  if(!ready()){localState();if(mode==='local_review')idleMenu()}
 }

 function idleMenu() {
  const here=context();
  if(here.field&&!voice.active){
   mode='free';
   const f=here.field;
   box.placeholder=here.advice?'想试哪份工作？':here.navigating?'想去哪里？':'问术语、选项或下一步…';
   const go=n=>()=>{close(true);here.move(n)};
   if(here.navigating){
    choices(['回办公室',go(3)],['去街道',go(2)],['去栈桥',go(4)],['回到现场',go(0)]);return
   }
   const explain=()=>message(f.detail);
   const actions=here.advice?[['我的建议',()=>message(here.advice)],['看工作记录',()=>message(here.work)]]:
    [[f.ask||'为什么？',explain],...(here.showExample?[['看带教示范',()=>{close(true);here.showExample()}]]:[]),
    ...(here.mail?[['拆开录用信',()=>{close(true);here.mail()}]]:[['下一步',()=>message(here.hint)]])];
   choices(...actions,['回到现场',()=>close(true)]);return
  }
  if(!ready()){
   mode='free';box.placeholder='试试问「怎么走」「笔记进度」或「下一步」…';
   choices(['下一步',()=>{message(context().hint);idleMenu()}],['帮我带路',directions],['动一动',play],['直接探索',skip]);return
  }
  const hasGame = (snapshot?.stats?.game_run_count || 0) > 0;
  const items = [
   ['帮我选试玩方向', () => triggerProactiveInChat('pre_game')],
  ];
  if (hasGame || context().review) items.push(['复盘刚才的试玩', () => triggerProactiveInChat('post_game')]);
  items.push(['帮我带路', directions], ['动一动', play], ['直接探索', skip]);
  choices(...items);
 }

 function liveMenu() {
  if(interviewHost){
   const here=context();
   choices(
    ...(here.coach||here.advice?[['解释眼前的事',()=>message(here.advice||here.coach)]]:[]),
    ['让小饼接着问',()=>voice.triggerResponse('请按第一阶段偏好小访谈进度继续当前未完成的问题。只问一题，给三个简短口语选项。若 Q10 已经完成，请说出固定收尾提示。')],
    ['还有几题',()=>voice.triggerResponse('请告知正在第几题、还差几题，并接回当前题的三个选项。完成后提醒开启下一段旅程。',{interrupt:true})],
    ['查看我的档案',()=>showProfileView('profile')],['挂断并探索',skip]
   );
   return
  }
  choices(
   ['让小饼接着问', () => voice.triggerResponse('请自然接话，用简短温暖的 2-4 句口语继续推进职业方向探索，并只问 1 个核心问题。', { interrupt: false })],
   ['帮我做个总结', () => voice.triggerResponse('用户希望现在进入收尾总结阶段，请先用 60 秒左右温暖口语做镜像复述、工作生态特征和 1 个两周最小行动实验。', { interrupt: true })],
   ['查看我的档案', () => showProfileView('profile')],
   ['挂断并探索', skip]
  );
 }

 async function triggerProactiveInChat(trigger, extraNote = '') {
  showChatView();
  if(!ready()||!llmConfigured||window.LESSON!==window.BUNDLED_LESSON||(trigger==='post_game'&&!mayShare()))return localReply(trigger);
  const request=linking;
  if (trigger==='post_game'){
   await events;
   if(panel.hidden||request!==linking||!mayShare())return;
  }
  if (trigger === 'pre_game') mode = 'pre_game';
  else if (trigger === 'post_game') mode = 'post_game';
  orbi.expression('thinking', 2400);
  const placeholder = message('小饼正在整理思路…');
  try {
   const res = await agentApi.proactive({
    trigger,
    scene: mayShare()?context().greet:'',
    packId: mayShare()?window.LESSON.id:'',
    extraNote,
    saveToHistory: snapshot?.user?.consent?.memory===true,
   });
   if(request!==linking||panel.hidden){placeholder.p.remove();return}
   placeholder.body.textContent = companionText(res.message) || '我在，想从哪儿聊起？';
   orbi.expression(res.expression || 'talk', 2600);
   if (res.mode) mode = res.mode;
   if (!snapshot?.user?.consent?.memory && res.message) {
    ephemeralHistory.push({ role: 'assistant', content: res.message });
   }
   renderSuggestions(res.suggestions);
   scrollBottom();
  } catch (err) {
   if(request!==linking||panel.hidden){placeholder.p.remove();return}
   placeholder.body.textContent = trigger === 'post_game'
    ? '今天哪件事最顺手，哪件最累？'
    : '我是小饼。你对哪份工作好奇？';
   idleMenu();
  }
 }

 async function greeting() {
  open();
  mode = 'free';
  orbi.react(true);
  if (!log.childElementCount) {
   await triggerProactiveInChat('greeting');
  } else if (snapshot?.memories?.length) {
   await triggerProactiveInChat('greeting');
  } else {
   idleMenu();
  }
 }

 async function openWithMode(nextMode, { trigger = '', extraNote = '' } = {}) {
  open();
  mode = nextMode || 'free';
  if (voice.active && voice.ready) {
   if(interviewHost)message(context().advice||context().coach||context().hint);
   else voice.triggerResponse(nextMode==='post_game'
    ? '请陪我复盘刚才的实习体验，先问一个关于我感受的问题。'
    : '请帮我对比诉讼和并购两种实习方向，先问我一个问题。',{interrupt:true});
   liveMenu();
  } else if (trigger) {
   await triggerProactiveInChat(trigger, extraNote);
  } else {
   idleMenu();
  }
 }

 function skip() {
  box.value = '';
  close();
 }

 function info() {
  if(opening){
   const note=opening.confirmed;
   const fields=[note?.name,note?.background,note?.interest].filter(Boolean);
   const count=note?.answers.filter(Boolean).length||0;
   if(count)fields.push('已答 '+count+' 道偏好题');
   message(fields.length?'你在开场小记中确认过：'+fields.join('，')+'。':
    opening.pending?'开场小记整理好了，等你核对。':'告诉我你的称呼、学习经历，或最近感兴趣的事吧。');
   choices(
    ...(context().review?[]:[['核对开场小记',()=>opening.dispatch('intro')]]),
    ['清空本局对话与小记',()=>{
     opening.forget();ephemeralHistory.length=0;userTurnBubbles.clear();assistantRunBubbles.clear();
     log.replaceChildren();box.value='';message('对话与开场小记已清空，工作底稿仍在。');idleMenu()
    }],
    ['返回',idleMenu]
   );
   return
  }
  const prevMode = mode;
  mode = 'profile';
  message(
   '本局称呼与背景（可选）：\n' +
   '称呼：' + (profile.name || '未填写') + '\n' +
   '阶段：' + (profile.stage || '未填写') + '\n' +
   '想法：' + (profile.aim || '未填写')
  );
  choices(
   ['填写称呼', () => {
    mode = 'edit_name';
    message('想让我怎么称呼你？在下方输入后回车即可。');
    box.placeholder = '输入昵称后按回车…';
    box.focus();
   }],
   ['填写年级/阶段', () => {
    mode = 'edit_stage';
    message('你现在是大几或处在什么阶段？在下方输入后回车即可。');
    box.placeholder = '例如：大二、大三纠结考研还是找工作…';
    box.focus();
   }],
   ['清空记录与信息', () => {
    profile.name = profile.stage = profile.aim = '';
    userTurnBubbles.clear();
    assistantRunBubbles.clear();
    log.replaceChildren();
    box.value = '';
    message('已清空本局对话记录和个人信息，工作底稿没有改动。');
    mode = prevMode === 'first' ? 'free' : prevMode;
    voice.active && voice.ready ? liveMenu() : idleMenu();
   }],
   ['返回', () => {
    mode = 'free';
    voice.active && voice.ready ? liveMenu() : idleMenu();
   }]
  );
 }

 function follow(n) {
  skip();
  if (reading?.open) reading.close();
  guide(n);
 }

 function directions() {
  message('想去哪里？');
  choices(
   ['我的家', () => follow(1)],
   ['回到街口', () => follow(2)],
   ['湾畔律所', () => follow(3)],
   ['望海栈桥', () => follow(4)],
   ['返回', () => (voice.active && voice.ready ? liveMenu() : idleMenu())]
  );
 }

 function play() {
  message('可以点我打招呼，也可以让我换套衣服。');
  choices(
   ['挥手', () => orbi.react(false, true)],
   ['跳一下', () => orbi.react(false, false)],
   ['换装', () => OrbiLooks.open()],
   ['思考', () => orbi.expression('thinking', 1700)],
   ['返回', () => (voice.active && voice.ready ? liveMenu() : idleMenu())]
  );
 }

 async function streamTextChat(value) {
  if (textStreaming) return;
  textStreaming = true;
  sendBtn.disabled = true;

  const userRec = message(value, true);
  if (!snapshot?.user?.consent?.memory) {
   ephemeralHistory.push({ role: 'user', content: value });
  }

  orbi.expression('thinking');
  const replyRec = message('…', false);
  let acc = '';
  let scheduledExtract = false;

  const controller = chatAbort = new AbortController();
  const active=()=>chatAbort===controller&&!controller.signal.aborted&&ready();
  try {
   await agentApi.streamChat({
    message: value,
    mode: mode === 'first' ? 'free' : mode,
    scene: mayShare()?`${document.body.dataset.phase || ''} · ${context().greet || ''}`.trim():'',
    ephemeralHistory: snapshot?.user?.consent?.memory ? [] : ephemeralHistory.slice(-12),
    signal: chatAbort.signal,
    onMeta: meta => {
     if(!active())return;
     if (meta.emotion_label && meta.emotion_label !== '平和' && meta.emotion_label !== '平静') {
      const et = document.createElement('span');
      et.className = 'etag';
      et.textContent = meta.emotion_label;
      userRec.p.appendChild(et);
     }
     if (meta.expression) orbi.expression(meta.expression);
     if (meta.emotion === 'excited') orbi.react(true);
    },
    onDelta: delta => {
     if(!active())return;
     acc += delta.text || '';
     replyRec.body.textContent = companionText(acc) || '…';
     if (acc.length < 18) orbi.expression('talk');
     scrollBottom();
    },
    onDone: done => {
     if(!active())return;
     const finalReply = (done.reply || acc || '').trim();
     replyRec.body.textContent = companionText(finalReply) || '我在听呢，你可以接着往下说。';
     if (!snapshot?.user?.consent?.memory && finalReply) {
      ephemeralHistory.push({ role: 'assistant', content: finalReply });
     }
     orbi.expression(done.expression || 'talk', 2200);
     renderSuggestions(done.suggestions);
     scheduledExtract = Boolean(done.extraction_scheduled);
     scrollBottom();
    },
    onError: err => {
     if(!active())return;
     replyRec.body.textContent = companionText(err.message) || '小饼暂时没连上，请稍后再试。';
     orbi.expression();
    },
   });
  } catch (err) {
   if (active()&&err?.name !== 'AbortError') {
    replyRec.body.textContent = `暂时没连上后端文字对话（${err.message}）。请确认已启动 python3 backend/server.py，或点上方「开始语音对话」。`;
    showAlert(`文字对话请求失败：${err.message}`, { warn: true });
   }
  } finally {
   if(chatAbort===controller){
    chatAbort=null;textStreaming=sendBtn.disabled=false;
    const id=linking;
    if(scheduledExtract)setTimeout(()=>{if(id===linking)refreshProfileSnapshot()},2600)
   }
  }
 }

 function answer(str) {
  const value = String(str || '').trim();
  if (!value) return;
  showChatView();

  if(!value.startsWith('/'))opening?.hear({turn:'typed_'+performance.now(),text:value,statusTag:'文字'});
  if (mode==='local_review'&&context().reflect){
   const normalized=value.replace(/[。！?!，\s]/g,'');
   if(['再追问','对照材料','都不想','还不确定'].includes(normalized))return localReflection(normalized);
   message(value,true);message('这句留在本局对话里。想把选择记进手记，就点下面最接近的一项。');return
  }
  if (mode === 'edit_name') {
   profile.name = value.slice(0, 20);
   message(value, true);
   message('记下了。这一局叫你「' + profile.name + '」。');
   mode = 'free';
   voice.active && voice.ready ? liveMenu() : idleMenu();
   return;
  }

  if (mode === 'edit_stage') {
   profile.stage = value.slice(0, 52);
   message(value, true);
   message('收到，已记录你的当前阶段：「' + profile.stage + '」。');
   mode = 'free';
   voice.active && voice.ready ? liveMenu() : idleMenu();
   return;
  }

  // Scene-specific questions stay useful both offline and during a live call.
  const here=context(),f=here.field;
  const query=value.replace(/^[小晓][饼冰][，,！! ]*/,'').replace(/[，,。？?！! ]+$/,'');
  const reply=text=>{
   message(value,true);message(text);
   if(voice.active&&voice.ready)liveMenu();else idleMenu()
  };
  if(/^(回|去|返回|带我回|带我去)(到)?(首页|主界面|主菜单)$/.test(query))return here.title();
  const move=query.match(/^(?:请|我想)?(?:带我|让我)?(?:去|回|返回|前往|进|到)(?:到)?(家|办公室|街道|街上|街区|栈桥|工位|工作|现场)$/);
  if(move&&here.move){
   const n=({家:1,办公室:3,街道:2,街上:2,街区:2,栈桥:4})[move[1]]||0;
   close(true);return here.move(n)
  }
  if(f){
   if(/^(我想|让我|帮我)?(自由活动|出去逛逛|起身走走|出去走走)$/.test(query)){close(true);return here.move(2)}
   if(/怎么回首页|怎么出去|怎么离开|怎么起身|自由活动|走出|回办公室|去街道/.test(query))return reply('按 G 自由活动，点「街道」或「办公室」。Home 回首页。');
   if(/时间线|几点|快进|换时间|回到上午/.test(query))return reply('按 T，点想去的时刻。点 ↶ 撤销。');
   if(/下一步|怎么操作|点哪|按什么|怎么继续|怎么提交|怎么填|怎么开始/.test(query))return reply(here.hint);
   if(here.advice){
    const power=window.CareerMap?.skills.find(x=>query.includes(x.name)||query.includes(Internship.dimensions[x.dimension][0]));
    if(power)return reply(power.name+'：'+power.meaning+power.impact+'\n'+(/弥补|补足|提升|锻炼|提高|怎么练/.test(query)?power.advice:power.use));
    if(/五力|能力足迹|能力图|五边形|雷达图|条形图/.test(query))return reply('工作偏好来自你的自述和重复出现的行动。点开能力足迹可以看到具体场景和感受，不给你排高低。');
    if(/职业|来信|推荐|报告|工作|建议/.test(query))return reply(here.advice)
   }
   if(/示范|帮我填/.test(query)&&here.showExample)return reply('点「看带教示范」，确认后由你交稿。');
   if(f.explainChoice&&/选项|选[了择]?|区别|差别|对比|和|还是|为什么|什么意思|怎么看|怎么样|^[A-H]$/i.test(query)){
    const keys=[...new Set(query.toUpperCase().match(/(?<![A-Z])[A-H](?![A-Z])/g)||[])];
    const details=keys.slice(0,3).map(f.explainChoice).filter(Boolean);
    if(details.length)return reply(details.join('\n'))
   }
   if(f.ask?.replace(/？$/,'')===query)return reply(f.detail);
   const term=GuideNotes.dictionary.find(([pattern])=>new RegExp(pattern).test(query));
   if(term&&(query.length<=6||/什么|啥|意思|解释|讲讲|懂|叫|是指|[？?]/.test(value)))return reply(term[1]+'：'+term[2]);
   if(/怎么选|哪[一]?个[对好]|没学过|看不懂|不明白|什么意思|怎么做|提示|解释|批注|不懂|答案|为什么|哪里错|哪里不对|差在哪|怎么办|该怎么|不会|举个例|怎么理解/.test(value))return reply(f.detail);
  }
  if (voice.active && voice.ready && !(interviewHost&&!opening?.atStart)) {
   upsertUserBubble({ turn: 'txt_' + Date.now(), text: value, stableText: value, statusTag: '文字' });
   voice.sendText(value,interviewHost);
   return;
  }

  // Explicit quick world-navigation / mascot commands stay instant
  if (/^(我的信息|我的档案|查看档案|打开档案)$/.test(value)) {
   showProfileView('profile');
   return;
  }
  if (/^(带路|帮我带路|怎么走|去律所|回家|去家里|去栈桥)$/.test(value)) {
   message(value, true);
   return directions();
  }
  if (/^(动一动|换装|跳一下|挥手)$/.test(value)) {
   message(value, true);
   return play();
  }
  if (/^(怎么移动|怎么操作|键位)$/.test(value)) {
   message(value, true);
   message('按 G 自由活动，WASD 移动，拖动环视。');
   idleMenu();
   return;
  }
  if (/^(笔记进度|当前进度|还差什么)$/.test(value)) {
   message(value, true);
   message(context().work);
   idleMenu();
   return;
  }

  if(!ready()||!llmConfigured){
   message(value,true);
   const local=context();
   if(/你是[谁啥]|你叫什么|你好|小饼你好|嗨/.test(value))message('我是小饼。'+(local.field?.lead||local.hint));
   else if(/好累|休息|下班|太难|压力/.test(value))message('按 G 起来走走吧。工作先放在这里。');
   else if(opening?.pending&&/我叫|叫我|学生|喜欢|专业|兴趣/.test(value))message('记下了，点「核对小记」看看。');
   else if (/我是谁|个人信息/.test(value)) return info();
   else if (/走路|移动|走动|操作|带路|怎么走|在哪|方向|迷路/.test(value)) return directions();
   else if (/跳|换装|挥手/.test(value)) return play();
   else if (/笔记|进度|还差|做到哪|复盘/.test(value)) message(context().work);
   else if (/邮件|实习|邀请|下一步|怎么做|怎么开始|offer/i.test(value)) message(context().hint);
   else message(f?.ask?'要不要从「'+f.ask.replace(/？$/,'')+'」说起？':local.hint);
   idleMenu();return
  }
  // Natural conversation uses the upstream service only after connecting.
  streamTextChat(value);
 }

 function explain(expand=false){
  if(!panel.hidden)return;
  open();mode='free';
  const today=context();
  message(today.advice||(expand?today.field?.detail:today.field?.lead)||today.hint,false,{tag:today.review?'职业来信':''});
  if(voice.active&&voice.ready)liveMenu();else idleMenu();
  box.focus({preventScroll:true})
 }
 function toggle() {
  if (!panel.hidden) {
   close();
   return;
  }
  const here=context();
  if(here.field&&!voice.active){
   explain();
   if(!ready()&&!manuallyOffline&&sameOrigin()&&!connect.disabled)connectBackend();
   return
  }
  open();
  if (voice.active) { if (voice.ready) liveMenu(); return; }
  if(!ready()&&!manuallyOffline&&sameOrigin()&&!connect.disabled){
   idleMenu();
   connectBackend().then(()=>{if(!panel.hidden&&profileView.hidden&&!voice.active&&!log.childElementCount)greeting()});
   return;
  }
  if (mode === 'first') {
   greeting();
  } else {
   if (!log.childElementCount) {
    triggerProactiveInChat('greeting');
   } else {
    voice.active && voice.ready ? liveMenu() : idleMenu();
   }
  }
 }

 // --- Event bindings ---
 callBtn.onclick = () => {
  if (voice.active || window.entryVoice.pending) window.entryVoice.cancel();
  else startVoiceSession();
 };

 muteBtn.onclick = () => voice.toggleMute();
 interruptBtn.onclick = () => voice.interrupt();
 reconnectBtn.onclick = () => {if(ready())voice.reconnectNow()};

 cfgBtn.onclick = () => {
  const nextHidden = !settingsBox.hidden;
  settingsBox.hidden = nextHidden;
  cfgBtn.setAttribute('aria-expanded', String(!nextHidden));
  if (!nextHidden&&!ready()) localState();
 };

 voiceSelect.onchange = () => {
  voice.setVoice(voiceSelect.value);
  if (voice.active && voice.ready) {
   systemNote('已切换音色：' + (voiceSelect.selectedOptions[0]?.textContent || ''));
  }
 };

 scenarioSelect.onchange = () => voice.setScenario(scenarioSelect.value);
 speedSelect.onchange = () => voice.setSpeed(speedSelect.value);

 apiBaseInput.onchange = () => {
  manuallyOffline=true;
  disconnect();
  const effective = voice.setApiBase(apiBaseInput.value);
  apiBaseInput.value = voice.getSettings().apiBase;
  backendHint.textContent = '服务地址：' + effective + '，点击「连接服务」后启用。';
 };

 consentAcceptBtn.onclick=()=>consentChoice({memory:true,profile:true,game:true},
   '已开启记忆、档案与示例实习记录，可在「我的档案」核对、修改或清空。');
 consentDeclineBtn.onclick=()=>consentChoice({memory:false,profile:false,game:false},
   '已切换为「仅本轮临时聊」，本轮不保存对话或档案。');

 profileBtn.onclick = () => {
  if (profileView.hidden) showProfileView('profile');
  else showChatView();
 };

 profileBackBtn.onclick = showChatView;

 for (const tabBtn of profileView.querySelectorAll('.ptab')) {
  tabBtn.onclick = () => showProfileView(tabBtn.dataset.ptab);
 }

 profileExtractBtn.onclick = async () => {
  if (!snapshot?.user?.consent?.profile && !snapshot?.user?.consent?.memory) {
   showAlert('请先在「授权与隐私」中开启记忆或画像提取授权。', { warn: true });
   showProfileView('privacy');
   return;
  }
  profileExtractBtn.disabled = true;
  profileExtractBtn.textContent = '提取中…';
  try {
   const res = await agentApi.extractProfile({ source: 'chat', force: true });
   syncSnapshotUI(res.snapshot);
   const n = res.extraction?.updated_items?.length || 0;
   window.feedback?.(n > 0 ? `已从近期对话更新 ${n} 条档案信息。` : '当前对话暂无新增可提取的档案项。');
  } catch (err) {
   showAlert('提取失败：' + err.message, { warn: true });
  } finally {
   profileExtractBtn.disabled = false;
   profileExtractBtn.textContent = '立即提取';
  }
 };

 box.addEventListener('input', () => {
  if (!voice.active && !textStreaming) orbi.expression(box.value ? 'listen' : '', 1450);
 });

 $('sayForm').onsubmit = e => {
  e.preventDefault();
  const value = box.value;
  box.value = '';
  answer(value);
 };

 $('chatShade').onclick = skip;
 $('readingChat')?.addEventListener('click', toggle);
 reading?.addEventListener('close', () => { if (modal) skip(); });
 $('companion').onclick = toggle;
 $('closeChat').onclick = skip;
 $('minimizeCall').onclick=()=>{if(voice.ready)close(true)};

 document.addEventListener('keydown', e => {
  if ($('logbook')?.open || $('post')?.open || document.body.dataset.phase === 'launch' || document.body.dataset.phase === 'transition' || e.isComposing) return;
  if (room?.active||window.OrbiLooks?.active||window.PairVisit?.active)return;
  if (e.code === 'Escape' && !panel.hidden) {
   e.preventDefault();
   e.stopImmediatePropagation();
   if (e.repeat) return;
   if (!profileView.hidden) {
    showChatView();
    return;
   }
   skip();
   return;
  }
  if (e.target.matches('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!e.repeat && e.code === 'KeyC') {
   e.preventDefault();
   e.stopImmediatePropagation();
   toggle();
  }
 }, true);

 // Keep the order of a fast sequence (select team, answer, submit).
 // Recheck consent and connection when dequeuing, not just at click time.
 let events=Promise.resolve();
 function sendGameEvent(type,payload) {
  if(!mayShare())return;
  const id=linking;
  events=events.then(async()=>{
   if(id!==linking||!mayShare())return;
   const saved=await agentApi.sendGameEvent(type,payload);
   if(id!==linking||!mayShare()||!saved?.recorded)return;
   if(type==='scene.enter'||type==='scene.reflect')await refreshProfileSnapshot();
  }).catch(()=>{ /* Gameplay can continue when a local service goes away. */ });
  return events;
 }
 // No service requests at rest. Only Start / Resume or a manual connection initiates one.
 localState();
 window.addEventListener('offline',()=>{if(bootstrapped||connect.disabled)disconnect()});

 return {
  enter, greeting, explain,
  startFresh(){
   profile.name=profile.stage=profile.aim='';
   ephemeralHistory.length=0;
   userTurnBubbles.clear();assistantRunBubbles.clear();log.replaceChildren();
   box.value='';autoScroll=true;mode='first';greetTriggered=false
  },
  async wipeAll(){
   try{await agentApi.wipeAllData()}catch{}
   disconnect();
   this.startFresh()
  },
  askPrompt(index){
   const q=window.Internship?.questions[index];
   if(!q||!voice.ready)return;
   voice.interrupt();
   voice.triggerResponse('你是小饼。只朗读第 '+(index+1)+' 题题干和三个选项，不评价，等玩家选择。Q'+(index+1)+'：'+q[0]+' A：'+q[1]+'；B：'+q[2]+'；C：'+q[3]+'。',{interrupt:true})
  },
  atPlace(){open();if(voice.active&&voice.ready)return liveMenu();message(context().greet);idleMenu()},
  toggle,
  close,
  skip,
  openWithMode,
  get inCall(){return voice.active},
  get liveReady(){return Boolean(voice.active&&voice.ready)},
  setSpeed(rate){
   voice.setSpeed(rate);
   if(speedSelect)speedSelect.value=String(voice.getSettings().speed);
  },
  getSpeed(){return Number(voice.getSettings().speed)||1.25},
  interruptVoice(){
   const rid=voice.interrupt();
   return typeof rid==='string'?rid:''
  },
  sendLiveText(text){
   const clean=String(text||'').trim();
   if(!clean||!voice.active||!voice.ready)return false;
   upsertUserBubble({turn:'txt_'+Date.now(),text:clean,stableText:clean,statusTag:'文字'});
   return voice.sendText(clean,interviewHost);
  },
  get hostedInterview(){return interviewHost&&voice.active},
  get connected(){return ready()&&llmConfigured&&window.LESSON===window.BUNDLED_LESSON},
  get canShare(){return mayShare()},
  get keepsChat(){return ready()&&snapshot?.user?.consent?.memory===true},
  sendGameEvent,
  // Reuse the existing, consent-aware text transport. No transcript is
  // exchanged until the user explicitly enables AI and clicks Send.
  async connectPair(){
   if(!ready())await connectBackend();
   return ready()&&llmConfigured
  },
  async revisit({text,reference,history,signal}){
   if(!ready()||!llmConfigured||voice.active||signal.aborted)return '';
   const owner=linking;
   let message='',failure=false;
   await agentApi.streamChat({
    message:text,mode:'returning',scene:mayShare()?reference.slice(0,380):'',
    ephemeralHistory:history.slice(-8),signal,
    onDelta(part){message+=(part.text||'')},
    onDone(data){message=data.reply||message},
    onError(){failure=true}
   });
   if(failure||signal.aborted||owner!==linking||!ready()||typeof message!=='string')return '';
   return companionText(message.trim()).slice(0,800)
  },
  requestProactive: opts=>ready()&&llmConfigured?agentApi.proactive(opts):null,
  menu: () => (voice.active && voice.ready ? liveMenu() : idleMenu()),
  get open() { return !panel.hidden; },
 };
};
