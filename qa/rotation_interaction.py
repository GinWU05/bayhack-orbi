"""Desktop input, model hit testing, document provenance, recovery and frame times.
Runs on a fresh, offline Playwright profile. No user settings or save data are used.
"""
import argparse
import math
from statistics import median
from desktop import desktop, device, stats, snap, save, Path


def measure(p, count=90):
    p.wait_for_timeout(630)
    # Count actual WebGL renders, not only animation callbacks or a nominal refresh rate.
    frames = p.evaluate("""count=>new Promise(resolve=>{
      let n=studio.renderer.info.render.frame,last=0,dt=[];
      function sample(t){
        const current=studio.renderer.info.render.frame;
        if(current!==n){
          if(last)dt.push(t-last);
          n=current;last=t;
        }
        if(dt.length>=count)resolve(dt);
        else requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample);setTimeout(()=>resolve(dt),15500)
    })""", count)
    assert len(frames)==count, ('No continuous WebGL animation',len(frames))
    return dict(**stats(p), samples=len(frames), fps=round(len(frames)*1000/sum(frames),2),
                medianMs=round(median(frames),2),
                p95Ms=round(sorted(frames)[math.ceil(len(frames)*.95)-1],2),
                maxMs=round(max(frames),2), intervals=[round(f,2) for f in frames])


def exercise(p, url, dest):
    issues=[]
    p.on('pageerror',lambda e:issues.append(str(e)))
    p.on('console',lambda m:issues.append(m.text[:500]) if m.type=='error' else None)
    p.add_init_script("""window.eventsSeen=[];
      addEventListener('trial:game',e=>eventsSeen.push(e.detail));
      document.addEventListener('DOMContentLoaded',()=>{
        if(window.name!=='started'&&document.getElementById('quickStart')){
          window.name='started';
          window.early=!window.walker;
          document.getElementById('quickStart').click()
        }
      },{once:true})""")
    p.goto(url)
    p.set_default_timeout(10000)
    p.wait_for_function('window.walker&&document.body.dataset.stage==="morning"',timeout=80000)
    result={'engine':device(p),'earlyStart':p.evaluate('!!window.early'),'checks':[],'layout':{},'timing':{}}
    def ok(label):
        assert not issues,issues
        result['checks'].append(label)
        print('OK',label,flush=True)
    def tick():
        p.wait_for_function('!studio.moving')
        p.wait_for_timeout(100)
    def action(name):
        return p.locator(name if name[0] in '#.[' else '[data-action="'+name+'"]').filter(visible=True).first
    def click(name):
        action(name).click()
    def frame(name):
        tick()
        snap(p,dest,name,110)
    def stage(name):
        p.wait_for_function('(n)=>document.body.dataset.stage===n',arg=name)
    def state():
        return p.evaluate('JSON.parse(sessionStorage.getItem(RotationSave.key)).s')
    def match(sel):
        return p.evaluate('s=>document.body.matches(s)',sel)
    def pick(k):
        tick()
        # Project a world-space point inside the model in the current camera.
        a=p.evaluate("""k=>{
          const v=studio.targets[k].g.localToWorld(new THREE.Vector3()).project(studio.camera);
          const x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2;
          return [x,y,studio.hit(x,y),document.elementFromPoint(x,y)?.tagName]
        }""",k)
        assert a[2:]==[k,'CANVAS'],(k,a)
        p.mouse.click(a[0],a[1])
    def layout(tag):
        p.wait_for_timeout(140)
        boxes=p.evaluate("""()=>{
          const all=['clockBand','utilities','nextAction','drawer','subtitle','deskHint','showMore','map','route','near','zones','gesture'];
          const rects={};
          for(const k of all){
            const e=document.getElementById(k);
            if(!e?.offsetHeight)continue;
            const r=e.getBoundingClientRect();
            rects[k]=[r.left,r.top,r.right,r.bottom].map(Math.round)
          }
          return rects
        }""")
        width,height=p.viewport_size.values()
        result['layout'][tag]=boxes
        for i,(name,(l,t,r,b)) in enumerate(boxes.items()):
            assert l>=0 and t>=0 and r<=width and b<=height,(tag,name,boxes)
            for other,(x,y,s,q) in list(boxes.items())[i+1:]:
                if {name,other}=={'drawer','showMore'}:continue
                assert min(r,s)-max(l,x)<4 or min(b,q)-max(t,y)<4,(tag,name,other,boxes)
        assert not issues,issues
    def sample(label):
        tick()
        result['timing'][label]=timing=measure(p)
        print(label,{k:v for k,v in timing.items() if k!='intervals'},flush=True)
    def resize(w,h):
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(210)
    assert result['earlyStart'] and not p.evaluate('studio.reduced()')
    sample('home')
    layout('home')
    click('#mute')
    assert action('#mute').get_attribute('aria-pressed')=='true'
    click('#mute')
    p.keyboard.press('F1')
    assert action('#logbook').is_visible() and '手机' in action('#logbook .operation').inner_text()
    p.keyboard.press('Escape')
    click('#deskHint')
    stage('mail')
    p.keyboard.press('Escape')
    stage('morning')
    p.keyboard.press('e')
    stage('mail')
    ok('cold start before scene ready, mute, contextual F1, Escape and E')
    click('depart')
    stage('outbound')
    p.wait_for_function('walker.guiding && walker.pose.z > 0',timeout=16500)
    click('#route')
    assert p.evaluate('!walker.guiding&&walker.active')
    layout('street-stop')
    start=p.evaluate('({...walker.pose})')
    p.keyboard.down('ArrowRight')
    p.wait_for_timeout(333)
    p.keyboard.up('ArrowRight')
    p.wait_for_timeout(120)
    now=p.evaluate('({...walker.pose})')
    assert abs(start['yaw']-now['yaw'])>.04
    click('#returnBay')
    assert state()['stop'] and state()['walk'] and state()['pose']==now
    click('#quickStart')
    assert '重新开始' in action('#logbook').inner_text()
    click('close')
    click('#continueStart')
    assert p.evaluate('!walker.guiding&&walker.active')
    assert p.evaluate('({...walker.pose})')==now
    click('guide')
    p.wait_for_function('walker.guiding')
    click('#tips')
    pause=p.evaluate('({...walker.pose})')
    p.wait_for_timeout(280)
    assert pause==p.evaluate('({...walker.pose})')
    click('close')
    p.wait_for_function('q=>walker.pose.x!==q.x||walker.pose.z!==q.z',arg=pause)
    click('jump')
    stage('desk')
    tick()
    ok('cancel commute, turn, resume exact pose, guide, modal pause and skip')
    for w,h in [(1024,768),(1280,720),(1920,1080),(1440,900)]:
        resize(w,h)
        layout('reception-'+str(w))
    sample('reception')
    click('open:work')
    frame('twoFolders')
    pick('contract')
    stage('play')
    assert match('[data-node=L01][data-track=L]')
    click('brief')
    sample('meeting')
    assert p.evaluate('eventsSeen.filter(e=>e.type==="scene.enter").length')==1
    ok('two physical team folders and exactly one entry event')
    click('open:work')
    frame('desk')
    assert p.locator('#pins button:visible').count()==5
    home=p.evaluate('Object.fromEntries(Object.entries(studio.targets).map(([k,v])=>[k,v.g.position.toArray()]))')
    for k in ['client','chat','bank','report','contract']:
        pick(k)
        assert p.evaluate('k=>document.body.dataset.view===k',k)
        tick()
        if k=='contract':
            at=p.evaluate('studio.camera.fov')
            p.mouse.wheel(0,-230)
            p.wait_for_function('q=>studio.camera.fov<q',arg=at)
        click('open:work')
        tick()
    for key,pos in home.items():
        delta=p.evaluate('([k,v])=>studio.targets[k].g.position.distanceTo(new THREE.Vector3(...v))',[key,pos])
        assert delta<.0001,(key,delta)
    click('#pin-contract')
    tick()
    assert match('[data-view=contract]')
    p.keyboard.press('Escape')
    assert match('[data-view=""]')
    ok('raycast five real objects, wheel, restore transforms, pin and Escape')
    click('pick:A')
    click('next')
    assert match('[data-node=L02][data-mode=task]')
    click('open:report')
    action('[name=extra]').fill('WASD 原话 <span> & 试写。')
    p.keyboard.type(' wasd 123')
    assert match('[data-phase=shift]')
    click('open:compare')
    frame('contractPair')
    selected=p.evaluate("""()=>{
      const node=document.querySelector('[data-line="contract:0"]').firstChild;
      const start=Math.min(1,Math.max(0,node.length-6));
      const r=document.createRange();r.setStart(node,start);r.setEnd(node,Math.min(node.length,start+6));
      getSelection().removeAllRanges();getSelection().addRange(r);
      return getSelection().toString()
    }""")
    click('clip:contract:0')
    click('clip:bank:0')
    click('open:report')
    assert selected and state()['draft']['clips'][0].endswith('：'+selected),state()['draft']
    click('unclip:1')
    assert 'wasd 123' in action('[name=extra]').input_value()
    action('[name=extra]').fill('核对来源，<img src=x> 不执行')
    click('back')
    assert len(state()['draft']['clips'])==1
    p.keyboard.press('s')
    stage('play')
    assert p.evaluate('walker.active&& !walker.guiding')
    assert p.locator('#leave').inner_text()=='回到工作'
    click('#leave')
    assert not p.evaluate('walker.active')
    click('open:report')
    assert '核对来源' in action('[name=extra]').input_value()
    click('back')
    click('pick:B')
    click('next')
    click('history')
    p.locator('#logbook details summary').nth(1).click()
    assert not p.locator('#logbook img,#logbook span span').count()
    click('source:1:0')
    assert action('#logbook mark').inner_text()==selected
    frame('excerpt')
    click('history:1')
    click('close')
    assert p.evaluate('eventsSeen.filter(e=>e.type==="scene.enter").length')==1
    assert not any(t in p.evaluate('JSON.stringify(eventsSeen)') for t in ['WASD','原话','核对来源','<span>'])
    ok('input isolation, exact selection, removal, stand/sit, source jump, no draft in events')
    # Test the platform recovery hook after an actual context loss in the middle of a file.
    click('open:report')
    action('[name=extra]').fill('恢复后保留原稿')
    tick()
    restored=p.evaluate("""()=>new Promise(resolve=>{
      const gl=studio.renderer.getContext(),ext=gl.getExtension('WEBGL_lose_context');
      if(!ext){resolve('unsupported');return}
      gl.canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),260),{once:true});
      gl.canvas.addEventListener('webglcontextrestored',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve('restored'))),{once:true});
      setTimeout(()=>resolve('timeout'),15000);ext.loseContext()
    })""")
    result['context']=restored
    assert restored=='restored' and action('[name=extra]').input_value()=='恢复后保留原稿'
    assert p.evaluate('studio.renderer.info.render.calls>0')
    click('back')
    click('#tips')
    action('#retain').check()
    click('close')
    assert p.evaluate('localStorage.getItem(RotationSave.key+".keep")==="1"')
    assert p.evaluate('JSON.parse(localStorage.getItem(RotationSave.key)).s.draft.extra')=='恢复后保留原稿'
    p.reload()
    click('#continueStart')
    stage('play')
    assert state()['id']=='L03' and state()['draft']['extra']=='恢复后保留原稿'
    click('#tips')
    action('#retain').uncheck()
    click('close')
    assert p.evaluate('!localStorage.getItem(RotationSave.key)&&!localStorage.getItem(RotationSave.key+".keep")')
    ok('WebGL loss/recovery, opt in/out, reload and resume')
    click('#returnBay')
    click('#quickStart')
    click('new')
    stage('morning')
    p.keyboard.down('s')
    p.wait_for_timeout(170)
    p.keyboard.up('s')
    stage('outbound')
    assert p.evaluate('walker.active&&!walker.guiding')
    click('guide')
    p.wait_for_function('walker.guiding')
    click('#still')
    stage('desk')
    assert p.evaluate('studio.reduced()')
    click('open:work')
    pick('bank')
    assert match('[data-node=M01][data-track=M]')
    assert action('#homeTime').inner_text()=='09:00'
    p.keyboard.press('t')
    assert not p.locator('#dayLine [data-action^="timeline:"]').count()
    click('seek:M:M04')
    assert match('[data-node=M04][data-track=M]')
    assert action('#homeTime').inner_text()=='13:30'
    p.keyboard.press('t')
    click('seek:M:M01')
    assert match('[data-node=M01][data-track=M]')
    for w,h in [(1024,768),(1280,720),(1920,1080),(1440,900)]:
        resize(w,h)
        layout('lab-'+str(w))
    click('pick:C')
    assert match('[data-mode=echo]')
    click('pulse:2:2')
    click('pulse:2:2')
    assert action('pulse:2:2').get_attribute('aria-pressed')=='false'
    click('pulse:2:1')
    click('next')
    assert match('[data-node=M02]')
    assert state()['path'][0]['answer']['feel']==[None,None,1,None,None]
    resize(1280,720)
    layout('followup')
    click('open:compare')
    tick()
    if action('#showMore').is_visible():
        click('#showMore')
        assert p.evaluate('document.getElementById("drawer").scrollTop>0')
    click('back')
    click('#tips')
    frame('help')
    click('close')
    resize(1440,900)
    click('#still')
    sample('lab')
    assert p.evaluate('studio.cast.cast').count('许工')==1
    ok('manual WASD, motion switch, second physical folder, resize, skippable feelings and comparison')
    result['events']=p.evaluate('eventsSeen')
    # A blocked store must warn, but must not block the local workday.
    p.add_init_script("""for(const k of ['localStorage','sessionStorage']){
      Object.defineProperty(window,k,{get(){throw new DOMException('blocked','SecurityError')}})
    }""")
    p.reload()
    click('#quickStart')
    stage('morning')
    assert '无法保存' in action('#toast').inner_text()
    click('#still')
    click('phone')
    click('depart')
    click('team:M')
    stage('play')
    click('#returnBay')
    click('#continueStart')
    assert match('[data-node=M01][data-phase=shift]')
    ok('no browser storage: warn and continue locally in memory')
    save(dest/'interactive.json',result)
    print('PASS',len(result['checks']),'suites;',len(result['layout']),'layouts')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--name',default='interactive')
    parser.add_argument('--entry',default='index.html',choices=['index.html','PLAY.html','../PLAY.html','.qa-local/pair-1219/game.html'])
    parser.add_argument('--channel',default='chrome',choices=['chrome','msedge'])
    opt=parser.parse_args()
    assert opt.name.isidentifier()
    with desktop(channel=opt.channel) as (p,base):
        exercise(p,base+opt.entry,Path('.qa-local/rotation')/opt.name)
