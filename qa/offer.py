"""Real desktop path: land, go home, inspect the actual handset, reply, walk and interview."""
import argparse
from desktop import desktop, Path, act, snap, stats, save, device

def go(p,base,out,start,what):
    def phase(k):
        p.wait_for_function('k=>document.body.dataset.phase===k',arg=k,timeout=40000)
    def photo(k,delay=130):
        p.wait_for_function("!studio.moving",timeout=30000)
        snap(p,out,k,delay)
        statsLog[k]=stats(p)
    def button(k):act(p,k)
    def handset(action):
        a=p.evaluate("""()=>{
         const o=studio.futurePhone,v=o.localToWorld(new THREE.Vector3(0,.022,0)).project(studio.camera);
         const x=(1+v.x)*innerWidth*.5,y=(1-v.y)*innerHeight*.5;
         return [x,y,studio.hit(x,y),document.elementFromPoint(x,y)?.tagName]
        }""")
        assert a[2:]==[action,'CANVAS'],a
        p.mouse.click(a[0],a[1])
        print('handset',a,flush=True)
    def check_events(n):
        events=p.evaluate("eventsHere")
        assert not [e for e in events if e['type']=='call.request']
        assert len([e for e in events if e['type']=='scene.enter'])==n,events
    statsLog={}
    p.add_init_script("""window.eventsHere=[];window.addEventListener('trial:game',e=>eventsHere.push(e.detail))""")
    p.goto(base+start)
    p.wait_for_function('window.cinema && window.walker',timeout=90000)
    print(device(p),flush=True)
    photo('01-entry',850)
    p.click('#playNow')
    p.wait_for_selector('#skipFilm');p.click('#skipFilm')
    phase('roam')
    assert p.is_visible('#welcome')
    snap(p,out,'02-welcome',310);p.click('#welcome')
    p.wait_for_function('walker.guiding')
    p.wait_for_function("walker.area==='study'",timeout=40000)
    snap(p,out,'03-entering',10)
    phase('cover')
    photo('04-mailbox',640)
    check_events(0)
    assert not p.evaluate('studio.offer.accepted || studio.offer.read')
    assert p.evaluate("studio.futurePhone.getObjectByName('New_mail').visible")
    assert p.evaluate("studio.scene.getObjectByName('Career_pass').children.every(c=>!c.isMesh)")
    handset('offer');phase('jobs')
    photo('05-offer',510)
    assert p.evaluate('studio.offer.read && !studio.offer.accepted')
    assert p.evaluate("!studio.futurePhone.getObjectByName('New_mail').visible")
    handset('offer:details')
    assert p.evaluate('studio.offer.expanded')
    photo('06-schedule')
    button('job-1')
    assert '方向预览' in p.inner_text('#drawer') and not p.is_visible('[data-a=accept]')
    photo('07-preview')
    button('job-0')
    p.keyboard.press('Escape');phase('cover')
    p.wait_for_function('!studio.moving')
    assert p.evaluate("studio.futurePhone.position.distanceTo(new THREE.Vector3(-.445,.737,.159))<1e-4")
    p.keyboard.press('e');phase('jobs')
    p.wait_for_function('!studio.moving')
    button('priority-'+what)
    assert p.get_attribute('[data-a=priority-'+what+']','aria-pressed')=='true'
    check_events(0)
    button('accept')
    assert p.evaluate("studio.offer.accepted")
    p.wait_for_function("walker.guiding",timeout=18000)
    check_events(0)
    p.wait_for_function("walker.area==='harbor'",timeout=30000)
    snap(p,out,'08-neighbours',360)
    p.wait_for_function('walker.pose.x>1.65',timeout=20000)
    assert p.evaluate("walker.guiding && walker.area==='harbor'")
    snap(p,out,'08-firm',110)
    phase('brief')
    photo('09-mentor',690)
    check_events(1)
    assert p.evaluate("eventsHere.find(e=>e.type==='scene.enter').payload.startAt") == what
    assert p.evaluate("studio.offer.accepted && walker.nearby==='sit' && !walker.guiding")
    button('begin');phase('read')
    photo('10-first-task')
    assert p.evaluate('studio.mode')==('client' if what=='person' else 'contract')
    assert '工牌' not in p.inner_text('body') and '书屋' not in p.inner_text('body')
    save(out/'checks.json',dict(device=device(p),shots=statsLog,events=p.evaluate('eventsHere')))
    print('PASS physical phone > reply > neighbouring firm >',what,flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('label')
    ap.add_argument('--standalone',action='store_true')
    ap.add_argument('--width',type=int,default=1440)
    ap.add_argument('--height',type=int,default=900)
    ap.add_argument('--first',choices=('person','material'),default='person')
    a=ap.parse_args()
    out=Path('.qa-local/rounds' if a.label.startswith('try') else 'qa/shots/art')/a.label
    with desktop(size=(a.width,a.height)) as (p,base):
        try:go(p,base,out,'PLAY.html' if a.standalone else 'index.html',a.first)
        except Exception:
            snap(p,out,'failure')
            print(p.evaluate('({phase:document.body.dataset.phase,mode:window.studio?.mode,pose:window.walker?.pose,eventsHere})'))
            raise
