// Reusable, user-initiated dictation for the end-of-shift debrief and later visits.
// No audio blobs, recognizer objects or interim transcripts are written to a dossier.
window.PairVoice=(()=>{
 let current=null;
 const recognition=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
 const release=stream=>stream?.getTracks().forEach(t=>t.stop());
 function resetButton(r){
  r.button.classList.remove('listening');r.button.setAttribute('aria-pressed','false');
  r.button.innerHTML=r.original
 }
 function stop(){
  const r=current;if(!r)return;
  current=null;
  clearInterval(r.timer);clearTimeout(r.cutoff);
  r.input.removeEventListener('input',r.mark);
  try{r.recognizer?.abort()}catch{}
  try{if(r.recorder?.state==='recording')r.recorder.stop()}catch{}
  release(r.stream);
  if(r.url)URL.revokeObjectURL(r.url);
  r.replay?.pause();r.replay?.remove();
  resetButton(r);r.label.textContent=''
 }
 function finish(r){
  if(current!==r||r.stopped)return;
  r.stopped=true;clearInterval(r.timer);clearTimeout(r.cutoff);resetButton(r);
  try{r.recognizer?.stop()}catch{}
  try{if(r.recorder?.state==='recording')r.recorder.stop()}catch{}
  release(r.stream);
  r.label.textContent=r.words?'转写可编辑，确认后再发送。':r.stream?'未听到文字，可回听后补写。':'已取消录音。'
 }
 function show(r){
  if(current!==r||r.stopped)return;
  const sec=Math.floor((performance.now()-r.start)/1000);
  r.label.textContent='录音 '+sec+' / 90 秒　'+(r.reason||'正在听…')
 }
 async function listen(r){
  const STT=recognition();let local=false;
  try{
   if(STT?.available&&'processLocally' in STT.prototype){
    local=await STT.available({langs:['zh-CN'],processLocally:true})==='available'
   }
  }catch{}
  if(current!==r||r.stopped)return;
  if(!STT||(!local&&!r.cloud)){
   r.reason='无本机中文转写，可回听后补写。';show(r);return
  }
  try{
   const rec=r.recognizer=new STT();
   if(local)rec.processLocally=true;
   rec.lang='zh-CN';rec.continuous=true;rec.interimResults=true;
   rec.onresult=event=>{
    if(current!==r||r.edited||!r.input.isConnected)return;
    const words=Array.from(event.results,v=>v[0].transcript).join('，').trim();
    if(!words)return;
    r.words=words;
    r.input.value=(r.base+(r.base?' ':'')+words).slice(0,r.input.maxLength);
    r.changing=true;r.input.dispatchEvent(new Event('input',{bubbles:true}));r.changing=false;
    if(r.stopped)r.label.textContent='转写可编辑，确认后再发送。'
   };
   rec.onerror=()=>{if(current===r){r.reason='转写不可用，可回听后补写。';show(r)}};
   r.reason=local?'本机中文转写':'浏览器语音转写';
   rec.start(r.stream.getAudioTracks()[0])
  }catch{r.reason='转写不可用，可回听后补写。';show(r)}
 }
 async function start(button,input){
  if(current?.button===button&&!current.stopped){finish(current);return}
  stop();
  const box=button.closest('.reviewVoice'),label=box.querySelector('[role=status]');
  const r=current={button,label,input,base:input.value.trim(),original:button.innerHTML,
   cloud:!!box.closest('dialog')?.querySelector('#allowSpeech')?.checked};
  button.setAttribute('aria-pressed','true');button.classList.add('listening');
  button.textContent='取消';label.textContent='等待麦克风权限…';
  r.mark=()=>{if(!r.changing)r.edited=true};
  input.addEventListener('input',r.mark);
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('no microphone');
   const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   if(current!==r||r.stopped||!input.isConnected){release(stream);return}
   r.stream=stream;
   if(window.MediaRecorder){
    const recorder=r.recorder=new MediaRecorder(stream),parts=[];
    recorder.ondataavailable=e=>{if(current===r&&e.data.size)parts.push(e.data)};
    recorder.onstop=()=>{
     if(current!==r||!parts.length)return;
     const replay=r.replay=document.createElement('audio');
     replay.src=r.url=URL.createObjectURL(new Blob(parts,{type:recorder.mimeType||parts[0].type}));
     replay.controls=true;replay.setAttribute('aria-label','回听本次录音');
     replay.setAttribute('controlslist','nodownload');box.append(replay)
    };
    recorder.onerror=()=>{if(current===r){finish(r);label.textContent='录音中断，请打字或重试。'}};
    recorder.start()
   }else if(!recognition())throw Error('no recorder');
   button.textContent='结束录音';r.start=performance.now();
   show(r);r.timer=setInterval(()=>show(r),1000);
   r.cutoff=setTimeout(()=>finish(r),90000);
   listen(r)
  }catch(e){
   if(current!==r||r.stopped)return;
   finish(r);
   label.textContent=e.name==='NotAllowedError'?'麦克风权限未开启，可改用打字。':'没有可用的麦克风，可直接打字。';
   input.focus({preventScroll:true})
  }
 }
 document.addEventListener('click',e=>{
  const button=e.target.closest('[data-dictate]');if(!button)return;
  const root=button.closest('#drawer,#pairVisit'),input=Array.from(root.querySelectorAll('textarea')).find(el=>el.name===button.dataset.dictate);
  if(input)start(button,input)
 });
 window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 document.addEventListener('toggle',e=>{if(e.target.tagName==='DETAILS'&&!e.target.open&&current&&e.target.contains(current.button))stop()},true);
 return {stop,get active(){return !!current&&!current.stopped}}
})();
