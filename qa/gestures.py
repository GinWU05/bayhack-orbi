"""Check responsive scene actions, including reversal in the middle of the prop animation."""
from desktop import *

def test(p,base,width,src=False):
    d=Path('.qa-local/actions' if src else 'qa/shots/actions-'+str(width))
    def shot(n,t=100):snap(p,d,n,t)
    key=p.keyboard.press
    def check(test):assert p.evaluate(test),test
    def f():key('f')
    def clickmesh(name,x,y,z):
        result=p.evaluate("""([n,x,y,z])=>{
          const o=studio.scene.getObjectByName(n),a=o.localToWorld(new THREE.Vector3(x,y,z)).project(studio.camera);
          const px=(a.x+1)*innerWidth*.5,py=(1-a.y)*innerHeight*.5;
          return [px,py,studio.hit(px,py)]
        }""",[name,x,y,z])
        p.mouse.click(*result[:2])
        return result[2]
    p.goto(base+('index.html' if src else 'PLAY.html'))
    p.wait_for_function('window.studio && studio.gestures')
    shot('00-start',355)
    start(p,False);p.wait_for_timeout(875)
    p.keyboard.down('ArrowDown');p.wait_for_function('walker.pose.pitch<-.157');p.keyboard.up('ArrowDown')
    shot('01-shorebirds')
    p.click('#gesture')
    # Check the actual airborne pose before blocking on PNG capture. Encoding
    # on a busy machine can outlast the entire flight.
    p.wait_for_function('studio.gestures.birds.every(b=>b.body.position.y>.4)',timeout=3800)
    check('studio.gestures.birds.every(b=>b.body.position.y>.4)')
    shot('02-takeoff',120)
    guide(p,4);shot('03-bell',394);f()
    p.wait_for_timeout(140)
    check('Math.abs(studio.gestures.bowl.rotation.z)>.1')
    f();shot('04-ring',147)
    guide(p,1)
    shot('05-shaded',516);f();shot('06-light',820)
    check('studio.gestures.open&&studio.gestures.curtains[1].position.x>.3')
    key('e');p.wait_for_timeout(870);f();p.wait_for_timeout(150);f();p.wait_for_timeout(672)
    shot('07-dawn')
    assert clickmesh('FuturePhone',0,.022,0)=='offer'
    p.wait_for_function("studio.offer.read && !studio.moving")
    shot('08-mail')
    assert clickmesh('FuturePhone',0,.022,0)=='offer:details'
    check("studio.offer.expanded && !studio.offer.accepted")
    shot('09-agenda')
    act(p,'agenda')
    check("!studio.offer.expanded && Math.abs(studio.futurePhone.rotation.x-1)<.001")
    # Interrupt the lowering gesture inside a browser frame (no cross-process click delay).
    a,b,c=p.evaluate("""async ()=>{
      const f=studio.futurePhone, original=f.position.y;
      document.querySelector('[data-a=home]').click();
      await new Promise(resolve=>{
        function step(){if(f.position.y<original-.002||!studio.moving)resolve();else requestAnimationFrame(step)}
        requestAnimationFrame(step)
      });
      const pose=f.position.clone(),q=f.quaternion.clone();
      document.querySelector('#skip').click();
      return [pose.y,f.position.distanceTo(pose),q.angleTo(f.quaternion)]
    }""")
    assert .737<a<.991 and b<1e-6 and c<1e-5,(a,b,c)
    p.wait_for_function("!studio.moving")
    for i in (1,2,3,4,0):
        act(p,'job-'+str(i))
        check("studio.offer.index==="+str(i))
    check("Math.abs(studio.futurePhone.position.y-.991)<1e-5 && !studio.offer.accepted")
    act(p,'home');p.wait_for_function('!studio.moving')
    check("Math.abs(studio.futurePhone.position.y-.737)<1e-5 && studio.futurePhone.getObjectByName('Contact').visible")
    p.click('#leave');guide(p,3);shot('10-lit',507);p.click('#gesture')
    p.wait_for_timeout(86);check('!studio.gestures.lit&&studio.gestures.pull.scale.y>1')
    shot('11-off',384)
    key('e');act(p,'table');p.wait_for_timeout(776)
    assert clickmesh('Bankers_lamp',0,.49,.094)=='lamp'
    check('studio.gestures.lit')
    shot('12-table')
    for _ in range(6):f();p.wait_for_timeout(40)
    p.wait_for_timeout(924)
    check('studio.gestures.lit && Math.abs(studio.gestures.pull.scale.y-1)<.015')
    key('c');p.wait_for_selector('#conversation')
    p.fill('#sayText','fffw');key('f');check('studio.gestures.lit')
    key('Escape')
    print('PASS street, bell, curtain, physical handset, mail, schedule and interrupted pickup, lamp, editor capture',width,flush=True)
if __name__=='__main__':
    w=int(sys.argv[1]) if len(sys.argv)>1 else 1440
    with desktop(size=(w,{1280:720,1440:900,1920:1080}[w])) as (p,base):
        try:test(p,base,w,'src' in sys.argv)
        except Exception:
            snap(p,'.qa-local','failure-actions')
            raise
