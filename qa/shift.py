"""Exercise one complete shift with real inputs; keep story continuity separate from latency tests."""
import argparse,math
from desktop import desktop,Path,act,guide,snap,save,accept_offer,device
from route import selection

def exercise(p,base,entry,out,walk_back):
    problems=[]
    p.add_init_script("""window.events=[];addEventListener('trial:game',e=>events.push(e.detail.type))""")
    p.on('console',lambda e:problems.append(e.text) if e.type=='error' else None)
    def click(action):act(p,action)
    def key(x):p.keyboard.press(x)
    def phase(value):
        p.wait_for_function("v=>document.body.dataset.phase===v",arg=value,timeout=45000)
        p.wait_for_function("!studio.moving",timeout=20000)
    shots=[]
    def layout():
        data=p.evaluate("""()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const phase=document.body.dataset.phase,companion=rect('#companion');
          const overlap=['header>span:first-child','#status','#leave'].filter(s=>{
            const a=rect(s),b=companion;
            return a.width&&a.height&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
          });
          const points=[];
          function check(obj,x,y,z){
            const v=obj.localToWorld(new THREE.Vector3(x,y,z)).project(studio.camera);
            points.push([Math.round((1+v.x)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)])
          }
          if(phase==='jobs')for(const s of [-1,1])for(const t of [-1,1])check(studio.futurePhone,s*.071,.02171,t*.138);
          if(phase==='journal')for(const s of [-1,1])for(const t of [-1,1])check(studio.journal.notebook,s*.232,.033,t*.168);
          if(phase==='report')check(studio.targets.report.g,.132,.018,.135);
          return {phase,overlap,points,drawer:Math.floor(rect('#drawer').left),height:innerHeight};
        }""")
        assert not data['overlap'],data
        assert all(1<x<data['drawer'] and 1<y<data['height'] for x,y in data['points']),data
        return data
    def check(at,title,client,delay=260):
        h,m=map(int,at.split(':'))
        p.wait_for_function("""v=>studio.room.getObjectByName('Client_01').visible===v""",arg=client,timeout=6000)
        p.wait_for_timeout(delay)
        data=p.evaluate("""()=>{const obj=x=>studio.scene.getObjectByName(x);
          const day=studio.scene.children.find(v=>v.name==='Harbor_walk').children.find(x=>x.isHemisphereLight);
          return {clock:document.querySelector('#homeTime').textContent,
          minute:obj('Minute_hand').rotation.z,hour:obj('Hour_hand').rotation.z,
          homeMinute:obj('Home_minute').rotation.z,homeHour:obj('Home_hour').rotation.z,
          appointment:document.body.dataset.appointment,ambient:day.intensity,
          visible:studio.room.visible&&obj('Client_01').visible,phase:document.body.dataset.phase,
          orbi:document.querySelectorAll('#pet').length,events:events.slice()}
        }""")
        assert at==data['clock'] and client==data['visible'] and data['orbi']==1,data
        assert abs(data['hour']+(h%12+m/60)*math.pi/6)<1e-6
        assert abs(data['minute']+m*math.pi/30)<1e-6
        assert data['homeMinute']==data['minute'] and data['homeHour']==data['hour']
        shots.append(dict(shot=title,layout=layout(),**data))
        print(title,at,'present' if client else 'away',round(data['ambient'],4),flush=True)
        snap(p,out,title,55)
        assert not problems,problems
    p.goto(base+entry)
    p.wait_for_function("window.cinema && window.walker",timeout=70000)
    p.click('#jobsStart')
    phase('jobs')
    assert p.inner_text('#homeTime')=='07:12'
    early=layout()
    accept_offer(p,'material')
    phase('brief')
    check('08:50','01-briefing',False)
    assert '先看劳动合同' in p.inner_text('#drawer')
    click('begin');phase('read')
    assert '劳动合同' in p.inner_text('#drawer')
    check('14:10','02-contract',True)
    key('1');phase('read');click('ask-1')
    assert '旧邮箱' in p.inner_text('#drawer')
    check('14:10','03-client',True)
    click('view-chat');phase('read')
    click('compare');click('pair-contract');phase('compare')
    for slot in ('chat','contract'):
        selection(p,slot,1,1)
        click('take-'+slot)
    check('14:10','04-compare',True)
    key('Escape');key('4');phase('read')
    selection(p,'bank',1,1);click('take-bank')
    key('Escape');phase('work')
    check('14:10','05-research',True)
    key('5');phase('report')
    p.check('[data-r="0"]')
    memo='先核对招聘沟通、劳动合同与银行回单。请周予宁补发旧邮箱里的确认单。'
    p.fill('#memo',memo)
    check('14:10','06-report',True)
    click('deliver');phase('review')
    check('17:30','07-response',False,820)
    assert '接手反馈' in p.inner_text('#drawer')
    click('trace-chat');phase('read')
    assert '最终以' in p.inner_text('mark')
    check('17:30','08-source',False)
    key('5');phase('report')
    assert p.input_value('#memo')==memo
    p.fill('#memo',memo+'再按同一月份逐项核对工资条。')
    p.check('[data-r="1"]')
    click('deliver');phase('review')
    assert '两稿对照' in p.inner_text('#drawer')
    check('17:30','09-revision',False)
    click('after');phase('evening')
    assert '初访 · 实际追问 1 项' in p.inner_text('#drawer')
    check('18:00','10-reflection',False,1150)
    assert shots[1]['ambient']>shots[-4]['ambient']>shots[-1]['ambient']
    click('orbi-debrief')
    p.wait_for_selector('#conversation:visible')
    assert '本局回顾' in p.inner_text('#history') and '2 稿' in p.inner_text('#history')
    snap(p,out,'10-orbi',460)
    p.locator('#replies').get_by_role('button',name='对照材料',exact=True).click()
    assert '重试对照' in p.inner_text('#history')
    key('Escape')
    p.wait_for_selector('#conversation',state='hidden')
    phase('evening')
    if walk_back:
        p.click('#leave');phase('roam')
        guide(p,2,timeout=40000)
        check('18:00','11-bay',False)
        guide(p,1,timeout=40000)
        assert '手记' in p.inner_text('#near')
        key('e')
    else:
        click('return-home')
    phase('cover')
    assert p.evaluate("studio.offer.read && studio.offer.accepted")
    check('18:00','12-home',False)
    assert '下班回家' in p.inner_text('#cover')
    target=p.evaluate("""()=>{
      const q=studio.journal.notebook;
      for(const a of [-.16,-.1,.14])for(const b of [.09,.15,-.15]){
        const v=q.localToWorld(new THREE.Vector3(a,.044,b)).project(studio.camera);
        const x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2;
        if(studio.hit(x,y)==='journal' && document.elementFromPoint(x,y)?.tagName==='CANVAS')return [x,y]
      }
    }""")
    assert target,target
    p.mouse.click(*target)
    phase('journal')
    assert '第 2 稿' in p.inner_text('#drawer') and '再按同一月份逐项核对工资条' in p.inner_text('#drawer')
    assert p.evaluate("studio.journal.lid.rotation.z>2.5&&studio.journal.pencil.position.x>.319")
    check('18:00','13-diary',False)
    p.click('#drawer summary')
    assert '旧邮箱' in p.inner_text('#drawer') and '最终以' in p.inner_text('#drawer')
    key('Escape');phase('cover')
    assert p.evaluate("studio.journal.lid.rotation.z===0 && studio.journal.pencil.position.x===.164")
    p.click('#chatStart');phase('jobs')
    assert '已接受' in p.inner_text('#drawer')
    key('Escape');phase('cover')
    key('e');phase('journal')
    p.wait_for_timeout(700)
    assert p.evaluate("JSON.parse(localStorage.getItem('orbit.journey.v1')).afterWork")
    assert not problems,problems
    last=shots[-1]['events']
    assert last.count('scene.enter')==1 and last.count('scene.handoff')==2 and 'call.request' not in last
    assert not problems,problems
    # Interrupt the hinge with a phone lift and reverse before lift completes.
    key('Escape');p.click('#chatStart')
    p.wait_for_timeout(220)
    key('Escape');key('e');phase('journal')
    assert p.evaluate("studio.journal.opening===1 && studio.futurePhone.position.y<.739")
    p.wait_for_function("JSON.parse(localStorage.getItem('orbit.journey.v1')).phase==='journal'")
    p.once('dialog',lambda d:d.accept())
    p.reload()
    p.wait_for_selector('#continueStart:visible',timeout=60000)
    assert '见习手记' in p.inner_text('#continueStart')
    p.click('#continueStart');phase('journal')
    check('18:00','14-resume',False)
    assert '第 2 稿' in p.inner_text('#drawer') and '再按同一月份逐项核对工资条' in p.inner_text('#drawer')
    assert not {'call.request','scene.enter','scene.handoff'}.intersection(shots[-1]['events'])
    assert '我在复盘时的选择：对照材料' in p.inner_text('#drawer')
    assert p.evaluate("studio.journal.opening===1 && studio.offer.accepted")
    save(out/'checks.json',dict(device=device(p),entry=entry,firstMail=early,shots=shots))
    print('PASS two clocks, mail, reception, interview, evidence, handoffs, no uninvited reappearance, sunset, return home, physical diary, offline debrief, interrupted lift and reload without duplicate events',flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('label')
    ap.add_argument('--entry',default='index.html',choices=('index.html','PLAY.html'))
    ap.add_argument('--width',type=int,default=1440)
    ap.add_argument('--height',type=int,default=900)
    ap.add_argument('--auto-return',action='store_true')
    args=ap.parse_args()
    dest=Path('.qa-local/rounds' if args.label.startswith('try') else 'qa/shots/art')/args.label
    with desktop(size=(args.width,args.height)) as (page,base):
        try:exercise(page,base,args.entry,dest,not args.auto_return)
        except Exception:
            snap(page,dest,'problem')
            print(page.evaluate('({phase:document.body.dataset.phase,time:document.getElementById("homeTime")?.textContent,mode:window.studio?.mode,events})'))
            raise
