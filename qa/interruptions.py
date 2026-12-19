"""Desktop interruptions at real controls, including an interrupted reply and an unchanged second submission."""
import argparse
from desktop import desktop,act,snap,save,device,ROOT
from route import selection
ap=argparse.ArgumentParser()
ap.add_argument('name')
ap.add_argument('--entry',default='PLAY.html',choices=('PLAY.html','index.html'))
ap.add_argument('--probe',action='store_true')
opts=ap.parse_args()
out=ROOT/'.qa-local/rounds'/opts.name
report={'entry':opts.entry,'events':[],'issues':[]}
def check(statement,note):
    if not statement:report['issues'].append(note);print('ISSUE:',note,flush=True)
    else:print('OK:',note,flush=True)

def run(p,base):
    p.on('dialog',lambda dialog:dialog.accept() if dialog.type=='beforeunload' else dialog.dismiss())
    p.add_init_script("""window.trialLog=[];addEventListener('trial:game',e=>trialLog.push(e.detail.type))""")
    p.goto(base+opts.entry)
    p.wait_for_function('window.cinema && window.walker')
    report['device']=device(p)
    def mode():return p.get_attribute('body','data-phase')
    def phase(target):
        p.wait_for_function('x=>document.body.dataset.phase===x',arg=target,timeout=44000)
        p.wait_for_function('!studio.moving')
    def event(name):
        state=p.evaluate("""()=>({phase:document.body.dataset.phase,mode:studio.mode,
          active:walker.active,guiding:walker.guiding,near:walker.nearby,transfers:cinema.status.transfers,
          activeElement:document.activeElement?.id,reply:studio.offer.accepted,
          where:cinema.status.where,minute:document.getElementById('homeTime').textContent,
          chat:!document.getElementById('conversation').hidden,log:trialLog.slice()})""")
        report['events'].append(dict(at=name,**state))
        print(name,state,flush=True)
        return state
    key=p.keyboard.press
    click=lambda a:act(p,a)
    available=lambda a:p.locator('[data-a="'+a+'"]:visible').count()>0
    p.focus('#playNow');p.keyboard.down('Enter')
    p.wait_for_timeout(370)
    p.keyboard.down('Enter');p.keyboard.up('Enter')
    state=event('held Enter')
    check(state['where'] in ('entry','story'),'holding the entry key does not press Skip on the next view')
    if mode()=='launch':key('Escape')
    phase('roam')
    check(p.evaluate('cinema.status.transfers===1'),'exactly one entry')
    p.click('#returnBay');p.click('#jobsStart');phase('jobs')
    check(available('accept') and p.evaluate('studio.offer.read'),'mail opens through a title shortcut')
    click('priority-material');click('accept');key('c')
    p.wait_for_timeout(1230)
    if event('reply while chatting')['chat']:key('Escape')
    p.wait_for_timeout(285)
    state=event('resume after conversation')
    check(state['guiding'] or state['phase']=='brief','an offer reply interrupted by a chat resumes directions to work')
    snap(p,out,'01-after-chat')
    if state['phase']=='roam' and not state['guiding']:
        key('3');p.wait_for_function("!walker.guiding && walker.nearby==='sit'",timeout=32000);key('e')
    phase('brief')
    check('先看劳动合同' in p.inner_text('#drawer'),'material-first selection survives interruption')
    click('begin');phase('read')
    selection(p,'contract',1,1);click('take-contract')
    key('5');phase('report')
    p.check('[data-r="0"]');first='甲稿 01 · 已递交'
    p.fill('#memo',first);click('deliver');phase('review')
    key('Escape');phase('work')
    key('5');phase('report')
    click('deliver')
    check('没有重复提交' in p.inner_text('#toast'),'duplicate submission never creates a second draft')
    check(available('review') or mode()=='review','the receipt is reachable again after closing it without rewriting')
    snap(p,out,'02-identical')
    if mode()=='review':click('revise');phase('report')
    p.fill('#memo','乙稿 02 · 未递交')
    p.uncheck('[data-r="0"]');p.check('[data-r="1"]')
    click('trace-contract');phase('read')
    selection(p,'contract',0,0);click('take-contract');key('5');phase('report')
    if available('review'):
        click('review');phase('review')
        event('receipt after editing')
        check(first in p.inner_text('#drawer') and '乙稿' not in p.inner_text('#drawer'),'receipt shows the submitted memo, not a newer unsent edit')
        check(p.evaluate("""()=>{const t=document.querySelector('#drawer').innerText;
          return t.includes(LESSON.requests[0])&&!t.includes(LESSON.requests[1])&&
          t.includes(LESSON.evidence[1].lines[1])&&!t.includes(LESSON.evidence[1].lines[0])}"""),'snapshot of original evidence and requested materials')
        snap(p,out,'03-returned')
        with p.expect_download() as download:click('save')
        txt=download.value.path().read_text(encoding='utf-8-sig')
        check(first in txt and '乙稿' not in txt and '第 1 稿' in txt,'receipt download matches only the submitted copy')
        click('trace-contract');phase('read')
        check(p.evaluate("""!!document.querySelector('[data-line="1"].reference,[data-line="1"] .trace')"""),'a receipt source opens at its submitted passage')
        key('5');phase('report')
        check('乙稿' in p.input_value('#memo') and p.is_checked('[data-r="1"]') and
            p.evaluate("document.querySelector('#refs').innerText.includes(LESSON.evidence[1].lines[0])"),'checking a receipt does not overwrite edits')
        click('deliver');phase('review')
        check('第 2 稿' in p.inner_text('#drawer') and '两稿对照' in p.inner_text('#drawer'),'a later real change can be submitted once')
        click('after');phase('evening')
        key('Escape')
        check(mode()=='review','Escape closes the end-of-day reflection')
        snap(p,out,'04-end')
    else:
        check(False,'review available during a revision')
    last=event('end')
    check(last['log'].count('scene.enter')==1 and last['log'].count('scene.handoff')==(1 if mode()=='report' else 2),'no duplicated scene or submission events')

with desktop(size=(1280,720)) as (p,base):
    try:run(p,base)
    finally:save(ROOT/'qa/metrics'/('interruptions-'+opts.name+'.json'),report)
if not opts.probe:assert not report['issues'],report['issues']
print('Probe finished' if opts.probe else 'PASS interrupted inputs and submissions')
