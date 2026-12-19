// Full-duplex MOSS Live 1.1 browser voice client for Orbi.
// Streams 16 kHz mono PCM S16LE uplink (AudioWorklet + ScriptProcessor fallback)
// and plays 48 kHz mono PCM S16LE downlink with accurate MOSS playback receipts.
'use strict';
window.createMossVoiceClient = function (callbacks = {}) {

 const STORAGE_API_KEY = 'orbi_moss_api_base';
 const STORAGE_VOICE_KEY = 'orbi_voice_id';
 const STORAGE_SCENARIO_KEY = 'orbi_voice_scenario';
 const STORAGE_SPEED_KEY = 'orbi_voice_speed';
 const STORAGE_USER_ID_KEY = 'orbi_user_id';

 const BACKOFF_MS = [1000, 2000, 4000, 8000, 15000];
 const PING_INTERVAL_MS = 15000;
 const PONG_TIMEOUT_MS = 8000;
 const GRACEFUL_CLOSE_MS = 5000;

 const emit = (name, ...args) => {
  try { callbacks[name]?.(...args); } catch (err) { console.error('[moss-voice]', name, err); }
 };

 function normalizeApiBase(raw) {
  const val = String(raw || '').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(val) ? val : '';
 }

 function readSaved(key, fallback = '') {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
 }

 function writeSaved(key, value) {
  try {
   if (value) localStorage.setItem(key, value);
   else localStorage.removeItem(key);
  } catch {}
 }

 // Allow ?api=http://... override on first load
 try {
  const urlApi = new URLSearchParams(location.search).get('api');
  if (urlApi) {
   const clean = normalizeApiBase(urlApi);
   if (clean) writeSaved(STORAGE_API_KEY, clean);
  }
 } catch {}

 function getOrCreateUserId() {
  let uid = readSaved(STORAGE_USER_ID_KEY, '');
  if (!uid) {
   uid = 'orbi_' + (crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)));
   writeSaved(STORAGE_USER_ID_KEY, uid);
  }
  return uid;
 }

 const state = {
  apiBaseOverride: normalizeApiBase(readSaved(STORAGE_API_KEY, '')),
  voiceId: readSaved(STORAGE_VOICE_KEY, '6c3152b1-1d4f-4e49-ade3-09f447712fec'),
  scenario: readSaved(STORAGE_SCENARIO_KEY, 'normal'),
  speed: readSaved(STORAGE_SPEED_KEY, '1.25'),
  callActive: false,
  closing: false,
  bridgeReady: false,
  muted: false,
  connState: 'disconnected',
  voiceState: 'disconnected',
  sessionId: '',
  userId: getOrCreateUserId(),
  ws: null,
  reconnectAttempt: 0,
  reconnectTimer: null,
  pingTimer: null,
  pongDeadlineTimer: null,
  closeFallbackTimer: null,
  callStartMs: 0,
  currentRunId: '',
  currentTurnId: '',
  lastUsage: null,
  micLevel: 0,
  outLevel: 0,
  rttMs: 0,
  rateLimitNoted: false,
  sessionMeta: {},
 };

 const runMeta = new Map(); // runId -> { hasAudio, text }

 function getApiBase() {
  if (state.apiBaseOverride) return state.apiBaseOverride;
  if (location.protocol === 'http:' || location.protocol === 'https:') {
   return location.origin;
  }
  return 'http://127.0.0.1:8000';
 }

 function setApiBase(raw) {
  state.apiBaseOverride = normalizeApiBase(raw);
  writeSaved(STORAGE_API_KEY, state.apiBaseOverride);
  return getApiBase();
 }

 function buildWsUrl(queryParams) {
  const base = getApiBase();
  const wsBase = base.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(queryParams)) {
   if (v !== undefined && v !== null && String(v).trim() !== '') {
    qs.set(k, String(v).trim());
   }
  }
  return `${wsBase}/ws/moss-live?${qs.toString()}`;
 }

 function notifyState(subText = '') {
  emit('onStateChange', {
   connState: state.connState,
   voiceState: state.voiceState,
   subText,
   sessionId: state.sessionId,
   rttMs: state.rttMs,
   callActive: state.callActive,
   bridgeReady: state.bridgeReady,
   closing: state.closing,
   muted: state.muted,
   aiActive: state.callActive && state.bridgeReady && !state.closing && (
    state.voiceState === 'ai_speaking' || state.voiceState === 'thinking' || Boolean(state.currentRunId)
   ),
  });
 }

 function setConnState(next) {
  state.connState = next;
  notifyState();
 }

 function setVoiceState(next, subText = '') {
  state.voiceState = next;
  notifyState(subText);
 }

 function sendJson(payload) {
  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
   state.ws.send(JSON.stringify(payload));
   return true;
  }
  return false;
 }

 // --- 48kHz PCM S16LE Audio Player & MOSS Receipts ---
 class MossAudioPlayer {
  constructor(sendFn) {
   this.sendJson = sendFn;
   this.ctx = null;
   this.analyser = null;
   this.analyserBuf = null;
   this.nextPlayTime = 0;
   this.pendingContexts = [];
   this.runs = new Map();
   this.activeCount = 0;
  }

  async ensureReady() {
   if (!this.ctx || this.ctx.state === 'closed') {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ sampleRate: 48000 });
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyserBuf = new Float32Array(this.analyser.fftSize);
    this.analyser.connect(this.ctx.destination);
    this.nextPlayTime = this.ctx.currentTime;
   }
   if (this.ctx.state === 'suspended') {
    await this.ctx.resume();
   }
  }

  _runKey(runId, turnId) { return `${runId || ''}::${turnId || ''}`; }

  _getRun(runId, turnId, create = true) {
   const key = this._runKey(runId, turnId);
   let run = this.runs.get(key);
   if (!run && create) {
    run = {
     runId: String(runId || ''),
     turnId: String(turnId || ''),
     chunks: [],
     audioDone: false,
     stopped: false,
     completedSent: false,
    };
    this.runs.set(key, run);
   }
   return run;
  }

  onAudioStarted(runId, turnId) { this._getRun(runId, turnId, true); }

  pushContext(ctxData) {
   this.pendingContexts.push({
    run_id: String(ctxData.run_id || ''),
    turn_id: String(ctxData.turn_id || ''),
    chunk_id: String(ctxData.chunk_id || ''),
    duration_ms: ctxData.duration_ms,
   });
  }

  enqueuePcmBinary(arrayBuffer) {
   const ctxInfo = this.pendingContexts.shift();
   if (!ctxInfo || !this.ctx || this.ctx.state === 'closed') return;

   const run = this._getRun(ctxInfo.run_id, ctxInfo.turn_id, true);
   if (run.stopped) return;

   const sampleCount = Math.floor(arrayBuffer.byteLength / 2);
   if (sampleCount <= 0) {
    this.sendJson({
     action: 'playback.chunk.completed',
     run_id: run.runId,
     turn_id: run.turnId,
     chunk_id: ctxInfo.chunk_id,
    });
    this._maybeCompleteRun(run);
    return;
   }

   const meta = runMeta.get(run.runId);
   if (meta) meta.hasAudio = true;

   const view = new DataView(arrayBuffer);
   const floatData = new Float32Array(sampleCount);
   for (let i = 0; i < sampleCount; i++) {
    floatData[i] = view.getInt16(i * 2, true) / 32768;
   }

   const audioBuf = this.ctx.createBuffer(1, sampleCount, 48000);
   audioBuf.copyToChannel(floatData, 0);

   const source = this.ctx.createBufferSource();
   source.buffer = audioBuf;
   source.connect(this.analyser);

   const now = this.ctx.currentTime;
   const startTime = Math.max(now + 0.015, this.nextPlayTime);
   this.nextPlayTime = startTime + audioBuf.duration;

   const chunkRec = {
    chunkId: ctxInfo.chunk_id,
    source,
    startTime,
    duration: audioBuf.duration,
    completed: false,
    acked: false,
   };
   run.chunks.push(chunkRec);
   this.activeCount += 1;

   source.onended = () => {
    this.activeCount = Math.max(0, this.activeCount - 1);
    if (run.stopped) return;
    chunkRec.completed = true;
    if (!chunkRec.acked) {
     chunkRec.acked = true;
     this.sendJson({
      action: 'playback.chunk.completed',
      run_id: run.runId,
      turn_id: run.turnId,
      chunk_id: chunkRec.chunkId,
     });
    }
    this._maybeCompleteRun(run);
   };

   source.start(startTime);

   if (state.voiceState !== 'ai_speaking' && state.bridgeReady && !state.closing) {
    setVoiceState('ai_speaking');
   }
  }

  onAudioDone(runId, turnId) {
   const run = this._getRun(runId, turnId, true);
   run.audioDone = true;
   this._maybeCompleteRun(run);
  }

  _maybeCompleteRun(run) {
   if (run.stopped || !run.audioDone || run.completedSent) return;
   if (!run.chunks.every(c => c.completed)) return;

   run.completedSent = true;
   this.sendJson({
    action: 'playback.completed',
    run_id: run.runId,
    turn_id: run.turnId,
   });
   this.runs.delete(this._runKey(run.runId, run.turnId));

   if (state.currentRunId === run.runId) {
    state.currentRunId = '';
    state.currentTurnId = '';
   }
   if (this.activeCount === 0 && state.callActive && state.bridgeReady && !state.closing) {
    setVoiceState(state.muted ? 'muted' : 'listening');
   }
  }

  stopRun(runId, turnId, reason = 'server_stop') {
   const key = this._runKey(runId, turnId);
   const run = this.runs.get(key);

   this.pendingContexts = this.pendingContexts.filter(
    c => !(c.run_id === String(runId || '') && c.turn_id === String(turnId || ''))
   );

   let playedMs = 0;
   if (run && !run.stopped) {
    run.stopped = true;
    const now = this.ctx ? this.ctx.currentTime : 0;
    let foundHeadUnfinished = false;

    for (const chunk of run.chunks) {
     if (chunk.completed || chunk.acked) continue;
     const endTime = chunk.startTime + chunk.duration;
     if (endTime <= now) {
      chunk.completed = true;
      chunk.acked = true;
      this.sendJson({
       action: 'playback.chunk.completed',
       run_id: run.runId,
       turn_id: run.turnId,
       chunk_id: chunk.chunkId,
      });
     } else if (!foundHeadUnfinished) {
      foundHeadUnfinished = true;
      if (now > chunk.startTime) {
       playedMs = Math.min(
        Math.round(chunk.duration * 1000),
        Math.max(0, Math.round((now - chunk.startTime) * 1000))
       );
      }
     }
     try { chunk.source.stop(); } catch {}
     try { chunk.source.disconnect(); } catch {}
    }
    run.chunks = [];
    this.runs.delete(key);
   }

   if (this.ctx) this.nextPlayTime = this.ctx.currentTime;
   this.activeCount = 0;

   if (runId && turnId) {
    this.sendJson({
     action: 'playback.stopped',
     run_id: String(runId),
     turn_id: String(turnId),
     played_audio_ms: playedMs,
     reason,
    });
   }
  }

  stopAllLocal() {
   for (const run of this.runs.values()) {
    run.stopped = true;
    for (const chunk of run.chunks) {
     try { chunk.source.stop(); } catch {}
     try { chunk.source.disconnect(); } catch {}
    }
    run.chunks = [];
   }
   this.runs.clear();
   this.pendingContexts = [];
   this.activeCount = 0;
   if (this.ctx) this.nextPlayTime = this.ctx.currentTime;
  }

  getOutputLevel() {
   if (!this.analyser || !this.analyserBuf || this.activeCount === 0) return 0;
   this.analyser.getFloatTimeDomainData(this.analyserBuf);
   let sum = 0;
   for (let i = 0; i < this.analyserBuf.length; i++) {
    const v = this.analyserBuf[i];
    sum += v * v;
   }
   return Math.min(1, Math.sqrt(sum / this.analyserBuf.length) * 3.2);
  }
 }

 // --- 16kHz PCM S16LE Microphone Capture ---
 const WORKLET_CODE = `
  class Pcm16DownsamplerProcessor extends AudioWorkletProcessor {
   constructor() {
    super();
    this.targetRate = 16000;
    this.ratio = sampleRate / this.targetRate;
    this.phase = 0;
    this.frameSamples = 640; // 40ms @ 16kHz = 1280 bytes
    this.outBuf = new Int16Array(this.frameSamples);
    this.outIdx = 0;
   }
   process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;
    const ch = input[0];
    let sqSum = 0;
    for (let i = 0; i < ch.length; i++) sqSum += ch[i] * ch[i];
    const rms = Math.sqrt(sqSum / ch.length);
    while (this.phase < ch.length) {
     const idx0 = Math.floor(this.phase);
     const idx1 = Math.min(idx0 + 1, ch.length - 1);
     const frac = this.phase - idx0;
     const sample = ch[idx0] * (1 - frac) + ch[idx1] * frac;
     const clamped = Math.max(-1, Math.min(1, sample));
     this.outBuf[this.outIdx++] = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
     if (this.outIdx >= this.frameSamples) {
      const payload = this.outBuf.buffer.slice(0);
      this.port.postMessage({ pcm: payload, rms }, [payload]);
      this.outIdx = 0;
     }
     this.phase += this.ratio;
    }
    this.phase -= ch.length;
    return true;
   }
  }
  registerProcessor('pcm16-downsampler', Pcm16DownsamplerProcessor);
 `;

 class MicCapture {
  constructor(onPcmChunk) {
   this.onPcmChunk = onPcmChunk;
   this.stream = null;
   this.ctx = null;
   this.source = null;
   this.node = null;
   this.silentGain = null;
   this.workletUrl = null;
  }

  async start(current) {
   if (this.stream) return;
   if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('当前浏览器环境不支持麦克风采集，请通过 http://127.0.0.1:8000 或 HTTPS 打开页面。');
   }
   const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
     echoCancellation: true,
     noiseSuppression: true,
     autoGainControl: true,
     channelCount: 1,
    },
    video: false,
   });
   // The permission prompt can outlive a cancellation or an entire game.
   if (!current()) {
    stream.getTracks().forEach(track => track.stop());
    return;
   }
   this.stream = stream;
   if (state.muted) {
    stream.getAudioTracks().forEach(track => { track.enabled = false; });
   }

   const AC = window.AudioContext || window.webkitAudioContext;
   this.ctx = new AC();
   if (this.ctx.state === 'suspended') await this.ctx.resume();
   if (!current()) return;

   this.source = this.ctx.createMediaStreamSource(this.stream);
   this.silentGain = this.ctx.createGain();
   this.silentGain.gain.value = 0;

   // A file: page has an opaque origin. Chromium rejects blob:null worklets there.
   if (this.ctx.audioWorklet && location.protocol !== 'file:') {
    const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
    this.workletUrl = URL.createObjectURL(blob);
    await this.ctx.audioWorklet.addModule(this.workletUrl);
    if (!current()) return;
    this.node = new AudioWorkletNode(this.ctx, 'pcm16-downsampler', {
     numberOfInputs: 1,
     numberOfOutputs: 1,
     channelCount: 1,
    });
    this.node.port.onmessage = ev => {
     const { pcm, rms } = ev.data || {};
     if (pcm) this.onPcmChunk(pcm, rms || 0);
    };
   } else {
    const ratio = this.ctx.sampleRate / 16000;
    let phase = 0;
    const frameSamples = 640;
    const outBuf = new Int16Array(frameSamples);
    let outIdx = 0;
    const proc = this.ctx.createScriptProcessor(2048, 1, 1);
    proc.onaudioprocess = ev => {
     const ch = ev.inputBuffer.getChannelData(0);
     let sq = 0;
     for (let i = 0; i < ch.length; i++) sq += ch[i] * ch[i];
     const rms = Math.sqrt(sq / ch.length);
     while (phase < ch.length) {
      const i0 = Math.floor(phase);
      const i1 = Math.min(i0 + 1, ch.length - 1);
      const frac = phase - i0;
      const s = Math.max(-1, Math.min(1, ch[i0] * (1 - frac) + ch[i1] * frac));
      outBuf[outIdx++] = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
      if (outIdx >= frameSamples) {
       this.onPcmChunk(outBuf.buffer.slice(0), rms);
       outIdx = 0;
      }
      phase += ratio;
     }
     phase -= ch.length;
    };
    this.node = proc;
   }

   this.source.connect(this.node);
   this.node.connect(this.silentGain);
   this.silentGain.connect(this.ctx.destination);
  }

  async stop() {
   if (this.node) { try { this.node.disconnect(); } catch {} this.node = null; }
   if (this.source) { try { this.source.disconnect(); } catch {} this.source = null; }
   if (this.silentGain) { try { this.silentGain.disconnect(); } catch {} this.silentGain = null; }
   if (this.workletUrl) { URL.revokeObjectURL(this.workletUrl); this.workletUrl = null; }
   if (this.stream) {
    this.stream.getTracks().forEach(t => t.stop());
    this.stream = null;
   }
   const ctx = this.ctx;
   this.ctx = null;
   state.micLevel = 0;
   if (ctx && ctx.state !== 'closed') {
    try { await ctx.close(); } catch {}
   }
  }
 }

 const player = new MossAudioPlayer(sendJson);
 const mic = new MicCapture((pcmBuffer, rms) => {
  state.micLevel = state.muted ? 0 : Math.min(1, rms * 4.5);
  if (!state.callActive || !state.bridgeReady || state.closing || state.muted) return;
  if (state.ws && state.ws.readyState === WebSocket.OPEN && state.ws.bufferedAmount < 65536) {
   state.ws.send(pcmBuffer);
  }
 });

 // --- Heartbeat & Reconnect ---
 function stopHeartbeat() {
  if (state.pingTimer) { clearInterval(state.pingTimer); state.pingTimer = null; }
  if (state.pongDeadlineTimer) { clearTimeout(state.pongDeadlineTimer); state.pongDeadlineTimer = null; }
 }

 function startHeartbeat() {
  stopHeartbeat();
  const sendPing = () => {
   if (!state.ws || state.ws.readyState !== WebSocket.OPEN) return;
   sendJson({ action: 'ping', timestamp: Date.now() });
   if (state.pongDeadlineTimer) clearTimeout(state.pongDeadlineTimer);
   state.pongDeadlineTimer = setTimeout(() => {
    if (!state.callActive || state.closing) return;
    emit('onAlert', { message: '心跳超时，正在尝试自动重连…', warn: true, showReconnect: true });
    try { state.ws?.close(4000, 'Heartbeat timeout'); } catch {}
   }, PONG_TIMEOUT_MS);
  };
  sendPing();
  state.pingTimer = setInterval(sendPing, PING_INTERVAL_MS);
 }

 function clearReconnectTimer() {
  if (state.reconnectTimer) {
   clearTimeout(state.reconnectTimer);
   state.reconnectTimer = null;
  }
 }

 function scheduleReconnect(reasonMessage, { resetSession = false, severe = false, isRateLimit = false } = {}) {
  if (!state.callActive || state.closing) return;
  if (resetSession) state.sessionId = '';
  clearReconnectTimer();
  stopHeartbeat();
  state.bridgeReady = false;
  player.stopAllLocal();

  if (!navigator.onLine) {
   setConnState('reconnecting');
   setVoiceState('reconnecting', '设备已离线，恢复网络后将自动重连');
   emit('onAlert', { message: '网络已断开，等待恢复后自动重连…', warn: true, showReconnect: true });
   return;
  }

  if (state.reconnectAttempt >= BACKOFF_MS.length) {
   setConnState('error');
   setVoiceState('error', isRateLimit ? '语音通道忙（HTTP 429），请稍后重试' : '多次重连失败，请检查后端服务或网络');
   emit('onAlert', {
    message: `${reasonMessage || '连接中断'}（已重试 ${state.reconnectAttempt} 次）`,
    warn: false,
    showReconnect: true,
   });
   return;
  }

  const delay = BACKOFF_MS[state.reconnectAttempt];
  state.reconnectAttempt += 1;
  setConnState('reconnecting');
  setVoiceState(
   'reconnecting',
   isRateLimit
    ? `语音通道繁忙（429），${(delay / 1000).toFixed(0)} 秒后第 ${state.reconnectAttempt} 次重试…`
    : `第 ${state.reconnectAttempt} 次重连将在 ${(delay / 1000).toFixed(0)} 秒后开始…`
  );
  emit('onAlert', {
   message: `${reasonMessage || '连接中断'}，${(delay / 1000).toFixed(0)} 秒后自动重连…`,
   warn: !severe,
   showReconnect: true,
  });

  state.reconnectTimer = setTimeout(() => {
   if (state.callActive && !state.closing) {
    openWebSocket({ isReconnect: true });
   }
  }, delay);
 }

 function handleServerMessage(msg, ws) {
  const action = msg.action;
  const data = msg.data || {};

  switch (action) {
   case 'bridge.status':
    setVoiceState(state.reconnectAttempt > 0 ? 'reconnecting' : 'connecting', data.message || '');
    if (data.stage === 'switching_key' && data.message) {
     emit('onAlert', { message: data.message, warn: true, showReconnect: false });
    }
    break;

   case 'session_attached':
    if (data.session_id) {
     state.sessionId = data.session_id;
     notifyState();
    }
    break;

   case 'bridge.ready':
    state.bridgeReady = true;
    state.reconnectAttempt = 0;
    state.rateLimitNoted = false;
    if (data.session_id) state.sessionId = data.session_id;
    emit('onClearAlert');
    setConnState('connected');
    if (state.muted) {
     sendJson({ action: 'mic_state', enabled: false });
     setVoiceState('muted');
    } else {
     setVoiceState('listening');
    }
    startHeartbeat();
    if (!state.callStartMs) state.callStartMs = Date.now();
    emit('onSystemNote', data.resumed
     ? (state.muted ? '网络已恢复，当前已关麦，点击「开麦」后可继续说话。' : '网络已恢复，原语音会话已继续。')
     : (state.muted ? '实时语音已接通，当前默认关麦，点击「开麦」开始说话或直接打字。' : '实时语音已接通，直接开口就能和小饼聊。'));
    emit('onReady', data);
    break;

   case 'bridge.error': {
    if (ws) ws._bridgeErrorHandled = true;
    const msgText = data.message || '语音连接发生错误';
    const isRateLimit = data.code === 'upstream_http_429'
     || data.status_code === 429
     || data.code === 'upstream_closed_1013'
     || /429/.test(msgText);
    if (isRateLimit && !state.rateLimitNoted) {
     state.rateLimitNoted = true;
     emit('onSystemNote', msgText);
    }
    if (data.retryable && state.callActive && !state.closing) {
     scheduleReconnect(msgText, {
      resetSession: Boolean(data.reset_session),
      severe: isRateLimit,
      isRateLimit,
     });
    } else {
     emit('onAlert', { message: msgText, warn: false, showReconnect: false });
     stop({ sendClose: false, finalState: 'error', customSub: msgText });
    }
    break;
   }

   case 'voice_changed':
    if (data.name) {
     state.voiceId = data.name;
     writeSaved(STORAGE_VOICE_KEY, data.name);
     emit('onVoiceChanged', data.name);
    }
    break;

   case 'media.output.configured':
    if (data.speed) emit('onSystemNote', `语速已调整为 ${data.speed}x`);
    break;

   case 'pong': {
    if (state.pongDeadlineTimer) {
     clearTimeout(state.pongDeadlineTimer);
     state.pongDeadlineTimer = null;
    }
    const sentTs = Number(data.client_timestamp || 0);
    if (sentTs > 0) {
     state.rttMs = Math.max(1, Date.now() - sentTs);
     notifyState();
    }
    break;
   }

   case 'input.speech.started':
    if (state.voiceState !== 'ai_speaking' && state.bridgeReady && !state.closing) {
     setVoiceState('user_speaking');
    }
    break;

   case 'input.speech.stopped':
    if (state.voiceState === 'user_speaking') {
     setVoiceState('thinking', '正在理解你的话…');
    }
    break;

   case 'input.transcript.updated':
    if (data.text) {
     emit('onUserTranscript', {
      turn: data.turn,
      text: data.text,
      stableText: data.stable_text || '',
      statusTag: '识别中',
     });
    }
    break;

   case 'input.transcript.done':
    if (data.text) {
     emit('onUserTranscript', { turn: data.turn, text: data.text, stableText: data.text, statusTag: '' });
    }
    break;

   case 'input.transcript.revised':
    if (data.text) {
     emit('onUserTranscript', { turn: data.turn, text: data.text, stableText: data.text, statusTag: '已校对' });
    }
    break;

   case 'input.completed':
    if (data.outcome === 'response') {
     if (state.voiceState !== 'ai_speaking') setVoiceState('thinking');
    } else if (data.outcome === 'no_response') {
     if (state.voiceState === 'thinking' || state.voiceState === 'user_speaking') {
      setVoiceState(state.muted ? 'muted' : 'listening');
     }
    }
    break;

   case 'response.created': {
    const rid = String(data.run_id || '');
    state.currentRunId = rid;
    state.currentTurnId = String(data.turn_id || '');
    if (rid && !runMeta.has(rid)) runMeta.set(rid, { hasAudio: false, text: '' });
    emit('onAssistantTranscript', { runId: rid, text: undefined, statusTag: '回复中', kind: data.kind || 'speech' });
    notifyState();
    break;
   }

   case 'response.audio.started':
    state.currentRunId = String(data.run_id || '');
    state.currentTurnId = String(data.turn_id || '');
    player.onAudioStarted(data.run_id, data.turn_id);
    setVoiceState('ai_speaking');
    break;

   case 'response.audio.context':
    player.pushContext(data);
    break;

   case 'response.audio.done':
    player.onAudioDone(data.run_id, data.turn_id);
    break;

   case 'response.audio.stop':
    player.stopRun(data.run_id, data.turn_id, data.reason || 'barge_in');
    setVoiceState('interrupted');
    break;

   case 'output.transcript.updated':
    if (data.run_id) {
     const rid = String(data.run_id);
     const meta = runMeta.get(rid) || { hasAudio: false, text: '' };
     meta.text = data.text || '';
     runMeta.set(rid, meta);
     emit('onAssistantTranscript', { runId: rid, text: meta.text, statusTag: '回复中' });
    }
    break;

   case 'output.transcript.done':
    if (data.run_id) {
     const rid = String(data.run_id);
     const meta = runMeta.get(rid) || { hasAudio: false, text: '' };
     meta.text = data.text || '';
     runMeta.set(rid, meta);
     emit('onAssistantTranscript', { runId: rid, text: meta.text, statusTag: '' });
    }
    break;

   case 'response.interrupted': {
    const rid = String(data.run_id || '');
    if (rid) {
     const meta = runMeta.get(rid);
     const heard = typeof data.text === 'string' ? data.text : undefined;
     if (heard === '' && (!meta || !meta.hasAudio)) {
      runMeta.delete(rid);
      emit('onAssistantTranscript', { runId: rid, remove: true });
     } else {
      emit('onAssistantTranscript', { runId: rid, text: heard, statusTag: '已打断' });
     }
    }
    if (state.currentRunId === rid) {
     state.currentRunId = '';
     state.currentTurnId = '';
    }
    if (state.callActive && state.bridgeReady && !state.closing) {
     setVoiceState(state.muted ? 'muted' : 'listening', '已切换为你继续说话');
    }
    break;
   }

   case 'response.ended': {
    const rid = String(data.run_id || '');
    const meta = runMeta.get(rid);
    if (data.status === 'aborted' && (!meta || (!meta.text.trim() && !meta.hasAudio))) {
     runMeta.delete(rid);
     emit('onAssistantTranscript', { runId: rid, remove: true });
    } else if (rid) {
     emit('onAssistantTranscript', {
      runId: rid,
      text: meta ? meta.text : undefined,
      statusTag: data.status === 'failed' ? '失败' : '',
     });
    }
    if (state.currentRunId === rid && player.activeCount === 0) {
     state.currentRunId = '';
     state.currentTurnId = '';
     if (state.callActive && state.bridgeReady && !state.closing) {
      setVoiceState(state.muted ? 'muted' : 'listening');
     }
    }
    break;
   }

   case 'session.paused':
    setVoiceState('paused');
    break;

   case 'session.resumed':
    setVoiceState(state.muted ? 'muted' : 'listening');
    break;

   case 'session.closing': {
    const reason = data.reason || '服务端即将结束连接';
    emit('onSystemNote', `连接预告关闭：${reason}`);
    emit('onAlert', {
     message: data.reconnect ? `服务端切换（${reason}），即将尝试恢复原会话…` : `本次通话即将结束：${reason}`,
     warn: true,
     showReconnect: false,
    });
    break;
   }

   case 'session.closed': {
    state.lastUsage = data.usage || null;
    if (state.lastUsage) {
     const sec = ((state.lastUsage.audio_duration_ms || 0) / 1000).toFixed(1);
     emit('onSystemNote', `语音通话已结束 · 计费时长 ${sec} 秒`);
    }
    emit('onUsage', state.lastUsage);
    finalizeClosedCall();
    break;
   }

   case 'error': {
    const errObj = data.error || {};
    const codeStr = String(errObj.code || 'error');
    const errText = String(errObj.message || '语音连接错误');
    const is429 = codeStr.includes('429') || /429|rate.?limit|too many|并发/i.test(errText);
    emit('onAlert', {
     message: is429
      ? `语音服务繁忙（HTTP 429）：${errText}`
      : `协议提示（${codeStr}）：${errText}`,
     warn: !is429,
     showReconnect: is429,
    });
    break;
   }

   default:
    break;
  }
 }

 function openWebSocket({ isReconnect = false } = {}) {
  const wsUrl = buildWsUrl({
   session_id: isReconnect ? state.sessionId : '',
   user_id: state.userId,
   user_name: state.sessionMeta.userName || '',
   user_stage: state.sessionMeta.userStage || '',
   user_aim: state.sessionMeta.userAim || '',
   scene_context: state.sessionMeta.sceneContext || '',
   mode: state.sessionMeta.mode || 'free',
   voice_id: state.voiceId,
   scenario: state.scenario,
   speed: state.speed,
   time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai',
  });

  setConnState(isReconnect ? 'reconnecting' : 'connecting');
  setVoiceState(isReconnect ? 'reconnecting' : 'connecting');

  const ws = new WebSocket(wsUrl);
  ws.binaryType = 'arraybuffer';
  state.ws = ws;

  ws.onmessage = ev => {
   if (state.ws !== ws) return;
   if (state.closing) {
    if (typeof ev.data === 'string') {
     try { if (JSON.parse(ev.data).action === 'session.closed') finalizeClosedCall(); } catch {}
    }
    return;
   }
   if (ev.data instanceof ArrayBuffer) {
    player.enqueuePcmBinary(ev.data);
    return;
   }
   try { handleServerMessage(JSON.parse(ev.data), ws); } catch {}
  };

  ws.onerror = () => {};

  ws.onclose = ev => {
   if (state.ws !== ws) return;
   state.ws = null;
   state.bridgeReady = false;
   stopHeartbeat();

   if (ws._bridgeErrorHandled) {
    return;
   }
   if (state.closing) {
    finalizeClosedCall();
    return;
   }
   if (!state.callActive) {
    setConnState('disconnected');
    return;
   }
   if (ev.code === 4001 || ev.code === 4002) {
    stop({ sendClose: false, finalState: 'error' });
    return;
   }
   const reason = ev.reason || `WebSocket 已断开（code ${ev.code}）`;
   scheduleReconnect(reason, { resetSession: ev.code === 1008 });
  };
 }

 let attempt = 0;
 function finalizeClosedCall() {
  ++attempt;
  mic.stop();
  player.stopAllLocal();
  stopHeartbeat();
  clearReconnectTimer();
  if (state.closeFallbackTimer) {
   clearTimeout(state.closeFallbackTimer);
   state.closeFallbackTimer = null;
  }
  if (state.ws) {
   const old = state.ws;
   state.ws = null;
   try { old.close(1000, 'Session closed'); } catch {}
  }
  state.callActive = false;
  state.closing = false;
  state.bridgeReady = false;
  state.callStartMs = 0;
  setConnState('disconnected');
  setVoiceState('disconnected', '语音已断开，随时可重新开始');
 }

 async function start(meta = {}) {
  if (state.callActive || state.closing) return false;
  const ticket = ++attempt;
  const current = () => ticket === attempt && state.callActive && !state.closing;
  state.sessionMeta = { ...meta };
  emit('onClearAlert');

  state.callActive = true;
  state.closing = false;
  state.bridgeReady = false;
  state.muted = Boolean(meta.muted);
  state.reconnectAttempt = 0;
  state.lastUsage = null;
  state.sessionId = '';
  state.currentRunId = '';
  state.currentTurnId = '';
  state.callStartMs = 0;
  state.rttMs = 0;
  state.rateLimitNoted = false;

  setConnState('connecting');
  setVoiceState('connecting', '正在请求麦克风权限并初始化音频引擎…');

  try {
   await player.ensureReady();
   if (!current()) return false;
   await mic.start(current);
   if (!current()) return false;
   openWebSocket({ isReconnect: false });
  } catch (err) {
   if (!current()) return false;
   let friendly = `无法启动麦克风：${err?.message || err}`;
   if (err?.name === 'NotAllowedError') {
    friendly = '麦克风权限被拒绝，请在浏览器地址栏允许访问麦克风后重试。';
   } else if (err?.name === 'NotFoundError') {
    friendly = '未检测到可用的麦克风设备，请检查音频输入设置。';
   }
   emit('onAlert', { message: friendly, warn: false, showReconnect: false });
   await stop({ sendClose: false, finalState: 'error', customSub: friendly });
   return false;
  }

  return true;
 }

 async function stop({ sendClose = true, finalState = 'disconnected', customSub = '' } = {}) {
  const ticket = ++attempt;
  state.closing = true;
  clearReconnectTimer();
  stopHeartbeat();

  state.bridgeReady = false;
  state.currentRunId = '';
  state.currentTurnId = '';

  await mic.stop();
  if (ticket !== attempt) return;
  player.stopAllLocal();

  if (sendClose && state.ws && state.ws.readyState === WebSocket.OPEN) {
   state.closing = true;
   setConnState('closing');
   setVoiceState('closing');
   sendJson({ action: 'session.close' });

   if (state.closeFallbackTimer) clearTimeout(state.closeFallbackTimer);
   state.closeFallbackTimer = setTimeout(() => {
    if (state.closing) finalizeClosedCall();
   }, GRACEFUL_CLOSE_MS);
   return;
  }

  if (state.ws) {
   const old = state.ws;
   state.ws = null;
   try { old.close(1000, 'Client ended call'); } catch {}
  }
  state.callActive = false;
  state.closing = false;
  state.callStartMs = 0;
  setConnState(finalState === 'error' ? 'error' : 'disconnected');
  setVoiceState(finalState, customSub);
 }

 function toggleMute() {
  if (!state.callActive || !state.bridgeReady || state.closing) return false;
  state.muted = !state.muted;
  mic.stream?.getAudioTracks().forEach(track => { track.enabled = !state.muted; });
  sendJson({ action: 'mic_state', enabled: !state.muted });
  setVoiceState(state.muted ? 'muted' : (player.activeCount > 0 ? 'ai_speaking' : 'listening'));
  return state.muted;
 }

 function interrupt() {
  if (!state.callActive || !state.bridgeReady) return false;
  const runId = state.currentRunId;
  const turnId = state.currentTurnId;
  if (runId) {
   sendJson({ action: 'response.cancel', run_id: runId });
   player.stopRun(runId, turnId, 'user_button_interrupt');
  } else {
   sendJson({ action: 'response.cancel' });
   player.stopAllLocal();
  }
  setVoiceState('interrupted');
  return runId || true;
 }

 function sendText(text,interview=false) {
  const clean = String(text || '').trim();
  if (!clean || !state.callActive || !state.bridgeReady) return false;
  sendJson({
   action: 'conversation.item.create',
   item: { type: 'message', role: 'user', content: clean },
  });
  sendJson({
   action: 'response.create',
   event_id: 'txt_' + Date.now(),
   response: {
    instructions: interview
     ? '请根据第一阶段十题偏好小访谈的进度回应。收到明确选择后自然进入下一题，模糊时复述当题三个选项，Q10 完成后说出固定收尾提示。'
     : '你是小饼，请紧扣用户刚发来的文字消息，用简短的口语回复，只问一个核心问题。',
    interrupt: true,
   },
  });
  return true;
 }

 function triggerResponse(instructions, { interrupt: shouldInterrupt = false } = {}) {
  if (!state.callActive || !state.bridgeReady) return false;
  return sendJson({
   action: 'response.create',
   event_id: 'evt_' + Date.now(),
   response: { instructions, interrupt: Boolean(shouldInterrupt) },
  });
 }

 function setVoice(voiceId) {
  if (!voiceId) return;
  state.voiceId = voiceId;
  writeSaved(STORAGE_VOICE_KEY, voiceId);
  if (state.callActive && state.bridgeReady && !state.closing) {
   sendJson({ action: 'change_voice', voice_name: voiceId });
  }
 }

 function setScenario(scenario) {
  if (!['normal', 'eager', 'cautious'].includes(scenario)) return;
  state.scenario = scenario;
  writeSaved(STORAGE_SCENARIO_KEY, scenario);
 }

 function setSpeed(speed) {
  const num = Number(speed);
  if (!Number.isFinite(num) || num < 0.5 || num > 1.5) return;
  state.speed = String(num);
  writeSaved(STORAGE_SPEED_KEY, state.speed);
  if (state.callActive && state.bridgeReady && !state.closing) {
   sendJson({ action: 'media.output.configure', speed: num });
  }
 }

 function reconnectNow() {
  if (!state.callActive) return start(state.sessionMeta);
  clearReconnectTimer();
  if (state.ws) {
   const old = state.ws;
   state.ws = null;
   try { old.close(1000, 'Manual reconnect'); } catch {}
  }
  state.reconnectAttempt = 0;
  state.rateLimitNoted = false;
  openWebSocket({ isReconnect: Boolean(state.sessionId) });
  return true;
 }

 async function checkHealth() {
  const base = getApiBase();
  try {
   const res = await fetch(`${base}/api/health`, {
    method: 'GET', redirect: 'error', cache: 'no-store',
    signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined,
   });
   if (!res.ok) throw new Error(`HTTP ${res.status}`);
   const info = await res.json();
   return { ok: true, base, info };
  } catch (err) {
   return { ok: false, base, error: err?.message || String(err) };
  }
 }

 window.addEventListener('offline', () => {
  if (state.callActive && !state.closing) {
   scheduleReconnect('设备网络已断开');
  }
 });

 window.addEventListener('online', () => {
  if (state.callActive && !state.closing && !state.bridgeReady) {
   emit('onClearAlert');
   state.reconnectAttempt = 0;
   openWebSocket({ isReconnect: Boolean(state.sessionId) });
  }
 });

 window.addEventListener('beforeunload', () => {
  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
   try { state.ws.send(JSON.stringify({ action: 'session.close' })); } catch {}
  }
 });

 return {
  start,
  stop,
  toggleMute,
  interrupt,
  sendText,
  triggerResponse,
  reconnectNow,
  checkHealth,
  getApiBase,
  setApiBase,
  getUserId: () => state.userId,
  setVoice,
  setScenario,
  setSpeed,
  getSettings: () => ({
   apiBase: state.apiBaseOverride,
   effectiveApiBase: getApiBase(),
   voiceId: state.voiceId,
   scenario: state.scenario,
   speed: state.speed,
  }),
  getLevels: () => {
   const outLv = player.getOutputLevel();
   state.outLevel = state.outLevel * 0.65 + outLv * 0.35;
   return { mic: state.micLevel, out: state.outLevel };
  },
  getElapsedSec: () => (state.callStartMs ? Math.max(0, Math.floor((Date.now() - state.callStartMs) / 1000)) : 0),
  get active() { return state.callActive; },
  get ready() { return state.bridgeReady; },
  get closing() { return state.closing; },
  get muted() { return state.muted; },
  get voiceState() { return state.voiceState; },
 };
};
