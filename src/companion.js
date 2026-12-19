// Unified Orbi AI Pet Career Companion UI:
// - Full-duplex MOSS Live 1.1 real-time voice
// - Streaming DeepSeek Flash multi-turn text chat with emotion & scene awareness
// - Opt-in consent, 8-dimension structured profile (confirmed vs. tentative inference),
//   long-term memory / 14-day micro-experiments, and game pre/post guidance.
'use strict';
window.createCompanion = function ({ context, freeze, resume, guide }) {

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
 let inputAt = 0;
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
  ai_speaking: { text: '实时语音 · Orbi 回复中', dot: 'warm' },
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

 function formatInterviewLines(text) {
  if (!text) return text;
  let out = String(text).replace(/\r\n?/g, '\n');
  out = out.replace(/([^\n])[ \t]+(Q(?:10|[1-9])\s*[：:.、])/g, '$1\n$2');
  out = out.replace(/([^A-Za-z\s])(Q(?:10|[1-9])\s*[：:.、])/g, '$1\n$2');
  out = out.replace(/([^\n])[ \t]+([ABC]\s*[：:.])/g, '$1\n$2');
  out = out.replace(/([^A-Za-z\s])([ABC]\s*[：:.])/g, '$1\n$2');
  out = out.replace(/([。！？!?；;])[ \t]*([ABC]\s*[、，](?!\s*[BC或和与/]))/g, '$1\n$2');
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n');
 }

 function message(text, mine = false, { tag = '', emotionLabel = '' } = {}) {
  const p = document.createElement('p');
  p.className = mine ? 'mine' : 'answer';
  const body = document.createElement('span');
  body.textContent = mine ? text : formatInterviewLines(text);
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
  p.textContent = text;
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
   rec.body.textContent = formatInterviewLines(text) || '…';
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
  alertText.textContent = msg;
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
   : '直接打字和 Orbi 聊，或点上方「开始语音对话」…';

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
   syncVoiceControls(snap);
   if (snap.callActive && snap.bridgeReady) liveMenu();
   else if (!snap.callActive && !panel.hidden && profileView.hidden) idleMenu();
  },
  onUserTranscript: upsertUserBubble,
  onAssistantTranscript: upsertAssistantBubble,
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
    const modeHint = '请逐字照说系统提示词中的「开场白（第一轮逐字固定输出）」，不要额外寒暄或改写，务必保留 Q1 和 A、B、C 选项格式，然后等对方回答。';
    voice.triggerResponse(modeHint, { interrupt: false });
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
 window.entryVoice.bind(voice, async () => {
  if (voice.active || voice.closing) return;
  introCall = true;
  greetTriggered = false;
  $('voiceBar').hidden = false;
  await voice.start({mode:'pre_game'});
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
  window.entryVoice.begin().then(async () => {
   if (panel.hidden || !profileView.hidden || voice.active || log.childElementCount) return;
   if (ready() && llmConfigured) await triggerProactiveInChat('greeting');
   else message('你好，我是 Orbi。想先聊聊你对哪种工作好奇，还是直接去看看手机上的实习消息？');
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
   ? '这是离线页面。请在游戏目录运行 python start.py，在自动打开的页面使用 MOSS 语音与档案。'
   : '可在这里连接 Orbi 语音、文字对话与档案服务。';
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
   message('想通过追问和证据还原一件事，可以去诉讼组。更喜欢看一家公司如何完成交易，可以去并购组。到律所报到后再选就好。');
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
  linking++;bootstrapped=llmConfigured=hydratedFromDb=false;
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
   if(llmConfigured&&!voice.active)box.placeholder='直接打字和 Orbi 聊…';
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
  llmConfigured = Boolean(info.llm_configured);
  llmModel = info.llm_model || 'deepseek-flash';

  const voiceOk = Boolean(info.api_key_configured && info.skill_loaded);
  if (!info.skill_loaded) {
   backendHint.textContent = `已连通 ${res.base}，但未找到 socratic-career-midwife 技能目录。`;
   showAlert('服务端缺少 socratic-career-midwife 技能文件，请检查 SKILL_DIR 配置。', { warn: false });
  } else {
   const parts = [
    llmConfigured ? `文字对话 ${llmModel} 就绪` : '文字模型未配置',
    voiceOk ? `实时语音 ${info.model} 就绪` : 'MOSS 语音密钥未配置',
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
  if(!probe.ok||probe.info?.service!=='orbi-moss-live')return showAlert('没有连上 Orbi，请运行 python start.py。');
  if(!ready()){manuallyOffline=false;connectBackend(probe)}
  if(!probe.info.api_key_configured)return showAlert('未配置 MOSS 密钥 · 请设置 MOSS_API_KEY 并重启 Python 服务。');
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
  const slot = document.createComment('Orbi');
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
  for (const e of document.querySelectorAll('body > :not(#chatShade,#conversation,#pet,#vignette,#reading,script)')) {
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

   let html = '<div class="pstats"><span>长期记忆与持续陪伴记录，Orbi 会在下次聊天和试玩前后自动结合这些上下文。</span></div>';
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
     <input id="privacyNameInput" maxlength="24" placeholder="想让 Orbi 怎么称呼你？" value="${esc(u.display_name || '')}" />
     <button id="privacyNameSave" type="button" class="prime">保存称呼</button>
    </div>
    <label class="ptoggle">
     <input id="chkConsentMem" type="checkbox" ${c.memory ? 'checked' : ''} />
     <span><b>保存多轮对话与长期记忆</b><br><small>跨页面保留近期对话、阶段摘要和 14 天微行动进度（存放在本地 SQLite）。</small></span>
    </label>
    <label class="ptoggle">
     <input id="chkConsentProf" type="checkbox" ${c.profile ? 'checked' : ''} />
     <span><b>从自然对话提取 8 维职业画像</b><br><small>自动区分「用户明确表达」与「待验证推测」，绝不作为招聘评估或能力打分。</small></span>
    </label>
    <label class="ptoggle">
     <input id="chkConsentGame" type="checkbox" ${c.game ? 'checked' : ''} />
     <span><b>记录职业试玩行为用于复盘</b><br><small>把追问、材料对照、交稿和下班自评同步给 Orbi，用于生成个性化复盘。</small></span>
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
  choices(
   ['让 Orbi 接着问', () => voice.triggerResponse('请自然接话，严格按第一阶段偏好小访谈进度继续当前未完成的问题（只问 1 题，必须明确带出 Q1–Q10 题号和 A、B、C 三个选项格式）；若 Q10 已全部答完则说出固定收尾提示。', { interrupt: false })],
   ['还有几题', () => voice.triggerResponse('用户询问当前访谈进度，请用一句话告知正在第几题、还差几题，并立刻按「Q题号 + A、B、C 选项」格式接回当前题；若 Q10 已答完则提醒直接开启下一段旅程。', { interrupt: true })],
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
  const placeholder = message('Orbi 正在整理思路…');
  try {
   const res = await agentApi.proactive({
    trigger,
    scene: mayShare()?context().greet:'',
    packId: mayShare()?window.LESSON.id:'',
    extraNote,
    saveToHistory: snapshot?.user?.consent?.memory===true,
   });
   if(request!==linking||panel.hidden){placeholder.p.remove();return}
   placeholder.body.textContent = res.message || '我在，想从哪儿聊起？';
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
    ? '今天在会谈室辛苦啦！刚才从追问到核对材料再交底稿，哪一步让你觉得最顺手，或者最消耗能量？'
    : '早呀，我是 Orbi！你可以直接打字和我聊，也可以点上方「开始语音对话」开口聊——最近关于未来方向，脑子里最常冒出来的一个念头是什么？';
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
   voice.triggerResponse('请自然接回当前第一阶段偏好小访谈进度；若尚未答完 Q10 则按「Q题号 + A、B、C 选项」格式复述当前题，若已答完则说出固定收尾提示。', { interrupt: true });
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
  const prevMode = mode;
  mode = 'profile';
  message(
   '本局称呼与背景（可选，不影响底稿）：\n' +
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
  message(context().route + ' 我们去哪里？');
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
   ['换装', () => {
    const styles = ['idle', 'jobseeker', 'lawyer', 'legal', 'compliance'];
    orbi.wear(styles[(++inputAt) % styles.length]);
   }],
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
     replyRec.body.textContent = acc || '…';
     if (acc.length < 18) orbi.expression('talk');
     scrollBottom();
    },
    onDone: done => {
     if(!active())return;
     const finalReply = (done.reply || acc || '').trim();
     replyRec.body.textContent = finalReply || '我在听呢，你可以接着往下说。';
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
     replyRec.body.textContent = err.message || 'Orbi 暂时没连上，请稍后再试。';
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

  // When MOSS Live voice session is connected, send text straight into the live session
  if (voice.active && voice.ready) {
   upsertUserBubble({ turn: 'txt_' + Date.now(), text: value, stableText: value, statusTag: '文字' });
   voice.sendText(value);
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
   message('按住 WASD 移动，Shift 快走。拖动鼠标环视，右键点空地就能走过去。也可以点小地图，途中按任意方向键接手。');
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
   if (/我是谁|个人信息/.test(value)) return info();
   if (/走路|移动|走动|操作|带路|怎么走|在哪|方向|迷路/.test(value)) return directions();
   if (/跳|换装|挥手/.test(value)) return play();
   if (/笔记|进度|还差|做到哪|复盘/.test(value)) message(context().work);
   else if (/邮件|实习|邀请|下一步|怎么做|怎么开始|offer/i.test(value)) message(context().hint);
   else message('本局可以帮你带路、看进度或提示下一步。想自由对话，可在「语音与服务」连接服务。');
   idleMenu();return
  }
  // Natural conversation uses the upstream service only after connecting.
  streamTextChat(value);
 }

 function toggle() {
  if (!panel.hidden) {
   close();
   return;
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
  if ($('logbook')?.open || document.body.dataset.phase === 'launch' || document.body.dataset.phase === 'transition' || e.isComposing) return;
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
  enter, greeting,
  atPlace(){open();if(voice.active&&voice.ready)return liveMenu();message(context().greet);idleMenu()},
  toggle,
  close,
  skip,
  openWithMode,
  get inCall(){return voice.active},
  get connected(){return ready()&&llmConfigured&&window.LESSON===window.BUNDLED_LESSON},
  get canShare(){return mayShare()},
  sendGameEvent,
  requestProactive: opts=>ready()&&llmConfigured?agentApi.proactive(opts):null,
  menu: () => (voice.active && voice.ready ? liveMenu() : idleMenu()),
  get open() { return !panel.hidden; },
 };
};
