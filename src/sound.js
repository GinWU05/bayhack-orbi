// 只生成本地非语言提示音。通话交由队友接手后不占用任何采音接口。
(function(){
let ac,voice=false,knock,unlocked=false;
// Initialise the output device alongside the renderer; resume only on a real user gesture.
try{
 if(window.AudioContext){
  ac=new AudioContext();ac.suspend().catch(()=>{});
  knock=ac.createBuffer(1,Math.ceil(ac.sampleRate*.092),ac.sampleRate);
  const data=knock.getChannelData(0);let noise=0;
  for(let i=0;i<data.length;i++){
   const t=i/ac.sampleRate;noise=.78*noise+.22*(Math.random()*2-1);
   data[i]=(.72*noise+.19*Math.sin(2*Math.PI*126*t))*Math.min(1,t*240)*Math.exp(-46*t)
  }
 }
}catch{ac=null}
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
window.muteGame=muted=>{
 voice=muted;
 if(ac){(muted?ac.suspend():ac.resume()).catch(()=>{})}
};
window.chime=(f=660)=>tone(f,.19,0,.022);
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
window.addEventListener('pointerdown',wakeSound,{once:true});
window.addEventListener('keydown',wakeSound,{once:true});
window.addEventListener('trial:game',({detail:d})=>{if(d.type==='call.request'){tone(523,.24,0,.026);tone(659,.26,.10,.02)}
 if(d.type==='scene.enter'){tone(783.99,1.33,.42,.044);tone(587.33,1.29,.60,.037)}
});
})();
