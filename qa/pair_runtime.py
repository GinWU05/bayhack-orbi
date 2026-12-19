"""Soak-test the actual desktop reel, UI overlays and GPU resources after repeated scene changes."""
from desktop import desktop, device, stats, save, Path
import argparse

TITLE="""async seconds=>{
 const v=document.querySelector('video.standby');
 const last=performance.now(),t0=v.currentTime;
 let n=0,loop=0,prev=t0,gap=0,worst=0,done=false,id;
 const listen=(now,f)=>{
   n++;if(f.mediaTime+.5<prev)loop++;prev=f.mediaTime;
   if(gap)worst=Math.max(worst,now-gap);gap=now;
   if(!done)id=v.requestVideoFrameCallback(listen)
 };
 id=v.requestVideoFrameCallback(listen);
 await new Promise(resolve=>setTimeout(resolve,seconds*1000));
 done=true;v.cancelVideoFrameCallback(id);
 const q=v.getVideoPlaybackQuality();
 return {from:t0,to:v.currentTime,n,loop,worst:Math.round(worst),seconds:(performance.now()-last)/1000,
      frames:q.totalVideoFrames,drops:q.droppedVideoFrames,gl:!!window.studio,paused:v.paused,videoCount:reels.childElementCount}
}"""
SAMPLE="""async duration=>{
 const meta=studio.renderer.info;
 const start=performance.now(),first=meta.render.frame,pet=orbi.stats.frames;
 let prev=first,at=start,events=[],rafs=0;
 do{
   const curr=await new Promise(requestAnimationFrame);
   rafs++;
   if(meta.render.frame!==prev){events.push(curr-at);at=curr;prev=meta.render.frame}
 }while(performance.now()-start<duration);
 const end=performance.now(),dt=events.slice(1).sort((a,b)=>a-b);
 const count=meta.render.frame-first;
 return {ms:Math.round(end-start),draws:count,pet:orbi.stats.frames-pet,rafs,
    fps:+(count*1000/(end-start)).toFixed(1),p95:+(dt[Math.floor(dt.length*.95)]||0).toFixed(2),
    over50:dt.filter(v=>v>50).length,max:+(dt.at(-1)||0).toFixed(2),mode:studio.mode,
    geometries:meta.memory.geometries,programs:meta.programs.length,textures:meta.memory.textures,
    activeWebGL:document.querySelectorAll('#stage canvas').length,
    usedHeap:performance.memory?.usedJSHeapSize||null}
}"""

def test(p,url,dest,cycles,seconds):
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function("document.querySelector('video.standby')?.currentTime>.1")
    if p.is_visible('#voiceOpt'):p.uncheck('#voiceOpt')
    report={'title':p.evaluate(TITLE,seconds),'sessions':[]}
    title=report['title']
    print('title',title,flush=True)
    assert not title['gl'] and not title['paused'] and title['videoCount']==1
    assert title['n']>seconds*12 and title['loop']>=int(seconds/12.25)
    p.click('#quickStart')
    p.wait_for_selector('body[data-stage=morning]',timeout=45000)
    report['device']=device(p)
    def click(id):
        p.locator('[data-action="'+id+'"]:visible').first.click()
    def jump(kind,item):
        p.keyboard.press('t')
        click('seek:'+kind+':'+item)
        p.wait_for_selector('#dayLine',state='hidden')
        p.wait_for_function('!studio.moving')
    def sample(name,ms=2000):
        result=p.evaluate(SAMPLE,ms)
        result.update(stats(p))
        print(name, {k:result[k] for k in ['fps','draws','pet','p95','over50','calls','geometries','textures','programs']},flush=True)
        assert result['activeWebGL']==1
        if name in ('time','chat','notes','reduced'):assert result['draws']==0,result
        else:assert result['draws']>3,result
        return result
    p.wait_for_timeout(1700)
    report['morning']=sample('morning',3000)
    p.keyboard.press('t');p.wait_for_timeout(500)
    report['time']=sample('time')
    p.keyboard.press('Escape')
    p.click('#companion')
    p.wait_for_selector('#conversation')
    p.wait_for_timeout(650)
    report['chat']=sample('chat')
    p.click('#closeChat')
    p.keyboard.press('F1');p.wait_for_timeout(500)
    report['help']=sample('notes')
    p.keyboard.press('Escape')
    p.click('#still')
    p.wait_for_timeout(550)
    report['reduced']=sample('reduced')
    p.click('#still')
    click('phone')
    p.wait_for_selector('body[data-stage=mail]')
    click('depart')
    p.wait_for_function('walker.guiding')
    report['walk']=sample('walk',2400)
    if p.is_visible('[data-action=jump]'):click('jump')
    p.wait_for_selector('body[data-stage=desk]')
    for i in range(cycles):
        # Use the live time ruler and scene materials; no test-only state injection.
        click('team:M')
        click('brief')
        p.wait_for_timeout(540)
        if not i:report['lab']=sample('lab')
        jump('M','M03')
        click('open:compare')
        p.wait_for_function('!studio.moving')
        click('clip:contract:0')
        click('open:report');p.wait_for_function('!studio.moving')
        click('back')
        jump('M','M08')
        jump('M','desk')
        click('team:L')
        click('brief')
        jump('L','L06')
        p.wait_for_timeout(360)
        if not i:report['court']=sample('court')
        jump('L','L07')
        jump('L','L08')
        jump('L','desk')
        p.wait_for_timeout(480)
        report['sessions'].append(sample('round '+str(i+1),1250))
        assert not p.locator('#reels video').count()
    start=report['sessions'][1];end=report['sessions'][-1]
    for field in ('textures','geometries','programs'):
        assert end[field]<=start[field]+1, (field,start,end)
    p.keyboard.press('Home')
    p.wait_for_function("document.querySelector('video.standby')?.currentTime>.25")
    report['returned']=p.evaluate(SAMPLE,1600)
    assert not report['returned']['draws'] and not report['returned']['pet']
    p.click('#continueStart')
    p.wait_for_selector('body[data-stage=desk]')
    p.wait_for_timeout(480)
    report['resumed']=sample('resumed')
    save(dest/'runtime.json',report)
    print('PASS: looping standby; zero hidden renders in time/notes/chat; moving camera; resource plateau; re-entry',flush=True)
if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('name');a.add_argument('--entry',default='PLAY.html')
    a.add_argument('--cycles',type=int,default=5);a.add_argument('--seconds',type=int,default=26)
    a.add_argument('--channel',default='chrome');a.add_argument('--size',default='1440x900')
    opt=a.parse_args();assert opt.name.isidentifier() and opt.cycles>=3 and opt.seconds>=13
    with desktop(opt.channel,size=tuple(map(int,opt.size.split('x')))) as (p,base):
        test(p,base+opt.entry,Path('.qa-local/pair-1219')/opt.name,opt.cycles,opt.seconds)
