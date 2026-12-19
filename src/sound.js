// 只生成本地非语言提示音。通话交由队友接手后不占用任何采音接口。
(function(){
let ac,voice=false,knock,unlocked=false;
// Opening the Windows audio device can block the main thread for hundreds of
// milliseconds. A silent title, wardrobe preview or archived report needs none.
let initialized=false;
function init(){
 if(initialized)return;
 initialized=true;
 try{
  if(!window.AudioContext)return;
  ac=new AudioContext();
  ac.addEventListener('statechange',deliverOffer);
  knock=ac.createBuffer(1,Math.ceil(ac.sampleRate*.092),ac.sampleRate);
  const data=knock.getChannelData(0);let noise=0;
  for(let i=0;i<data.length;i++){
   const t=i/ac.sampleRate;noise=.78*noise+.22*(Math.random()*2-1);
   data[i]=(.72*noise+.19*Math.sin(2*Math.PI*126*t))*Math.min(1,t*240)*Math.exp(-46*t)
  }
  if(document.getElementById('mute')?.getAttribute('aria-pressed')==='true')voice=true;
  if(voice||document.hidden)audible();else wakeSound()
 }catch{ac=null}
}
function wakeSound(){
 if(!ac||voice||unlocked)return;
 unlocked=true;ac.resume().catch(()=>{unlocked=false})
}
window.footfall=(left,material)=>{
 if(voice||!unlocked||!knock||ac.state!=='running')return;
 const a=ac.createBufferSource(),g=ac.createGain();
 a.buffer=knock;a.playbackRate.value=(left?.97:1.04)*(material==='wood'?.80:1.15);
 g.gain.value=material==='wood'?.074:.047;
 a.connect(g).connect(ac.destination);a.start()
};
function audible(){
 if(!ac)return;
 const on=unlocked&&!document.hidden&&!voice;
 (on?ac.resume():ac.suspend()).catch(()=>{})
}
window.muteGame=muted=>{
 voice=muted;if(voice)pendingOffer=false;else if(ac)unlocked=true;audible()
};
document.addEventListener('visibilitychange',audible);
window.addEventListener('pagehide',e=>{if(!e.persisted&&ac&&ac.state!=='closed')ac.close().catch(()=>{})});
// One shared, seamless bed of air for the quay and road. The noise also
// provides the fibres in a page turn. Never uses a stream or a microphone.
let air,bed,ambience='';
function breeze(){
 if(air)return air;
 air=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate);
 const v=air.getChannelData(0);
 for(let j=0;j<v.length;j++)v[j]=Math.random()*2-1;
 return air
}
function noise(kind,hz){
 const source=ac.createBufferSource(),band=ac.createBiquadFilter(),level=ac.createGain();
 source.buffer=breeze();band.type=kind;band.frequency.value=hz;band.Q.value=.64;
 level.gain.value=0;source.connect(band).connect(level).connect(ac.destination);
 return {source,band,volume:level.gain}
}
window.roomSound=place=>{
 const kind=place==='street'||place==='car'?place:'';
 if(!ac||kind===ambience)return;
 ambience=kind;
 const t=ac.currentTime;
 if(bed){
  const prior=bed;bed=null;
  prior.volume.cancelScheduledValues(t);prior.volume.setTargetAtTime(0,t,.068);
  prior.swell.stop(t+.42);prior.source.stop(t+.42)
 }
 if(!kind||!unlocked)return;
 const car=kind==='car',o=bed=noise('lowpass',car?185:495);
 o.source.loop=true;o.swell=ac.createOscillator();o.swell.frequency.value=car?.31:.17;
 const range=ac.createGain();range.gain.value=car?34:226;
 o.swell.connect(range).connect(o.band.frequency);o.swell.start();
 o.volume.setTargetAtTime(car?.114:.063,t,.19);o.source.start()
};
window.foley=kind=>{
 if(voice||!unlocked||!ac||ac.state!=='running'||document.hidden)return;
 if(kind==='keys'){
  tone(1691,.13,0,.007);tone(2121,.2,.032,.005);tone(1479,.31,.114,.009);tone(2827,.26,.134,.003);
  return
 }
 const t=ac.currentTime,o=noise('bandpass',kind==='paper'?1310:355);
 o.volume.setValueAtTime(0,t);o.volume.linearRampToValueAtTime(.028,t+.036);
 o.volume.linearRampToValueAtTime(.007,t+.08);o.volume.linearRampToValueAtTime(.044,t+.133);
 o.volume.exponentialRampToValueAtTime(.0001,t+.31);
 o.band.frequency.exponentialRampToValueAtTime(kind==='paper'?3050:140,t+.23);
 o.source.start(t,Math.random()*2);o.source.stop(t+.37)
};
window.chime=(f=660)=>tone(f,.19,0,.022);
// On a cold start the first camera frame can precede the output device by
// several hundred ms. Queue this one cue, not a sound from every render frame.
let pendingOffer=false;
function deliverOffer(){
 if(!pendingOffer||ac?.state!=='running')return;
 pendingOffer=false;
 const {phase,stage}=document.body.dataset;
 if(voice||document.hidden||phase!=='shift'||!['morning','mail'].includes(stage))return;
 tone(1318.51,.86,0,.044);tone(2640,.52,.006,.012);tone(1975.53,.74,.086,.024)
}
window.offerDing=()=>{
 init();
 if(!ac||voice)return;
 if(!unlocked&&navigator.userActivation?.hasBeenActive)wakeSound();
 pendingOffer=true;deliverOffer()
};
window.bayTone=bell=>{
 if(bell){
  tone(771,1.31,0,.047);tone(1157,1.89,.055,.022);tone(1540,1.21,.213,.014);
  tone(173,1.82,.706,.03);tone(260,1.21,.774,.023)
 }else{tone(814,.23,0,.023);tone(1030,.31,.122,.017)}
};
function tone(freq,duration,offset,level){
 if(voice||!ac||ac.state!=='running')return;
 const t=ac.currentTime+offset,src=ac.createOscillator(),gain=ac.createGain();
 src.type='sine';src.frequency.value=freq;gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(level,t+.018);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
 src.connect(gain).connect(ac.destination);src.start(t);src.stop(t+duration+.05);
}
function unlock(){
 if(!ac||voice)return;
 if(ac.state==='suspended'){unlocked=false;wakeSound()}
 if(ac.state==='running'){
  window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock)
 }
}
window.addEventListener('pointerdown',unlock);
window.addEventListener('keydown',unlock);
if(window.entryGate)entryGate.onDemand.then(()=>requestAnimationFrame(()=>setTimeout(init,0)));
else init();
window.addEventListener('trial:game',({detail:d})=>{if(d.type==='call.request'){tone(523,.24,0,.026);tone(659,.26,.10,.02)}
 if(d.type==='scene.enter'){tone(783.99,1.33,.42,.044);tone(587.33,1.29,.60,.037)}
});
})();
