"""Desktop acceptance: real buttons, versioned save and voice/text contract; no remote services."""
import argparse
from desktop import desktop,snap,save,Path

def go(p,key):
    p.locator('[data-action="'+key+'"]:visible').first.click(timeout=6500)

def at(p,stage):
    p.wait_for_selector('body[data-stage="'+stage+'"]',timeout=18000)

def state(p):
    return p.evaluate("JSON.parse(sessionStorage.getItem(RotationSave.key)).s")

def launch(p,base,a,dest):
    def shot(name,delay=220):
        if a.shots:snap(p,dest,name,delay)
    p.goto(base+a.entry,wait_until='domcontentloaded')
    p.wait_for_function('window.entryGate && window.OrbiLooks')
    p.wait_for_timeout(500)
    shot('title')
    assert not p.evaluate("!!window.walker")
    if p.locator('#voiceOpt').is_visible():p.uncheck('#voiceOpt')
    p.click('#playNow')
    p.wait_for_selector('#wardrobe[open]')
    p.wait_for_timeout(450)
    shot('looks',600)
    assert p.locator('#lookName').inner_text()=='原味小饼'
    box=p.locator('#lookRail').bounding_box()
    x=box['x']+box['width']/2;y=box['y']+box['height']/2
    for delta,value in ((-145,'求职小饼'),(145,'原味小饼')):
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+delta,y,steps=9)
        p.mouse.up()
        assert p.locator('#lookName').inner_text()==value
    p.keyboard.press('ArrowLeft')
    assert p.inner_text('#lookName')=='瞌睡小饼'
    for i in range(3):p.keyboard.press('ArrowRight')
    shot('lawyer',500)
    assert p.inner_text('#lookName')=='有谱小饼'
    p.click('#chooseLook')
    p.wait_for_selector('#openingRoom[open]')
    assert p.evaluate("OrbiLooks.id==='lawyer' && document.querySelector('.voiceStar img').src===OrbiLooks.src")
    shot('intro',900)
    p.click('#roomSkip')
    at(p,'morning')
    shot('home',600)
    go(p,'phone');at(p,'mail')
    shot('offer',1650)
    go(p,'depart')
    if p.locator('[data-action=jump]').is_visible():go(p,'jump')
    at(p,'desk')
    shot('desk',640)
    go(p,'team:'+a.track)
    p.wait_for_selector('body[data-mode=brief]')
    shot('lead',520)
    go(p,'brief')
    return shot

def work(p,a,shot):
    choices=a.path or ('CBAACACE' if a.track=='L' else 'ACABCABC')
    for i,key in enumerate(choices,1):
        user_id=a.track+'0'+str(i)
        p.wait_for_selector('body[data-mode=task][data-node="'+user_id+'"]')
        if i==1:
            p.keyboard.press('t')
            assert p.locator('#dayLine button').count()==(14 if a.track=='M' else 13)
            shot('time')
            p.keyboard.press('Escape')
        assert p.locator('#drawer .pick').count()==(5 if user_id=='L08' else 3)
        shot(user_id,560)
        if i==3:
            go(p,'open:compare');shot('materials',560)
            go(p,'clip:contract:0')
            go(p,'open:report')
            p.fill('#drawer textarea[name=extra]','纸面摘录 <b>只当文本显示</b>')
            go(p,'back')
        go(p,'pick:'+key)
        p.wait_for_selector('body[data-mode=echo]')
        if a.track=='M':
            for k in range(5):go(p,'pulse:'+str(k)+':'+str((i+k)%3))
        if i in (1,5,7):shot(user_id+'-echo')
        go(p,'next')
    at(p,'leave')
    assert len(state(p)['path'])==8
    go(p,'history')
    assert '<b>只当文本显示</b>' in p.text_content('#logbook')
    p.locator('#logbook summary').nth(2).click()
    go(p,'source:2:0');assert p.locator('#logbook mark').count()==1
    go(p,'close')
    go(p,'return')
    if p.locator('[data-action=jump]').is_visible():go(p,'jump')
    at(p,'night')
    go(p,'phone');at(p,'reflect')
    if a.track=='L':
        for tag,n in zip(('pressure','drain','engagement','control'),(5,4,5,2)):go(p,'survey:self_'+tag+':'+str(n))
        p.select_option('select[name=anchor_favorite]','S5')
        p.select_option('select[name=anchor_drain]','S6')
        p.fill('textarea[name=self_note]','喜欢翻旧记录，但庭上对话让我紧张。')
    else:
        assert p.locator('details.talkBack').count()==5
        p.locator('details.talkBack[open] textarea').first.fill('和卖方一起讨论边界，比预期更有意思。')
    p.locator('#drawer').evaluate('el=>el.scrollTop=0')
    shot('reflect',600)
    p.wait_for_timeout(500)
    return state(p)

def report(p,a,shot):
    go(p,'journal')
    p.wait_for_selector('#post[open][data-view="movie"]')
    p.wait_for_function('document.querySelector("#finale").currentTime>.4',timeout=16000)
    if not a.movie:p.locator('[data-post=skip]').click()
    p.wait_for_selector('#post[open][data-view=letter] .atlasPanel:visible',timeout=26000)
    p.wait_for_function('!document.querySelector("#postSheet").classList.contains("unsealing")')
    assert not p.locator('#archiveButton').is_visible()
    assert p.evaluate("localStorage.getItem(PairVisit.key)")==None
    for j in range(4):
        p.locator('[data-sheet="'+str(j)+'"]').click()
        shot('sheet'+str(j),740)
        if j==1:
            assert p.locator('.pathGrid article').count()==3
            for el in p.locator('.pathGrid summary').all():el.click()
            shot('plans')
        if j==2:
            for b in p.locator('[data-power]').all():
                b.click()
                assert p.locator('.powerNote:visible').count()==1
            p.locator('.barList button:has(span:not(:empty))').first.click()
            p.locator('.powerNote:visible summary').first.click()
            shot('choices')
    assert not p.evaluate("document.querySelector('.sheetScroll').innerText.includes('undefined')")
    p.click('[data-store-letter]')
    p.click('[data-pair=store]')
    assert p.evaluate("JSON.parse(localStorage.getItem(PairVisit.key)).length") == 1
    go(p,'post-visit')
    assert p.locator('#pairVisit[open]').is_visible()
    assert p.locator('.pairStarts button').count()==3
    assert '下一步' in p.inner_text('#pairLabel')
    p.locator('.pairStarts button').last.click()
    assert '换个方向' in p.input_value('#pairWords') and not p.locator('.yourTurn').count()
    p.fill('#pairWords','')
    shot('chat')
    words='这个月做了法律科技实习，喜欢给同学做一个自动化小工具。'
    p.fill('#pairWords',words)
    p.keyboard.press('Enter')
    assert p.locator('#pairSummary').input_value()==words
    assert '工具' in p.locator('#pairAdvice').input_value()
    shot('preview')
    p.keyboard.press('Escape')
    assert '第 2 版' not in p.locator('#postSheet').text_content()
    go(p,'post-visit')
    p.fill('#pairWords',words)
    p.click('#pairSend')
    p.fill('#pairAction','周五做缺件提醒原型，约同学试用。')
    assert p.is_checked('#pairKeep')
    p.click('#pairCommit')
    p.wait_for_function("document.querySelector('#postSheet').textContent.includes('第 2 版')")
    assert words in p.inner_text('#postSheet')
    shot('update',700)
    p.click('[data-sheet="1"]')
    assert '法律科技' in p.inner_text('#postSheet')
    with p.expect_download() as dl:go(p,'post-download')
    data=dl.value.path().read_text(encoding='utf-8-sig')
    assert words in data and '周五做缺件提醒原型' in data and '三条并行' in data
    disk=p.evaluate('localStorage.getItem(PairVisit.key)')
    assert words in disk and '纸面摘录' not in disk
    original=p.evaluate('sessionStorage.getItem(RotationSave.key)')
    new=p.context.new_page()
    fail=[]
    new.on('pageerror',lambda err:fail.append(str(err)))
    new.goto(p.url,wait_until='domcontentloaded')
    new.wait_for_selector('#archiveButton',timeout=7000)
    assert not new.evaluate('!!window.walker')
    new.click('#archiveButton')
    assert '第 2 版' in new.inner_text('#postSheet')
    go(new,'post-visit')
    assert '缺件提醒原型' in new.inner_text('#pairLog')
    new.locator('.pairTrail summary').first.click()
    assert words in new.inner_text('#pairPrevious')
    if a.shots:snap(new,dest,'memory',500)
    changes='第二个月我已经试过这个原型，发现更想做公益调解。'
    new.fill('#pairWords',changes)
    new.click('#pairSend')
    new.click('#pairCommit')
    assert '第 3 版' in new.inner_text('#postSheet')
    new.click('[data-sheet="1"]')
    assert '调解与公益服务' in new.inner_text('#postSheet')
    new.click('[data-sheet="3"]')
    assert words in new.text_content('.atlasPanel:visible .paperFacts')
    assert changes in new.text_content('#postSheet')
    go(new,'post-close')
    assert new.locator('#archiveButton').is_visible()
    assert not new.evaluate("!!window.walker")
    assert not new.evaluate('sessionStorage.getItem(RotationSave.key)')
    assert p.evaluate('sessionStorage.getItem(RotationSave.key)')==original
    assert not fail,fail
    new.close()
    print('report PASS: movie, four chapters, preview/cancel, TXT, new-tab recall, versions 1–3')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('name')
    parser.add_argument('--channel',default='chrome');parser.add_argument('--entry',default='PLAY.html')
    parser.add_argument('--track',default='L',choices=['M','L']);parser.add_argument('--path')
    parser.add_argument('--size',default='1440x900');parser.add_argument('--reduced',action='store_true')
    parser.add_argument('--shots',action='store_true');parser.add_argument('--http',action='store_true')
    parser.add_argument('--report',action='store_true');parser.add_argument('--movie',action='store_true')
    parser.add_argument('--resume',help='test fixture inside ignored QA folder, e.g. ma1')
    args=parser.parse_args()
    assert args.name.isidentifier()
    dest=Path('.qa-local/pair-1219')/args.name
    with desktop(args.channel,args.http,tuple(map(int,args.size.split('x'))),args.reduced) as (page,url):
        try:
            if args.resume:
                import json
                assert args.resume.isidentifier()
                stats=json.loads((dest.parent/args.resume/'events.json').read_text(encoding='utf8'))
                page.goto(url+args.entry,wait_until='domcontentloaded')
                page.evaluate("s=>sessionStorage.setItem(RotationSave.key,JSON.stringify({version:RotationSave.key.slice('orbit.rotation.'.length),s,stamp:Date.now()}))",stats)
                page.reload(wait_until='domcontentloaded')
                page.click('#continueStart');at(page,'reflect')
                def screenshot(name,delay=250):
                    if args.shots:snap(page,dest,name,delay)
            else:
                screenshot=launch(page,url,args,dest)
                stats=work(page,args,screenshot)
                save(dest/'events.json',stats)
            if args.report:report(page,args,screenshot)
            print('PASS',args.name,'choices:',[r['answer']['keys'][0] for r in stats['path']])
        except Exception:
            print('AT',page.locator('body').evaluate('e=>({...e.dataset})'),page.inner_text('body')[:650])
            snap(page,dest,'error',200)
            raise
