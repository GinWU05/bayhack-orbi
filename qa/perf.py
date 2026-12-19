"""Measure first visit and repeat motions, not static idle frames."""
from desktop import *
def run(label,channel,width,height):
    out=Path('qa/metrics')/('%s-%s-%s.json'%(label,channel,width))
    with desktop(channel,True,(width,height)) as (p,base):
        t0=time.perf_counter()
        p.goto(base+'index.html')
        p.wait_for_function('window.studio && studio.renderer.info.render.calls>0')
        coldStart=round(1000*(time.perf_counter()-t0),1)
        p.wait_for_timeout(1250)
        street=stats(p)
        start(p)
        p.wait_for_timeout(950)
        report={'street':street,'device':device(p),'dawn':stats(p),'os':platform.system()+' '+platform.release(),
                'firstDrawMs':coldStart,'method':'timed consecutive renderer.render starts during each camera move, idle and first render excluded. Estimated uncompressed scene maps, RGBA8 + mip levels, excluding render targets.'}
        print(report,flush=True)
        p.click('#skip');accept_offer(p,'person')
        p.wait_for_selector('[data-a=table]')
        p.wait_for_timeout(850)
        report['overview']=stats(p)
        act(p,'table')
        p.wait_for_timeout(1000)
        report['work']=stats(p)
        p.evaluate("""()=>{let r=studio.renderer,f=r.render.bind(r);window.times=[];r.render=(...a)=>{times.push(performance.now());return f(...a)}}""")
        total=[]
        for turn in ['cold','warm']:
            report[turn]={}
            for mode in ['chat','contract','bank','report','client','work']:
                p.evaluate('m=>{times.length=0;studio.go(m)}',mode)
                p.wait_for_timeout(1060)
                frames=p.evaluate('times.slice(1).map((t,i)=>+(t-times[i]).toFixed(2))')
                res=stats(p)
                res.update(frames=len(frames)+1,ms=frames)
                report[turn][mode]=res
                if turn=='warm':total.extend(frames)
            series=[f for case in report[turn].values() for f in case['ms']]
            report[turn+'Motion']={'n':len(series),'p95':sorted(series)[math.ceil(.95*len(series))-1],'over33':sum(t>33.33 for t in series),'max':max(series)}
        if total:
            report.update(movingFrames=len(total),median=statistics.median(total),p95=sorted(total)[math.ceil(.95*len(total))-1],over33=sum(i>33.4 for i in total))
        print('cold',report['coldMotion'],'warm motion',report['warmMotion']);print('overview',report['overview'],'work',report['work'],'warm',len(total),report.get('median'),report.get('p95'),flush=True)
        save(out,report)
if __name__=='__main__':
    run(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else 'chrome',*(map(int,sys.argv[3:5]) if len(sys.argv)>=5 else (1440,900)))
