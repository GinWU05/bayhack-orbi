"""Keyboard focus, repeat clicks, equivalent handoffs and refused storage on a disposable game tab."""
import argparse
from desktop import ROOT, desktop, act, guide, snap, save
ap=argparse.ArgumentParser()
ap.add_argument('name')
ap.add_argument('--entry',choices=('PLAY.html','index.html'),default='PLAY.html')
ap.add_argument('--probe',action='store_true')
opt=ap.parse_args()
folder=ROOT/'.qa-local/rounds'/opt.name
audit=dict(entry=opt.entry,checks=[],issues=[])
def test(ok,note,detail=None):
    audit['checks'].append(dict(ok=bool(ok),name=note,detail=detail))
    if not ok:audit['issues'].append(note)
    print('OK' if ok else 'ISSUE',note,detail,flush=True)

def run(p,base):
    p.on('dialog',lambda d:d.accept() if d.type=='beforeunload' else d.dismiss())
    p.add_init_script("""(()=>{
        window.signals=[];addEventListener('trial:game',e=>signals.push(e.detail.type));
        window.targetsClicked=[];document.addEventListener('click',e=>targetsClicked.push([e.target.closest('button')?.id,e.detail]),true)
    })()""")
    p.goto(base+opt.entry)
    p.wait_for_function('window.cinema && window.studio && window.walker',timeout=60000)
    phase=lambda:p.get_attribute('body','data-phase')
    def wait(view):
        p.wait_for_function("x=>document.body.dataset.phase===x && !studio.moving",arg=view,timeout=35000)
    def hold(k):
        p.keyboard.down(k);p.wait_for_timeout(170)
        p.keyboard.down(k);p.keyboard.up(k)
    click=lambda name:act(p,name)
    key=p.keyboard.press
    # Both bottom-right controls can occupy the same small strip of the desktop.
    play=p.locator('#playNow').bounding_box()
    x=play['x']+play['width']*.69;y=play['y']+play['height']-8
    p.mouse.dblclick(x,y,delay=36)
    p.wait_for_timeout(140)
    f=p.evaluate('({where:cinema.status.where,clicks:targetsClicked.slice()})')
    assert f['clicks'][0][0]=='playNow',f
    test(f['where'] in ('entry','story'),'a double-click on Start is not also Skip',f)
    if phase()=='launch':key('Escape')
    wait('roam')
    p.click('#returnBay');p.click('#jobsStart');wait('jobs')
    hold('Escape')
    test(phase()=='cover','a held Escape only puts down the phone',phase())
    if phase()=='roam':key('e');wait('cover')
    key('e');wait('jobs')
    click('priority-material');click('accept');wait('brief');click('begin');wait('read')
    first=p.locator('[data-list="contract"] [data-line="1"]')
    first.focus();key('Enter');click('take-contract')
    key('5');wait('report')
    p.check('[data-r="0"]');p.check('[data-r="1"]')
    key('Escape')
    test(phase()=='work','Escape after checking a request returns to the desk',phase())
    if phase()!='report':wait('work');key('5');wait('report')
    body='查收材料 · 甲稿 wasdc12345'
    p.fill('#memo',body)
    key('End');p.keyboard.type('wasdc12345')
    body+='wasdc12345'
    test(phase()=='report' and p.input_value('#memo')==body and not p.is_visible('#conversation'),
        'typing desk shortcuts in the memo never moves the player')
    key('Escape')
    test(phase()=='work','Escape leaves a focused memo without discarding it',phase())
    if phase()!='report':wait('work');key('5');wait('report')
    test(p.input_value('#memo')==body and p.is_checked('[data-r="0"]'),'memo and checkboxes remain after returning')
    click('deliver');wait('review');click('revise');wait('report')
    p.uncheck('[data-r="0"]');p.check('[data-r="0"]')
    click('deliver')
    n=p.evaluate("signals.filter(x=>x==='scene.handoff').length")
    test(phase()=='report' and n==1 and '没有重复提交' in p.inner_text('#toast'),
         'same requests in a different checkbox order are not a revision',n)
    if phase()=='review':click('revise');wait('report')
    # Reject just an explicit long-term draft write. The fallback must still work in this tab.
    p.evaluate("""()=>{
        const set=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){
            if(this===localStorage && k==='orbit.journey.v1.notes')throw new DOMException('test-only quota','QuotaExceededError');
            return set.apply(this,arguments)
        }
    }""")
    p.click('#keepMemo')
    state=p.evaluate("""()=>({pressed:document.getElementById('keepMemo').checked,
          note:document.getElementById('toast').innerText,
          pref:JSON.parse(localStorage.getItem('orbit.journey.v1.retain')),
          saved:!!localStorage.getItem('orbit.journey.v1.notes'),
          session:JSON.parse(sessionStorage.getItem('orbit.journey.v1.notes'))?.text})""")
    test(not state['pressed'] and not state['pref'] and not state['saved'] and '无法保存' in state['note'] and state['session']==body,
        'refused storage does not leave a checked retention promise',state)
    snap(p,folder,'storage',240)
    if p.is_checked('#keepMemo'):p.uncheck('#keepMemo')
    p.fill('#memo','乙稿未交 · 不能覆盖手记')
    click('review');wait('review')
    click('after');wait('evening');click('return-home');wait('cover')
    key('e');wait('journal')
    # If there are two versions, the file offered as the receipt must be the one shown.
    with p.expect_download() as download:click('save')
    file=download.value.path().read_text(encoding='utf-8-sig')
    test(body in file and '乙稿未交' not in file and body in p.inner_text('#drawer'),
        'the evening journal exports its displayed receipt, not a different unsent draft',file.splitlines()[0])
    snap(p,folder,'journal',130)
    key('Escape');wait('cover')
    p.click('#leave');wait('roam');guide(p,3);key('e');wait('work');key('5');wait('report')
    test('乙稿未交' in p.input_value('#memo'),'the independent draft still exists at the firm')
    with p.expect_download() as download:click('save')
    pending=download.value.path().read_text(encoding='utf-8-sig')
    test('乙稿未交' in pending and '未交草稿' in pending,'the actual working copy remains downloadable')
    test(p.evaluate("signals.filter(x=>x==='scene.enter').length===1"),'one arrival per shift')

with desktop(size=(1280,720)) as (p,base):
    try:run(p,base)
    finally:save(ROOT/'qa/metrics'/('edges-'+opt.name+'.json'),audit)
if not opt.probe:assert not audit['issues'],audit['issues']
print('Probe finished' if opt.probe else 'PASS focus, repeated input, equivalent revisions, storage and journal export')
