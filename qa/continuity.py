"""Auto-arrival and read-only mail switches don't necessarily emit a normal button click."""
from desktop import desktop,save,act,ROOT,snap
import argparse
ap=argparse.ArgumentParser()
ap.add_argument('name')
ap.add_argument('--entry',default='PLAY.html',choices=('index.html','PLAY.html'))
ap.add_argument('--probe',action='store_true')
opts=ap.parse_args()
result={'entry':opts.entry,'cases':[],'issues':[]}
def check(ok,label):
    if not ok:result['issues'].append(label)
    print('OK' if ok else 'ISSUE',label,flush=True)
def audit(p,base):
    p.add_init_script("window.events=[];addEventListener('trial:game',e=>events.push(e.detail.type))")
    p.goto(base+opts.entry)
    def wait(name):
        p.wait_for_function("n=>window.cinema && document.body.dataset.phase===n && !studio.moving && !walker.guiding",arg=name,timeout=36000)
    def log(name):
        p.wait_for_timeout(885)
        state=p.evaluate("""()=>{const q=JSON.parse(localStorage.getItem('orbit.journey.v1'));
          return {actual:document.body.dataset.phase,stored:q?.phase??null,mailRead:q?.mailRead??null,accepted:q?.accepted??null,
           current:studio.offer.expanded,saved:q?.mailExpanded??false,phaseEvents:events,pose:{...walker.pose},savedPose:q?.pose,
           gap:q?.pose?Math.hypot(q.pose.x-walker.pose.x,q.pose.z-walker.pose.z,q.pose.pitch-walker.pose.pitch,q.pose.yaw-walker.pose.yaw):null}
        }""")
        result['cases'].append(dict(label=name,**state))
        return state
    def resume():
        p.reload();wait('launch')
        p.wait_for_selector('#continueStart:visible');p.click('#continueStart')
        p.wait_for_function("document.body.dataset.phase!=='launch' && !walker.guiding && !studio.moving")
    key=p.keyboard.press
    wait('launch');p.click('#jobsStart')
    wait('jobs');a=log('shortcut')
    check(a['stored']=='jobs' and a['mailRead'] and a['gap']<1e-5,'direct arrival checkpoints an open letter at the desk')
    act(p,'agenda');a=log('agenda')
    check(a['saved'] and a['current'],'schedule page survives a checkpoint')
    resume();a=log('read back')
    check(a['actual']=='jobs' and a['current'] and not a['phaseEvents'],'continue restores the actual schedule without starting a shift')
    if a['actual']=='roam':key('e');wait('cover');key('e')
    wait('jobs')
    act(p,'accept');key('Escape');wait('cover')
    a=log('interrupted confirmation')
    check(a['stored']=='cover' and a['accepted'] and not a['phaseEvents'],'closing the reply keeps acceptance, never fabricates attendance')
    key('e');wait('jobs');act(p,'accept')
    p.wait_for_function("walker.guiding && walker.area==='harbor'")
    key('Escape');wait('roam')
    a=log('cancelled walk')
    check(a['stored']=='roam' and a['gap']<1e-5 and not a['phaseEvents'],'manual takeover retains the exact location and no attendance')
    resume();a=log('resumed walk')
    check(a['actual']=='roam' and a['accepted'] and p.is_visible('#welcome'),'continue offers to take the remaining walk')
    if p.is_visible('#welcome'):p.click('#welcome')
    else:
        key('3');p.wait_for_function("!walker.guiding && walker.nearby==='sit'");key('e')
    wait('brief');a=log('attendance')
    check(a['stored']=='brief' and a['phaseEvents']==['scene.enter'],'one real arrival after interruption')
    key('Escape');wait('work');p.click('#leave');wait('roam')
    key('4');p.wait_for_function("!walker.guiding && walker.nearby==='pier'",timeout=36000)
    a=log('pier')
    check(a['gap']<1e-5,'a completed walk saves final orientation, not last intermediate stride')
    original_events=p.evaluate('events.slice()')
    def same_pose(a,b):
        return max(abs(a['pose'][i]-b['pose'][i]) for i in ('x','z','yaw','pitch'))<1e-5
    resume();b=log('pier resumed')
    check(not b['phaseEvents'],'reloading at the pier produces no attendance or call')
    check(b['actual']=='roam' and same_pose(a,b) and b['gap']<1e-5,'pier position and final turn survive a real reload')
    # Hold the mouse through the autosave window. A mouseup or click at
    # this point could hide a missing camera-only checkpoint.
    p.mouse.move(565,311);p.mouse.down()
    try:
        p.mouse.move(726,371,steps=5)
        a=log('held drag')
        check(abs(a['pose']['yaw']-b['pose']['yaw'])>.4 and a['gap']<1e-5,'pan is checkpointed before releasing the mouse')
    finally:p.mouse.up()
    keydown=p.keyboard.down;keyup=p.keyboard.up
    keydown('s')
    try:p.wait_for_function("z=>walker.pose.z>z+.32",arg=a['pose']['z'],timeout=5000)
    finally:keyup('s')
    p.wait_for_timeout(500)
    b=log('coast')
    check(b['pose']['z']>a['pose']['z']+.3 and b['gap']<1e-5,'manual motion settles at the saved position')
    keydown('ArrowRight')
    try:p.wait_for_function("y=>walker.pose.yaw>y+.16",arg=b['pose']['yaw'],timeout=5000)
    finally:keyup('ArrowRight')
    # No sleep: pagehide has to persist the current view, not just the
    # last delayed write to localStorage.
    last=p.evaluate("()=>({...walker.pose})")
    resume();a=log('manual resumed')
    check(same_pose({'pose':last},a) and a['gap']<1e-5,'reload right after turning keeps the settled pose')
    p.click('#returnBay');wait('launch');p.click('#playNow');p.click('#skipFilm');wait('roam')
    callbacks=original_events+p.evaluate('events.slice()')
    check(callbacks.count('scene.enter')==1 and 'call.request' not in callbacks,'return and skip retain one shift')
    snap(p,ROOT/'.qa-local/rounds'/opts.name,'revisit')
with desktop(size=(1152,700)) as (p,base):
    try:audit(p,base)
    finally:save(ROOT/'qa/metrics'/('continuity-'+opts.name+'.json'),result)
if not opts.probe:assert not result['issues'],result['issues']
print('Probe finished' if opts.probe else 'PASS automatic location, schedule and interruption checkpoints')
