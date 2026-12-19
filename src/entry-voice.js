// The lobby has one real start action. Never request a microphone on page load.
// Only the Python server on the page's own origin can start a hands-free call.
window.entryVoice = (() => {
 const $ = id => document.getElementById(id);
 const option = $('voiceOpt'), dock = $('voiceDock'), label = $('liveStatus');
 const mute = $('liveMic'), end = $('liveEnd'), retry = $('liveRetry');
 const hosted = /^https?:$/.test(location.protocol);
 let client, launch, connect, sequence = 0, waiting = false, note = '', timer;
 $('voiceChoice').hidden = !hosted;

 function message(text) {
  if (!$('conversation').hidden) {
   $('voiceAlert').hidden = false;
   $('voiceAlertText').textContent = text;
  }
  clearTimeout(timer);
  dock.hidden = false;
  label.textContent = text;
  mute.hidden = end.hidden = true;
  retry.hidden = false;
  timer = setTimeout(() => { if (!client?.active && !waiting) dock.hidden = true }, 7500);
 }
 function cancel() {
  sequence++;
  clearTimeout(timer);
  note = '';
  waiting = false;
  dock.hidden = true;
  if (client?.active && !client.closing) client.stop({sendClose:true});
 }
 function update(state) {
  if (!state.callActive) {
   if (!waiting) dock.hidden = true;
   if (state.voiceState === 'error' && note) message(note);
   return;
  }
  if (state.closing) { dock.hidden = true; return }
  clearTimeout(timer);
  waiting = false;
  dock.hidden = end.hidden = false;
  retry.hidden = true;
  mute.hidden = !state.bridgeReady;
  mute.setAttribute('aria-pressed', String(state.muted));
  mute.textContent = state.muted ? '开麦' : '关麦';
  label.textContent = !state.bridgeReady ? (state.voiceState === 'reconnecting' ? 'MOSS 重连中' : 'MOSS 连接中')
   : state.muted ? '麦克风已关' : state.aiActive ? 'Orbi 在说话' : 'MOSS 正在听';
 }
 async function begin() {
  if (!client || client.active || waiting) return;
  if (client.getApiBase() !== location.origin) return message('请在「语音与服务」中确认地址后手动连接');
  const id = ++sequence;
  waiting = true;
  note = '';
  dock.hidden = end.hidden = false;
  mute.hidden = retry.hidden = true;
  label.textContent = '检查语音服务';
  try {
   const probe = await client.checkHealth();
   if (id !== sequence) return;
   if (!probe.ok || probe.info?.service !== 'orbi-moss-live') return message('未连接后端 · 本地体验');
   // An unavailable microphone or a missing voice key must not disable
   // the independent text agent, memory, consent and profile endpoints.
   const boot = connect(probe);
   if (!probe.info.api_key_configured) {
    message('未配置 MOSS 密钥 · 请设置 MOSS_API_KEY');
    await boot;
    return;
   }
   if (!probe.info.skill_loaded) return message('缺少语音技能 · 本地体验');
   if (!window.isSecureContext) return message('请使用本机地址或 HTTPS');
   if (client.getApiBase() !== location.origin || client.active) return;
   await launch(probe);
  } catch {
   if (id === sequence) message('语音暂不可用 · 本地体验');
  } finally {
   if (id === sequence) {
    waiting = false;
    if (!client.active && retry.hidden) dock.hidden = true;
   }
  }
 }
 mute.onclick = () => client.toggleMute();
 end.onclick = cancel;
 retry.onclick = begin;
 window.addEventListener('pagehide', cancel);
 return {
  bind(voice, start, bootstrap) { client = voice; launch = start; connect = bootstrap },
  get enabled() { return hosted && option.checked },
  get pending() { return waiting },
  begin, cancel, update,
  failed(msg) {
   note = /权限|NotAllowed/.test(msg) ? '未获麦克风权限' :
    /麦克风/.test(msg) ? '麦克风不可用' : '语音暂不可用';
  }
 };
})();
