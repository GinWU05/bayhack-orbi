// The lobby has one real start action. Never request a microphone on page load.
// HTTP uses the page origin. A local file requires explicit opt-in to the default Python launcher.
window.entryVoice = (() => {
 const $ = id => document.getElementById(id);
 const option = $('voiceOpt'), dock = $('voiceDock'), label = $('liveStatus');
 const mute = $('liveMic'), end = $('liveEnd'), retry = $('liveRetry');
 const hosted = /^https?:$/.test(location.protocol);
 let client, launch, connect, sequence = 0, waiting = false, note = '', timer;
 const file = location.protocol === 'file:';
 const endpoint = hosted ? location.origin : file ? 'http://127.0.0.1:8000' : '';
 $('voiceChoice').hidden = !endpoint;
 if (file) {
  option.defaultChecked = option.checked = false;
  $('voiceChoice').title = '勾选后，点「开始体验」连接本机语音。请先在游戏目录运行 python start.py。';
 }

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
  label.textContent = !state.bridgeReady ? (state.voiceState === 'reconnecting' ? '小饼重连中' : '连接小饼…')
   : state.muted ? '麦克风已关' : state.aiActive ? '小饼在说话' : '小饼正在听';
 }
 async function begin() {
  if (!client || client.active || waiting) return;
  if (!endpoint || !option.checked) return;
  if (client.getApiBase() !== endpoint) return message('请在「语音与服务」中确认地址后手动连接');
  const id = ++sequence;
  waiting = true;
  note = '';
  dock.hidden = end.hidden = false;
  mute.hidden = retry.hidden = true;
  label.textContent = '检查语音服务';
  try {
   const probe = await client.checkHealth();
   if (id !== sequence) return;
   if (probe.base !== endpoint || client.getApiBase() !== endpoint || !option.checked) return;
   if (!probe.ok || probe.info?.service !== 'orbi-moss-live') {
    return message('请先在游戏目录运行 python start.py，再重试语音。');
   }
   // An unavailable microphone or a missing voice key must not disable
   // the independent text agent, memory, consent and profile endpoints.
   const boot = connect(probe);
   if (!probe.info.api_key_configured) {
    message('小饼语音未配置，可先打字');
    await boot;
    return;
   }
   if (!probe.info.skill_loaded) return message('缺少语音技能 · 本地体验');
   if (!window.isSecureContext) return message('请使用本机地址或 HTTPS');
   if (client.getApiBase() !== endpoint || client.active) return;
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
  get enabled() { return !!endpoint && option.checked },
  get pending() { return waiting },
  begin, cancel, update,
  failed(msg) {
   note = /权限|NotAllowed/.test(msg) ? '未获麦克风权限' :
    /麦克风/.test(msg) ? '麦克风不可用' : '语音暂不可用';
  }
 };
})();
