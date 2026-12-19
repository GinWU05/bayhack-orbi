"""Test the public controls, stock drill, camera and real doors. Never use a customer's save."""
from desktop import ROOT, Path, desktop, act, guide, accept_offer, device, snap, save
from route import selection
import sys, json
KEY='orbit.journey.v1'
D=ROOT/'qa/shots/art/journey'
MET=ROOT/'qa/metrics'
def boot(p,base):
    p.on('dialog',lambda d:d.accept() if d.type=='beforeunload' else d.dismiss())
    p.add_init_script("""(()=>{
      window.auditEvents=[];addEventListener('trial:game',e=>auditEvents.push(e.detail.type))
    })()""")
    p.goto(base+'index.html')
    p.wait_for_function('!!window.cinema')
    assert not p.is_visible('#continueStart')
    return device(p)
def phase(p,name):
    p.wait_for_function('name=>document.body.dataset.phase===name',arg=name,timeout=30000)
def stable(p):
    p.wait_for_function('!studio.moving && !walker.guiding')
    p.wait_for_timeout(150)
def frame(p):
    return p.evaluate("""()=>[...studio.camera.position.toArray(),...studio.camera.quaternion.toArray(),
        studio.camera.fov,...studio.camera.projectionMatrix.toArray()]""")
def checkpoint(p,scene):
    p.wait_for_function("""([key,scene])=>{
       const s=JSON.parse(localStorage.getItem(key)||'null');
       return s?.phase===scene&&s.stamp>0&&s.stamp===JSON.parse(sessionStorage.getItem(key+'.notes')||'{}')?.stamp
    }""",arg=[KEY,scene])
    return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
def resume(p,scene):
    p.reload()
    p.wait_for_function("!!window.cinema")
    assert p.is_visible('#continueStart')
    p.click('#continueStart');phase(p,scene);stable(p)
    assert p.evaluate("!auditEvents.includes('scene.enter') && !auditEvents.includes('call.request') && cinema.status.transfers===1")
def session(p,base):
    hardware=boot(p,base)
    key=p.keyboard.press
    p.click('#jobsStart')
    phase(p,'jobs');stable(p)
    assert p.evaluate("walker.nearby==='home' && !walker.guiding && !auditEvents.length")
    act(p,'job-2')
    assert not p.is_visible('[data-a=accept]') and '方向预览' in p.inner_text('#drawer')
    act(p,'job-0');accept_offer(p,'material');phase(p,'brief')
    assert p.evaluate("walker.nearby==='sit' && auditEvents.filter(x=>x==='scene.enter').length===1 && !auditEvents.includes('call.request')")
    act(p,'begin');phase(p,'read')
    assert '劳动合同' in p.inner_text('#drawer')
    key('Escape');phase(p,'work');stable(p)
    p.mouse.move(669,497);p.mouse.down();p.mouse.move(763,526,steps=6);p.mouse.up()
    p.mouse.wheel(0,-69);p.wait_for_timeout(250)
    f=frame(p)
    key('2');phase(p,'read');stable(p)
    selection(p,'chat',0,1);act(p,'take-chat')
    first=p.locator('mark').all_text_contents()
    assert len(first)==2
    key('Escape');phase(p,'work');stable(p)
    err=max(abs(a-b) for a,b in zip(f,frame(p)))
    assert err<.00001,err
    print('PASS camera return to user yaw, pitch and wheel focal distance',err,flush=True)
    key('2');act(p,'compare');act(p,'pair-contract');phase(p,'compare')
    q=checkpoint(p,'compare')
    assert q['accepted'] and q['mailRead'] and q['checkedIn']
    assert q['partners']==['chat','contract'] and first[0] not in json.dumps(q,ensure_ascii=False)
    resume(p,'compare')
    assert p.locator('mark').all_text_contents()==first
    assert p.locator('.original').count()==2
    snap(p,D,'resume-compare')
    key('Escape');key('Escape');key('5');phase(p,'report')
    p.check('[data-r="1"]')
    note='本地手记 · 不联网 <img src=x> '
    p.fill('#memo',note)
    p.locator('#memo').press('End');p.keyboard.type('wasd2345c')
    note+='wasd2345c'
    assert p.input_value('#memo')==note and not p.is_visible('#conversation')
    q=checkpoint(p,'report')
    assert p.evaluate('k=>!localStorage.getItem(k+".notes")',KEY)
    assert p.evaluate('k=>JSON.parse(sessionStorage.getItem(k+".notes")).text',KEY)==note
    resume(p,'report')
    assert p.input_value('#memo')==note and p.is_checked('[data-r="1"]')
    assert not p.locator('#drawer img').count() and not p.is_checked('#keepMemo')
    act(p,'deliver');phase(p,'review')
    assert '第 1 稿' in p.inner_text('#drawer')
    act(p,'revise');p.fill('#memo',note+' · 修订')
    p.check('#keepMemo')
    act(p,'deliver');phase(p,'review')
    assert '两稿对照' in p.inner_text('#drawer')
    q=checkpoint(p,'review')
    assert p.evaluate('k=>JSON.parse(localStorage.getItem(k+".notes")).drafts.length',KEY)==2
    p.evaluate('sessionStorage.clear()')
    resume(p,'review')
    assert '第 2 稿' in p.inner_text('#drawer') and '两稿对照' in p.inner_text('#drawer')
    assert '· 修订' in p.inner_text('#drawer') and not p.locator('#drawer img').count()
    snap(p,D,'resume-revision')
    act(p,'revise')
    p.uncheck('#keepMemo')
    assert p.evaluate('k=>localStorage.getItem(k+".notes")===null',KEY)
    p.click('#leave');phase(p,'roam');stable(p)
    p.keyboard.down('s');p.wait_for_timeout(430);p.keyboard.up('s')
    p.wait_for_timeout(485)
    pose=p.evaluate('walker.pose')
    p.click('#returnBay')
    assert p.is_visible('#continueStart')
    snap(p,D,'continue')
    p.click('#continueStart');phase(p,'roam');stable(p)
    restored=p.evaluate('walker.pose')
    assert max(abs(pose[k]-restored[k]) for k in ('x','z','yaw','pitch'))<1e-6,(pose,restored)
    print('PASS dual source, tab notes, retained revisions, opt-out deletion and walk pose',restored,flush=True)
    # This browser context is disposable. Invalid/untrusted offsets are never treated as evidence.
    p.click('#returnBay')
    p.evaluate("""k=>{
        let q=JSON.parse(localStorage.getItem(k));
        q.refs=[[0,0,99,999],null,'<img src=x>'];q.phase='report';q.which='report';
        localStorage.setItem(k,JSON.stringify(q));
        sessionStorage.clear()
    }""",KEY)
    resume(p,'report')
    assert not p.input_value('#memo') and not p.locator('#refs img').count()
    assert '0 / 3' in p.inner_text('#refs')
    p.click('#leave');p.click('#returnBay')
    p.evaluate("""k=>{
      let a=JSON.parse(localStorage.getItem(k));a.pose.x=500000;
      localStorage.setItem(k,JSON.stringify(a))
    }""",KEY)
    p.reload();p.wait_for_function('!!window.cinema')
    assert not p.is_visible('#continueStart')
    p.click('#freeStart')
    assert p.evaluate('walker.pose.x===0 && walker.pose.z===10.35')
    print('PASS invalid position and out-of-range quote rejected, no HTML injection',flush=True)
    save(MET/'journey.json',dict(device=hardware,cameraReturnError=err,pose=pose,restored=restored,restoredDrafts=2,
     compare=True,defaultTabOnly=True,deletedOptOut=True,rejectedMalformed=True))

def doors(p,base):
    hardware=boot(p,base)
    p.click('#freeStart')
    phase(p,'roam')
    p.evaluate("""()=>{
        const audit=window.doorAudit={bad:[],edges:[],minWidth:1,frames:0};
        let prev=walker.area,oldZ=walker.pose.z;
        const field=makeFootpaths(studio.barriers,studio.doors);
        function step(){
            if(!window.keepSampling)return;
            const q=walker.pose,zone=walker.area;
            if(walker.active){
                audit.frames++;
                const el=document.querySelector('#gesture');
                if(zone!=='harbor'&&!el.hidden&&el.textContent.includes('招呼海鸥'))audit.bad.push('indoor seagull');
                if(!field.can(q.x,q.z))audit.bad.push('wall');
                if(Math.abs(q.x-6.84)<1.08&&(oldZ-.235)*(q.z-.235)<=0&&oldZ!==q.z){
                    const d=studio.doors[1];
                    audit.minWidth=Math.min(audit.minWidth,d.offset*1.061-Math.abs(q.x-d.x))
                }
                if(prev!==zone)audit.edges.push([prev,zone,+q.x.toFixed(3),+q.z.toFixed(3)]);
                oldZ=q.z;prev=zone
            }
            requestAnimationFrame(step)
        }
        window.keepSampling=true;step()
    }""")
    counts=[]
    for i in range(5):
        guide(p,3,timeout=32000)
        assert '台灯' in p.inner_text('#gesture')
        if i in (0,4):snap(p,D,'inside-'+str(i+1))
        p.keyboard.press('e')
        if not i:
            phase(p,'brief');act(p,'table')
        phase(p,'work');stable(p)
        if i==0:
            p.keyboard.press('5');p.fill('#memo','五次都在')
        else:
            p.keyboard.press('5')
            assert p.input_value('#memo')=='五次都在'
        p.keyboard.press('Escape');stable(p)
        p.click('#leave')
        guide(p,2,timeout=32000)
        assert p.evaluate("walker.area==='harbor' && !walker.guiding")
        p.wait_for_timeout(260)
        metrics=p.evaluate("""()=>{
          let n=0;studio.scene.traverse(o=>n++);
          const {geometries,textures}=studio.renderer.info.memory;
          return {n,geometries,textures,programs:studio.renderer.info.programs.length,
                  pets:document.querySelectorAll('#pet').length,media:document.querySelectorAll('video').length}
        }""")
        assert metrics['pets']==1 and metrics['media']==0
        counts.append(metrics)
        print('door',i+1,metrics,flush=True)
    p.evaluate('keepSampling=false')
    audit=p.evaluate('doorAudit')
    assert len(audit['edges'])==10 and not audit['bad'] and audit['minWidth']>.229,audit
    assert counts[-1]==counts[-2]==counts[1],counts
    assert p.evaluate("auditEvents.filter(t=>t==='scene.enter').length===1 && !auditEvents.includes('call.request')")
    save(MET/'five-doors.json',dict(device=hardware,measures=counts,**audit))
    print('PASS five complete entrances, turns, seats and exits, one scene.enter, stable scene resources',flush=True)

if __name__=='__main__':
    for part in sys.argv[1:] or ['session','doors']:
        with desktop(size=(1440,900)) as (p,base):
            errors=[]
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            try:
                {'session':session,'doors':doors}[part](p,base)
                assert not errors,errors
            except Exception:
                snap(p,'.qa-local','fault-'+part)
                print('failure',p.evaluate('({pose:walker.pose,phase:document.body.dataset.phase,audit:window.auditEvents})'))
                raise
