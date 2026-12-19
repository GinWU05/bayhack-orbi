"""Desktop CSS-pixel picking at non-unit Windows scaling and wide displays. Not an FPS test."""
import argparse
from desktop import ROOT, desktop, device, save, snap, act
args=argparse.ArgumentParser()
args.add_argument('label')
args.add_argument('--entry',choices=('PLAY.html','index.html'),default='PLAY.html')
args.add_argument('--probe',action='store_true')
opt=args.parse_args()
out=ROOT/'.qa-local/rounds'/opt.label
states=[]
fail=[]
def inspect(p,base,w,h,ratio):
    p.goto(base+opt.entry,wait_until='domcontentloaded')
    p.click('#jobsStart') # may precede the first 3D frame
    def stable(name):
        p.wait_for_function("s=>window.cinema && document.body.dataset.phase===s && !studio.moving",arg=name,timeout=52000)
    stable('jobs')
    meta=device(p)
    assert meta['dpr']==ratio and meta['screen']==[w,h],meta
    def click_object(view,obj,expected,delay=230):
        p.wait_for_timeout(delay)
        info=p.evaluate("""([view,obj])=>{
            const c=studio.renderer.domElement,gl=studio.renderer.getContext();
            const prop=studio.targets[obj];
            const anchor=prop?(prop.localAnchor?prop.g.localToWorld(prop.localAnchor.clone()):prop.anchor.clone().add(studio.room.position)):
              studio.futurePhone.localToWorld(new THREE.Vector3(0,.022,0));
            const a=anchor.project(studio.camera);
            const x=(1+a.x)*innerWidth/2,y=(1-a.y)*innerHeight/2;
            const hit=studio.hit(x,y),top=document.elementFromPoint(x,y);
            const origin=c.getBoundingClientRect(),occluded=[];
            if(view==='mail'){
              const pts=[-1,1].flatMap(s=>[-1,1].map(z=>
               studio.futurePhone.localToWorld(new THREE.Vector3(s*.081,.022,z*.155)).project(studio.camera)));
              const xs=pts.map(a=>(1+a.x)*innerWidth/2),ys=pts.map(a=>(1-a.y)*innerHeight/2);
              for(const sel of ['#leave','#companion','#drawer','header>span:first-child']){
                const r=document.querySelector(sel).getBoundingClientRect();
                if(r.left<Math.max(...xs)+3&&r.right>Math.min(...xs)-3&&r.top<Math.max(...ys)+3&&r.bottom>Math.min(...ys)-3)
                  occluded.push(sel)
              }
            }
            return {view,width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
              drawn:[gl.drawingBufferWidth,gl.drawingBufferHeight],
              css:[origin.width,origin.height],x,y,hit,occluded,top:top?.id||top?.tagName,
              surface:top===c,transfers:cinema.status.transfers,
              constrained:gl.drawingBufferWidth*gl.drawingBufferHeight<=2138400};
        }""",[view,obj])
        states.append(info)
        print(info,flush=True)
        snap(p,out,str(w)+'-'+view,35)
        if not (info['css']==[w,h] and info['constrained'] and info['surface'] and
                info['hit']==expected and info['transfers']==1 and not info['occluded']):
            fail.append(info)
            return False
        p.mouse.click(info['x'],info['y'])
        return True
    if not click_object('mail',None,'offer:details'):return
    assert p.evaluate('studio.offer.expanded')
    p.keyboard.press('Escape');stable('cover')
    if not click_object('home',None,'offer'):return
    stable('jobs')
    act(p,'accept');stable('brief')
    act(p,'table');stable('work')
    if not click_object('desk','contract','contract'):return
    stable('read')
    assert p.evaluate("studio.mode==='contract'")
    p.keyboard.press('Escape');stable('work')
    p.mouse.move(w*.5,h*.5);p.mouse.wheel(0,-130);p.wait_for_timeout(320)
    if not click_object('zoom','bank','bank'):return
    stable('read')
    assert p.evaluate("studio.mode==='bank'")
    p.keyboard.press('Escape');stable('work')
    assert not p.locator('#loading,.cookieRoll,#loadNote').count()
for w,h,r in [(1536,864,1.25),(1280,720,1.5),(976,610,2),(2560,1080,1)]:
    with desktop(size=(w,h),scale=r) as (p,base):
        inspect(p,base,w,h,r)
save(ROOT/'qa/metrics'/('scale-'+opt.label+'.json'),dict(entry=opt.entry,states=states,failed=fail))
if not opt.probe:assert not fail and len(states)==16,fail
print('Found',len(fail),'misses in',len(states),'desktop targets')
