"""Reproducible real browser stills. The seek control and keyboard are user-facing."""
from artcheck import ROOT, sync_playwright, Path, readback, save
import argparse, json
def seek(p,t):
    p.locator('#seekFilm').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("input",{bubbles:true}))}',t)
    p.wait_for_function('t=>Math.abs(cinema.status.time-t)<.09',arg=t)
    p.wait_for_timeout(245)
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('label')
    ap.add_argument('times',nargs='*',type=float)
    ap.add_argument('--width',type=int,default=1280)
    ap.add_argument('--height',type=int)
    ap.add_argument('--entry',default='index.html')
    args=ap.parse_args()
    dest=ROOT/('.qa-local/rounds' if args.label.startswith('try') else 'qa/shots/art')/args.label
    dest.mkdir(parents=True,exist_ok=True)
    failures=[];stats={}
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True)
        try:
            p=b.new_page(viewport={'width':args.width,'height':args.height or round(args.width*9/16)},offline=True)
            p.on('console',lambda e:(failures.append(e.text),print('console',e.text[:1000],flush=True)) if e.type=='error' else None)
            p.on('pageerror',lambda e:(failures.append(str(e)),print(e.stack,flush=True)))
            p.on('request',lambda r:failures.append(r.url) if r.url.startswith(('http:','https:')) else None)
            p.goto((ROOT/args.entry).as_uri())
            p.wait_for_function("!!window.cinema || document.body.classList.contains('unavailable')",timeout=20000)
            assert not failures,failures
            p.wait_for_timeout(1250)
            def snap(tag):
                path=dest/(tag+'.png')
                p.screenshot(path=str(path))
                readback(path)
                stats[tag]=p.evaluate('({...cinema.status,phase:document.body.dataset.phase,mode:studio.mode,tex:studio.renderer.info.memory.textures})')
                assert not failures,failures
            snap('title')
            p.click('#playNow')
            p.wait_for_timeout(186);snap('tap')
            p.wait_for_function('cinema.status.time>.15',timeout=14000)
            p.click('#pauseFilm')
            for t in args.times or [2,6.5,8.85,10.9,13,15.8,17.9,19.7,22.5,25.7,30.7,34,36.9,37.95,39.33,40.88]:
                seek(p,t);snap('t'+('%g'%t).replace('.','_'))
            seek(p,41.6)
            p.click('#pauseFilm')
            p.wait_for_function("walker.active",timeout=4500)
            p.wait_for_timeout(399);snap('land')
            p.keyboard.down('w');p.wait_for_timeout(640);p.keyboard.up('w')
            p.wait_for_timeout(110);snap('walk')
            assert p.evaluate('walker.pose.z<10&&!walker.guiding&&cinema.status.transfers===1&&document.getElementById("walkHelp").hidden')
            save(dest/'stills.json',stats)
            print('PASS title / seek / pause / entry / walk')
        finally:b.close()
if __name__=='__main__':main()
