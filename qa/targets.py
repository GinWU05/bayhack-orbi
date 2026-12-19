"""Approach work labels with a real pointer instead of a programmatic button click."""
from desktop import desktop,snap,save,act,guide,ROOT
import argparse
ap=argparse.ArgumentParser()
ap.add_argument('name')
ap.add_argument('--entry',default='index.html')
ap.add_argument('--probe',action='store_true')
args=ap.parse_args()
dest=ROOT/'.qa-local/rounds'/args.name
def run(p,base):
    p.goto(base+args.entry)
    p.wait_for_function('window.cinema && window.walker')
    p.click('#freeStart');guide(p,3);p.keyboard.press('e')
    p.wait_for_function("document.body.dataset.phase==='brief'");act(p,'table')
    p.wait_for_function("document.body.dataset.phase==='work'&&!studio.moving")
    rows=[]
    for width,height in [(1280,720),(960,720),(1440,900)]:
        p.set_viewport_size(dict(width=width,height=height));p.wait_for_timeout(180)
        for name in ['chat','contract','bank','report','client']:
            p.mouse.move(width*.18,height*.13)
            p.wait_for_timeout(150)
            state=p.evaluate("""k=>{
               const a=studio.targets[k];
               const spot=(a.localAnchor?a.g.localToWorld(a.localAnchor.clone()):a.anchor.clone().add(studio.room.position)).project(studio.camera);
               const x=(1+spot.x)*innerWidth/2,y=(1-spot.y)*innerHeight/2;
               const button=document.getElementById('pin-'+k),r=button.getBoundingClientRect();
               return {x,y,hit:studio.hit(x,y),surface:document.elementFromPoint(x,y)?.tagName,
               tx:r.x+r.width/2,ty:r.y+r.height/2,visible:button.style.visibility==='visible'};
            }""",name)
            state.update(name=name,width=width)
            p.mouse.move(state['x'],state['y']);p.wait_for_timeout(215)
            state['shown']=p.eval_on_selector('#pin-'+name,'b=>b.classList.contains("touch")&&getComputedStyle(b).visibility!=="hidden"')
            if width==1280 and name=='contract':snap(p,dest,'hover',10)
            if state['shown']:
                p.mouse.move(state['tx'],state['ty'],steps=10);p.wait_for_timeout(210)
                state['pointer']=p.evaluate("""([x,y])=>{const el=document.elementFromPoint(x,y);return el?.id||el?.tagName}""",[state['tx'],state['ty']])
                if width==1280 and name=='contract':snap(p,dest,'on-label',10)
                p.mouse.click(state['tx'],state['ty'])
            else:p.mouse.click(state['x'],state['y'])
            p.wait_for_timeout(90)
            state['clicked']=p.evaluate('studio.mode')
            rows.append(state)
            print(width,name,state['hit'],state['shown'],state.get('pointer'),state['clicked'],flush=True)
            if p.evaluate("document.body.dataset.phase!=='work'"):p.keyboard.press('Escape')
            p.wait_for_function("document.body.dataset.phase==='work'&&!studio.moving")
    save(ROOT/'qa/metrics'/('targets-'+args.name+'.json'),rows)
    fails=[(r['name'],r['width']) for r in rows if r['clicked']!=r['name'] or r['hit']!=r['name'] or
           r['visible'] and (not r['shown'] or r.get('pointer')!='pin-'+r['name'])]
    print('Inaccessible',fails,flush=True)
    if not args.probe:assert not fails
with desktop(size=(1280,720)) as (p,base):run(p,base)
