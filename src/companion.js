// Real-time MOSS Live voice companion dialog for Orbi (powered by socratic-career-midwife skill).
'use strict';
window.createCompanion = function ({ context, freeze, resume, guide }) {

 const $ = id => document.getElementById(id);
 const panel = $('conversation');
 const log = $('history');
 const options = $('replies');
 const box = $('sayText');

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

 const profile = { name: '', stage: '', aim: '' };
 let mode = 'first';
 let inputAt = 0;
 let autoScroll = true;
 let meterRaf = 0;
 let timerInterval = null;
 let greetTriggered = false;

 const userTurnBubbles = new Map();     // turn -> { p, textNode, tailNode, tagNode }
 const assistantRunBubbles = new Map(); // runId -> { p, bodyNode, tagNode }

 const VOICE_LABELS = {
  disconnected: { text: '实时语音 · 待机', dot: '' },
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
  while (log.childElementCount > 60) {
   log.firstElementChild.remove();
  }
 }

 function message(text, mine = false) {
  const p = document.createElement('p');
  p.className = mine ? 'mine' : 'answer';
  p.textContent = text;
  log.appendChild(p);
  trimHistory();
  scrollBottom();
  if (!mine && !voice.active) {
   orbi.expression('talk', Math.min(4100, 650 + text.length * 72));
  }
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
   rec.body.textContent = text || '…';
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

 function showAlert(msgOrPayload, opts = {}) {
  const payload = typeof msgOrPayload === 'object' && msgOrPayload !== null
   ? msgOrPayload
   : { message: msgOrPayload, ...opts };
  const { message = '', warn = false, showReconnect = false } = payload;
  alertText.textContent = String(message || '');
  alertBox.classList.toggle('warn', Boolean(warn));
  reconnectBtn.hidden = !showReconnect;
  alertBox.hidden = !message;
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
  statusText.textContent = snap.subText && ['connecting', 'reconnecting', 'error'].includes(snap.voiceState)
   ? snap.subText
   : meta.text;
  statusDot.className = 'vdot ' + meta.dot;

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

  box.placeholder = ready
   ? '语音连线中，可直接开口说，也可在这里打字发送…'
   : '输入消息，或点击上方「开始语音对话」直接开聊…';

  syncOrbiExpression(snap.voiceState);
  syncTimer();
  if (snap.callActive) startMeterLoop();
  else stopMeterLoop();
 }

 const voice = window.createMossVoiceClient({
  onStateChange: snap => {
   syncVoiceControls(snap);
   if (snap.callActive && snap.bridgeReady) liveMenu();
   else if (!snap.callActive && !panel.hidden && mode === 'free') idleMenu();
  },
  onUserTranscript: upsertUserBubble,
  onAssistantTranscript: upsertAssistantBubble,
  onSystemNote: systemNote,
  onAlert: showAlert,
  onClearAlert: clearAlert,
  onVoiceChanged: voiceId => {
   if (voiceSelect && voiceId) voiceSelect.value = voiceId;
  },
  onReady: data => {
   if (!data.resumed && !greetTriggered) {
    greetTriggered = true;
    orbi.react(true);
    const introPrompt = profile.name
     ? `请以温暖松弛的口语向刚接通语音的“${profile.name}”打个简短招呼，并自然抛出阶段一的第 1 个核心问题（2-4 句话，只问 1 个问题）。`
     : '请以温暖松弛的口语向刚接通语音的大学生朋友打个简短招呼，并自然抛出阶段一的第 1 个核心问题（2-4 句话，只问 1 个问题）。';
    voice.triggerResponse(introPrompt, { interrupt: false });
   }
  },
 });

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
  const res = await voice.checkHealth();
  if (!res.ok) {
   backendHint.textContent = `未连通后端（${res.base}），请先在 backend/ 启动 FastAPI 服务。`;
   if (!voice.active) {
    statusText.textContent = '实时语音 · 后端未启动';
    statusDot.className = 'vdot warn';
   }
   return res;
  }
  const info = res.info || {};
  if (!info.api_key_configured) {
   backendHint.textContent = `已连通 ${res.base}，但根目录 .env 尚未填入有效的 MOSS_API_KEY。`;
   showAlert('后端已启动，但未检测到有效的 MOSS_API_KEY，请在根目录 .env 中填写后重试。', { warn: true });
  } else if (!info.skill_loaded) {
   backendHint.textContent = `已连通 ${res.base}，但未找到 socratic-career-midwife 技能目录。`;
   showAlert('服务端缺少 socratic-career-midwife 技能文件，请检查 SKILL_DIR 配置。', { warn: false });
  } else {
   const keyBadge = info.api_key_count > 1 ? ` · ${info.api_key_count} 组密钥` : '';
   backendHint.textContent = `后端就绪 · ${info.model}${keyBadge} · 技能 ${info.skill_name}`;
   if (!voice.active && voice.voiceState !== 'error') {
    clearAlert();
    statusText.textContent = '实时语音 · 就绪';
    statusDot.className = 'vdot ok';
   }
  }
  return res;
 }

 async function startVoiceSession() {
  if (voice.active || voice.closing) return;
  greetTriggered = false;
  mode = 'free';
  const sceneText = context().greet || '';
  await voice.start({
   userName: profile.name,
   userStage: profile.stage,
   userAim: profile.aim,
   sceneContext: sceneText,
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
  if (on) modal = reading.open;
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

 function close() {
  if (panel.hidden) return;
  if (voice.active && !voice.closing) {
   voice.stop({ sendClose: true });
  }
  stopMeterLoop();
  panel.hidden = $('chatShade').hidden = true;
  box.blur();
  block(false);
  resume();
  document.body.classList.remove('chatting');
  $(modal && reading.open ? 'readingChat' : 'companion').focus({ preventScroll: true });
  modal = false;
  orbi.expression();
  orbi.clock();
  orbi.focus?.(false);
 }

 function open() {
  if (!panel.hidden) return;
  freeze();
  block(true);
  panel.hidden = $('chatShade').hidden = false;
  document.body.classList.add('chatting');
  if (orbi.away) $('petBack').click();
  if (orbi.quiet) orbi.sleep(false);
  orbi.focus?.(true);
  orbi.clock();
  scrollBottom();
  refreshBackendHealth();
 }

 function idleMenu() {
  mode = 'free';
  choices(
   ['开始语音对话', startVoiceSession],
   ['帮我带路', directions],
   ['动一动', play],
   ['直接探索', skip]
  );
 }

 function liveMenu() {
  choices(
   ['让 Orbi 接着问', () => voice.triggerResponse('请自然接话，用简短温暖的 2-4 句口语继续推进职业方向探索，并只问 1 个核心问题。', { interrupt: false })],
   ['帮我做个总结', () => voice.triggerResponse('用户希望现在进入收尾总结阶段，请先用 60 秒左右温暖口语做镜像复述、工作生态特征和 1 个两周最小行动实验。', { interrupt: true })],
   ['清空字幕', clearTranscript],
   ['挂断并探索', skip]
  );
 }

 function clearTranscript() {
  userTurnBubbles.clear();
  assistantRunBubbles.clear();
  log.replaceChildren();
  systemNote('字幕记录已清空。');
 }

 function greeting() {
  open();
  mode = 'free';
  orbi.react(true);
  if (!log.childElementCount) {
   message('早呀，我是 Orbi！点「开始语音对话」就能直接开口和我聊你对未来方向的真实想法，也可以先逛逛海湾。');
  }
  idleMenu();
 }

 function skip() {
  mode = 'free';
  box.value = '';
  close();
 }

 function info() {
  const prevMode = mode;
  mode = 'profile';
  message(
   '本局称呼与背景（可选，用于连线时传给 Orbi）：\n' +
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
  if (reading.open) reading.close();
  guide(n);
 }

 function directions() {
  message(context().route + ' 我们去哪里？');
  choices(
   ['窗边书屋', () => follow(1)],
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

 function answer(str) {
  const value = str.trim();
  if (!value) return;

  if (mode === 'edit_name') {
   profile.name = value.slice(0, 20);
   message(value, true);
   message('记下啦，下次连线我会叫你「' + profile.name + '」。');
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

  // Local navigation & bay commands while voice is disconnected
  message(value, true);
  if (/我是谁|我的信息|个人信息/.test(value)) return info();
  if (/走路|怎么移动|自由移动|跑步|走动|怎么操作/.test(value)) {
   message('按住 WASD 移动，Shift 快走。拖动鼠标环视，右键点空地就能走过去。也可以点小地图，途中按任意方向键接手。');
   idleMenu();
   return;
  }
  if (/怎么走|在哪|方向|哪里|迷路|带路|去律所|去书屋|去栈桥/.test(value)) return directions();
  if (/动一动|跳|换装|挥手/.test(value)) return play();
  if (/笔记|进度|还差|做到哪/.test(value)) {
   message(context().work);
   idleMenu();
   return;
  }

  profile.aim = value.slice(0, 100);
  message('点上方「开始语音对话」接通 MOSS Live 实时语音后，我就能边听你说边用语音陪你聊这件事（连线后也支持打字）。');
  choices(['立即开始语音', startVoiceSession], ['帮我带路', directions], ['直接探索', skip]);
 }

 function toggle() {
  if (!panel.hidden) {
   close();
   return;
  }
  open();
  if (mode === 'first') {
   greeting();
  } else {
   if (!log.childElementCount) {
    message('我在这儿。点击「开始语音对话」随时继续聊，或者让我带你逛海湾。');
   }
   voice.active && voice.ready ? liveMenu() : idleMenu();
  }
 }

 // --- Event bindings ---
 callBtn.onclick = () => {
  if (voice.active) voice.stop({ sendClose: true });
  else startVoiceSession();
 };

 muteBtn.onclick = () => voice.toggleMute();
 interruptBtn.onclick = () => voice.interrupt();
 reconnectBtn.onclick = () => voice.reconnectNow();

 cfgBtn.onclick = () => {
  const nextHidden = !settingsBox.hidden;
  settingsBox.hidden = nextHidden;
  cfgBtn.setAttribute('aria-expanded', String(!nextHidden));
  if (!nextHidden) refreshBackendHealth();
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
  const effective = voice.setApiBase(apiBaseInput.value);
  apiBaseInput.value = voice.getSettings().apiBase;
  backendHint.textContent = '正在检测 ' + effective + '/api/health …';
  refreshBackendHealth();
 };

 box.addEventListener('input', () => {
  if (!voice.active) orbi.expression(box.value ? 'listen' : '', 1450);
 });

 $('sayForm').onsubmit = e => {
  e.preventDefault();
  const value = box.value;
  box.value = '';
  answer(value);
 };

 $('chatShade').onclick = skip;
 $('readingChat').onclick = toggle;
 reading.addEventListener('close', () => { if (modal) skip(); });
 $('profile').onclick = info;
 $('companion').onclick = toggle;
 $('closeChat').onclick = skip;

 document.addEventListener('keydown', e => {
  if (document.body.dataset.phase === 'launch' || document.body.dataset.phase === 'transition' || e.isComposing) return;
  if (e.code === 'Escape' && !panel.hidden) {
   e.preventDefault();
   e.stopImmediatePropagation();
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

 return {
  greeting,
  toggle,
  close,
  skip,
  menu: () => (voice.active && voice.ready ? liveMenu() : idleMenu()),
  get open() { return !panel.hidden; },
 };
};
