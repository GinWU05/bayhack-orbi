"""Measure the displayed title rather than just HTML load; separate warm 3D frames."""
import argparse,statistics
from desktop import desktop,device,stats,ROOT,Path,json,save
PROBE=r"""()=>{
const meta=window.probe={events:{},frames:[],tasks:[],gaps:[]},now=()=>+performance.now().toFixed(1);
new PerformanceObserver(l=>l.getEntries().forEach(e=>meta.tasks.push([+e.startTime.toFixed(1),+e.duration.toFixed(1)]))).observe({type:'longtask',buffered:true});
for(const n of ['loadstart','loadedmetadata','loadeddata','play','playing','canplay','waiting','stalled','error','pause']){
 addEventListener(n,e=>{if(e.target?.matches?.('video.standby'))(meta.events[n]??=[]).push(now())},true)
}
const observer=new MutationObserver(()=>{
 const v=document.querySelector('video.standby');if(!v)return;
 observer.disconnect();meta.inDOM=now();
 const step=(t,f)=>{meta.frames.push([Math.round(t),Math.round(f.mediaTime*1000),f.presentedFrames,Math.round(f.expectedDisplayTime),v.style.opacity]);if(t<6400)v.requestVideoFrameCallback(step)};
 v.requestVideoFrameCallback(step)
});observer.observe(document,{childList:true,subtree:true});
let last=0;
function tick(t){if(!meta.ready&&window.walker)meta.ready=now();if(last&&t-last>50)meta.gaps.push([Math.round(t),Math.round(t-last)]);last=t;if(t<6600)requestAnimationFrame(tick)}
requestAnimationFrame(tick)
}"""
def run(p,url,args,dest):
    p.add_init_script('('+PROBE+')()')
    trials=[]
    for i in range(args.runs):
        if i:p.reload(wait_until='commit')
        else:p.goto(url,wait_until='commit')
        p.wait_for_function('window.entryGate && performance.now()>5600',timeout=60000)
        a=p.evaluate("""()=>{
        const v=document.querySelector('video.standby'),q=v?.getVideoPlaybackQuality();
        return {...probe,video:v&&[v.duration,v.currentTime,v.videoWidth,v.videoHeight,v.loop,v.paused,q.totalVideoFrames,q.droppedVideoFrames],
         paint:Object.fromEntries(performance.getEntriesByType('paint').map(x=>[x.name,Math.round(x.startTime)])),
         dcl:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
         heap:performance.memory?.usedJSHeapSize,gl:window.studio?.renderer.info.render.frame||0,ready:probe.ready||null}}""")
        f=a['frames']
        assert len(f)>20 and a['video'][4] and not a['video'][5] and a['video'][1]>2, a
        a.update(first=f[0][0],motion=next(x[0] for x in f if x[1]>0 and x[4]=='1'),worstGap=max(y[0]-x[0] for x,y in zip(f,f[1:])))
        trials.append(a)
        print('title',i,{k:a[k] for k in ['paint','inDOM','first','motion','worstGap','dcl','ready','heap','video','gl']},flush=True)
    result=dict(device=args.channel,url=url,trials=trials,medians={k:statistics.median(t[k] for t in trials) for k in ['first','motion','worstGap','heap']})
    print(result['medians'])
    if args.scene:
        if p.locator('#voiceOpt').is_visible():p.locator('#voiceOpt').uncheck()
        p.click('#quickStart');p.wait_for_selector('body[data-stage=morning]')
        p.wait_for_timeout(1050)
        result["device"]=device(p)
        for name in ['home','map','home-again']:
            if name!='home':
                p.keyboard.press('t')
                p.wait_for_timeout(550)
            t=p.evaluate("""async()=>{
            const d=studio.renderer.info.render,st=performance.now(),a=[],r=[],b=orbi.stats.frames;
            let prev=d.frame,draw=st;
            do{const t=await new Promise(requestAnimationFrame);if(prev!==d.frame){r.push(+(t-draw).toFixed(1));draw=t;prev=d.frame}a.push(+t.toFixed(1))}while(performance.now()-st<3200);
            const sorted=r.slice(1).sort((a,b)=>a-b);
            return {ticks:a.length,draws:r.length,pet:orbi.stats.frames-b,p95:sorted[Math.floor(sorted.length*.95)]||null,over50:r.filter(t=>t>=50).length}
            }""")
            result[name]={**t,**stats(p)}
            print(name,result[name])
    save(dest/'perf.json',result)
if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('name');a.add_argument('--channel',default='chrome')
    a.add_argument('--entry',default='PLAY.html');a.add_argument('--runs',type=int,default=3)
    a.add_argument('--http',action='store_true');a.add_argument('--scene',action='store_true')
    args=a.parse_args()
    assert args.name.isidentifier()
    with desktop(args.channel,http=args.http) as (p,base):
        run(p,base+args.entry,args,Path('.qa-local/pair-1219')/args.name)
