"""Repeatable source-view QA. No screenshots are used to build the 3D world."""
import argparse, hashlib, json, math, statistics, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from desktop import ROOT, stats, device, save, readback

# Fixed world poses: position (m), target (m), vertical field (deg).
VIEWS = {
    'F_Bay': ([0,1.58,10.35],[0,1.58+math.tan(.105),9.35],68),
    'turn': ([.82,1.58,5.64],[4.1,1.89,.51],64),
    'under-tree': ([-3.62,1.58,7.99],[-5.35,2.1,4.42],72),
    'door': ([6.54,1.58,4.52],[6.87,1.73,.39],69),
    'G_Office': ([6.84,1.33,.134],[6.84,1.18,-2.92],61.6),
    'threshold': ([6.84,1.28,.44],[6.84,1.172,-2.92],61.6),
    'inside': ([6.84,1.29,-.15],[6.84,1.16,-2.92],53),
    'seated': ([6.913,1.56,-1.055],[6.902,.915,-2.674],44),
    'lamp': ([6.246,1.333,-1.777],[6.26,1.006,-2.58],54),
    'files': ([6.365,1.245,-1.824],[6.36,.915,-2.58],51),
    'pier': ([0,1.58,-10.82],[0,1.45,-15.6],65),
    'shelf': ([8.41,1.49,-3.22],[8.12,1.52,-4.93],60),
    'reverse': ([5.07,1.58,-3.33],[6.83,1.46,.34],61),
    'home-door': ([-6.57,1.58,5.94],[-6.84,2.73,.48],70),
    'home': ([-6.84,1.45,-.34],[-6.84,1.23,-3.89],69),
    'sofa': ([-5.8,1.45,-1.39],[-9.32,1.14,-2.623],63),
    'return-home': ([-7.971,1.46,-3.237],[-6.84,1.42,.20],66),
    'window': ([-6.815,1.18,-2.86],[-6.84,.914,-4.08],48),
    'study': ([-6.84,1.58,-1.16],[-6.84,1.22,-3.99],65),
    'porch-turn': ([-6.84,1.58,1.71],[-2.11,1.426,6.742],68),
    'gardens': ([-.311,1.58,-7.44],[.349,1.857,9.7],69),
    'south': ([2.12,1.58,5.832],[-.614,1.97,11.709],65),
    'headland': ([-11.98,1.58,3.871],[-21.12,1.38,2.95],69),
    'east-bank': ([11.73,1.58,-4.75],[21.05,1.24,-2.214],67),
    'pier-edge': ([.708,1.58,-12.21],[5.32,.97,-17.74],62),
    'walkway': ([.16,1.58,-1.03],[.18,1.59,-6.3],66)
}

def photos(page, label, requested):
    dest=Path('.qa-local/rounds' if label.startswith('try') else 'qa/shots/art')/label
    dest.mkdir(parents=True,exist_ok=True)
    # Disable animations at their authored origin for A/B. Only strip the HUD.
    page.emulate_media(reduced_motion='reduce')
    page.add_style_tag(content="body > :not(#stage):not(script){visibility:hidden!important}")
    view={}
    for k in requested or VIEWS:
        pose=VIEWS[k]
        h,m=(14,10) if k in ('G_Office','seated','inside','threshold','reverse','lamp','files','shelf') else (7,12)
        page.evaluate("""([pose,h,m])=>{
            studio.shiftTime?.(h,m);
            const [eye,aim,f]=pose, offset=studio.room.position;
            const local=a=>new THREE.Vector3(...a).sub(offset).toArray();
            studio.presets.photo=[local(eye),local(aim),f,0];studio.go('photo',true);
            studio.render()
        }""",[pose,h,m])
        page.wait_for_timeout(170)
        path=dest/(k+'.png')
        page.screenshot(path=str(path),animations='disabled')
        readback(path)
        if label=='tryPoster' and k=='F_Bay':
            poster=ROOT/'art/orbi/cinema/bay-entry.jpg'
            poster.parent.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=str(poster),animations='disabled',type='jpeg',quality=90)
            readback(poster)
        view[k]=dict(pose=pose,time=f"{h:02}:{m:02}",stats=stats(page))
    save(dest/'cameras.json',view)

def measure(seq):
    s=sorted(seq)
    return dict(n=len(s),p50=round(statistics.median(s),2),p95=round(s[math.ceil(len(s)*.95)-1],2),
                mean=round(statistics.mean(s),2),max=round(s[-1],2))

def profile(p,label,cold,repeat):
    info=dict(browser=device(p),entryMs=round(cold,1),method='Real rAF and render intervals, no capture, keyboard 1 > 3 > 4 > 2. Values in ms. DPR 1.',runs=[])
    if p.locator('#freeStart').count():
        p.click('#freeStart')
    else:
        p.click('#playNow');p.get_by_role('button',name='直接探索',exact=True).click()
    p.wait_for_function('walker.active && !walker.guiding')
    p.wait_for_timeout(900)
    p.evaluate("""()=>{
        const r=studio.renderer,fn=r.render.bind(r);
        let frames=[],renders=[],rows=[];
        function track(t){frames.push(t);requestAnimationFrame(track)}
        requestAnimationFrame(track);
        r.render=(sc,cam)=>{
            if(sc!==studio.scene)return fn(sc,cam);
            const t=performance.now();renders.push(t);fn(sc,cam);
            const a=r.info.render;
            rows.push([a.calls,a.triangles,r.info.memory.textures,performance.now()-t]);
        };
        window.samples=()=>{const m={frames,renders,rows};frames=[];renders=[];rows=[];return m}
    }""")
    for n in range(repeat):
        p.evaluate('samples()')
        for d,goal in ((1,'home'),(3,'sit'),(4,'pier'),(2,'')):
            p.keyboard.press(str(d))
            p.wait_for_function("g=>!walker.guiding && walker.nearby===g",arg=goal,timeout=30000)
        stream=p.evaluate('samples()')
        data={}
        for k in ('frames','renders'):
            times=stream[k]
            delta=[y-x for x,y in zip(times,times[1:]) if y>x]
            data[k]={**measure(delta),'fps':round(1000/statistics.mean(delta),2),'over25ms':sum(v>25 for v in delta),'over50ms':sum(v>50 for v in delta)}
        for i,k in enumerate(('calls','triangles','textures','submissionMs')):
            data[k]=measure([r[i] for r in stream['rows']])
        info['runs'].append(data)
        print('route',n+1,data,flush=True)
        p.wait_for_timeout(350)
    # Measure browser cadence separately after the route. This does not
    # change resolution, motion, graphics or timing of either test run.
    if p.locator('#still').count() and p.get_attribute('#still','aria-pressed')=='false':
        p.click('#still');p.wait_for_timeout(500);p.evaluate('samples()')
        p.wait_for_timeout(2830)
        idle=p.evaluate('samples()')
        t=idle['frames'];delta=[b-a for a,b in zip(t,t[1:]) if b>a]
        info['idleClock']={**measure(delta),'hz':round(1000/statistics.mean(delta),2),'sceneDraws':len(idle['renders'])}
        print('idle rAF reference (not the route)',info['idleClock'],flush=True)
    print(info['browser'],info['entryMs'])
    save('qa/metrics/art-'+label+'.json',info)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('label')
    ap.add_argument('views',nargs='*')
    ap.add_argument('--performance',type=int,default=0)
    ap.add_argument('--width',type=int)
    ap.add_argument('--entry',default='index.html')
    args=ap.parse_args()
    if not all(c.isalnum() or c in '_-' for c in args.label):ap.error('Invalid label')
    width=args.width or (1920 if args.performance else 1672)
    height={1440:900,1672:941,1024:810}.get(width,round(width*9/16))
    with sync_playwright() as pw:
        br=pw.chromium.launch(headless=True,channel='chrome')
        try:
            p=br.new_page(viewport={'width':width,'height':height},offline=True,
                          reduced_motion='no-preference' if args.performance else 'reduce')
            failures=[]
            p.on('pageerror',lambda e: (failures.append(str(e)),print(e,flush=True)))
            def console(m):
                if m.type!='error':return
                print('console',m.text[:440],flush=True)
                failures.append(m.text[:460])
            p.on('console',console)
            p.on('request',lambda r:failures.append(r.url) if r.url.startswith(('https:','http:')) else None)
            t=time.perf_counter()
            p.goto((ROOT/args.entry).as_uri())
            if failures:raise AssertionError(failures)
            p.wait_for_function("window.studio && studio.renderer.info.render.calls>0")
            cold=(time.perf_counter()-t)*1000
            if args.performance:profile(p,args.label,cold,args.performance)
            else:photos(p,args.label,args.views)
            assert not failures,failures
        finally:
            br.close()
if __name__=='__main__':main()
