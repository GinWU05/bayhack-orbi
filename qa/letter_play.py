"""Play the desk letter, start interview, six scenes and film with real desktop input."""
from desktop import desktop,device,stats,snap,save,readback,Path
import argparse

def play(p,url,dest,still=False,capture=True,natural=True):
    errors=[]
    # Observe Web Audio scheduling, not the user's speakers or microphone.
    p.add_init_script("""{
      window.noticeTones=[];
      const start=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(...args){
       noticeTones.push([this.frequency.value,this.context.state]);return start.apply(this,args)
      }
    }""")
    p.on('console',lambda msg:errors.append(msg.text[:350]) if msg.type=='error' else None)
    p.on('pageerror',lambda err:errors.append(str(err.stack)[:400]))
    p.on('request',lambda r:errors.append('Unexpected API request') if '/api/' in r.url else None)
    p.goto(url)
    assert not p.evaluate('!!window.walker')
    assert not errors,errors
    results=[]
    p.set_default_timeout(6800)
    def sel(a):
        return p.locator(a if a.startswith(('#','[','.')) else '[data-action="'+a+'"]').filter(visible=True).first
    def click(a):
        sel(a).click(); assert not errors,errors
    def wait(t=130):
        p.wait_for_timeout(t)
    def stage(a):
        p.wait_for_selector('body[data-stage="'+a+'"]')
    def shot(name,t=200):
        if capture:snap(p,dest,name,t)
        else:wait(t)
        status=p.evaluate(r'''()=>{
         const rect=e=>{const {left,top,width,height}=e.getBoundingClientRect();return [left,top,width,height].map(Math.round)};
         const ids=['shiftTop','utilities','drawer','subtitle','nextAction','deskHint','coachArrow','logbook','conversation','post','petBalloon','companion'];
         const show=e=>e.clientWidth>0&&e.clientHeight>0&&getComputedStyle(e).visibility==='visible';
         const els=ids.map(id=>document.getElementById(id)).filter(show);
         const flags=els.filter(x=>{const [x0,y,w,h]=rect(x);return x0<0||y<0||x0+w>innerWidth+2||y+h>innerHeight+2||x.scrollWidth>x.clientWidth+3}).map(x=>x.id);
         const bad=/undefined|\[object Object\]|NaN|MOSS|Orbi/i.test(document.body.innerText);
         const overlap=(a,b)=>{
          const [x,y,w,h]=rect(a),[i,j,r,s]=rect(b);
          return Math.min(x+w,i+r)-Math.max(x,i)>3 && Math.min(y+h,j+s)-Math.max(y,j)>3
         };
         if(!post.open&&!logbook.open&&!dayLine.open&&conversation.hidden){
          if(!show(pet)||rect(pet)[0]<innerWidth*.75||rect(pet)[1]<innerHeight*.69)flags.push('pet not docked');
          for(const a of [petBalloon,pet,companion])for(const b of [drawer,nextAction,subtitle]){
           if(show(a)&&show(b)&&overlap(a,b))flags.push(a.id+' over '+b.id)
          }
         }
         return {flags,bad,node:document.body.dataset.node,time:homeTime.textContent,area:where.innerText,boxes:Object.fromEntries(els.map(e=>[e.id,rect(e)]))};
        }''')
        results.append(dict(name=name,**status))
        assert not errors and not status['bad'],(name,errors,status)
        if status['flags']:print('CHECK WINDOW',name,status['flags'],status['boxes'],flush=True)
    def state():
        return p.evaluate('JSON.parse(sessionStorage.getItem(RotationSave.key)).s')
    def cross(end):
        if sel('jump').is_visible():click('jump')
        stage(end)
    sel('#voiceOpt').uncheck()
    assert not p.evaluate('!!finale.currentSrc')
    click('#playNow')
    click('#chooseLook')
    click('#roomSkip')
    p.wait_for_selector('body[data-stage=morning]',timeout=40000)
    print(device(p),flush=True)
    shot('morning',1350)
    p.wait_for_function('noticeTones.some(([f])=>Math.abs(f-1318.51)<.1)')
    tones=p.evaluate('noticeTones')
    assert len(tones)==3 and all(state=='running' for f,state in tones),tones
    assert 'Offer' in sel('#deskHint').inner_text()
    assert p.evaluate('!studio.offer.read&&!!document.getElementById("coachArrow").clientWidth')
    click('#pet')
    sel('#conversation').wait_for()
    sel('#sayText').fill('我叫小南，我是大三法学生，我喜欢写代码。')
    click('#saySendBtn')
    shot('chat')
    assert '核对小记' in sel('#introChat').inner_text()
    click('#introChat')
    assert sel('[data-intro="name"]').input_value()=='小南'
    assert sel('[data-intro="background"]').input_value()=='大三法学生'
    assert sel('[data-intro="interest"]').input_value()=='写代码'
    assert not p.evaluate('sessionStorage.getItem("orbi.intro.v3")')
    shot('intro')
    click('quiz')
    shot('quiz')
    for i,k in enumerate('AAAABBAAAA',1):
        assert str(i)+' / 10' in sel('#logbook h2').inner_text()
        click('quiz-choice:'+k)
    click('use-intro')
    assert p.evaluate('JSON.parse(sessionStorage.getItem("orbi.intro.v3")).name==="小南"')
    assert not p.evaluate('JSON.stringify(localStorage).includes("小南")')
    click('#deskHint')
    stage('mail')
    if not still:shot('envelope',720)
    shot('offer',950 if not still else 180)
    assert '录 用' in sel('.offerPage').inner_text() and sel('depart').is_enabled()
    click('depart')
    cross('desk')
    shot('desk',650)
    click('#clockBand')
    shot('timeline',540)
    assert p.evaluate("""dayLine.matches(':modal')&&dayLine.offsetWidth===innerWidth&&dayLine.offsetHeight===innerHeight
        &&getComputedStyle(dayLine).backgroundColor==='rgba(0, 0, 0, 0.6)'
        &&dayLine.querySelector('[aria-current]')===document.activeElement""")
    p.keyboard.press('ArrowRight')
    assert p.evaluate("document.activeElement.dataset.action==='seek:M:brief'")
    p.keyboard.press('ArrowLeft')
    assert p.evaluate("document.activeElement.getAttribute('aria-current')==='time'")
    click('seek:M:M08')
    assert state()['id']=='M08' and state()['path']==[]
    assert p.evaluate('document.body.dataset.sky==="night"')
    p.keyboard.press('t')
    p.mouse.click(8,8)
    assert p.evaluate('dayLine.hidden && !dayLine.open')
    click('undo-time')
    stage('desk')
    click('team:M')
    assert state()['id']=='M01' and state()['mode']=='brief'
    assert sel('#homeTime').inner_text()=='09:00'
    click('brief')
    assert sel('#homeTime').inner_text()=='09:50'
    p.keyboard.press('c')
    sel('#sayText').fill('看不懂，应该怎么选？')
    click('#saySendBtn')
    assert '开源' in sel('#history').inner_text()
    shot('coach',560)
    click('#closeChat')
    seq=['M01','M02','M04','M05','M07','M08']
    for node,key in zip(seq,'BCBCCB'):
        print('play',node,flush=True)
        if state()['id']!=node:
            click('#clockBand')
            click('seek:M:'+node)
        assert state()['id']==node and state()['mode']=='task'
        shot(node,580)
        if node=='M08':
            p.reload()
            sel('#voiceOpt').uncheck()
            click('#continueStart')
            p.wait_for_selector('body[data-node=M08]',timeout=38000)
            assert state()['id']==node
        click('pick:'+key)
        assert state()['mode']=='echo'
        click('pulse:1:2')
        click('pulse:4:2')
        if node in ['M04','M08']:shot('echo-'+node)
        click('next')
    stage('leave')
    assert [r['id'] for r in state()['path']]==seq
    click('return')
    cross('night')
    shot('night',620)
    click('#deskHint')
    stage('reflect')
    assert state()['gaps']==['M03','M06']
    sel('.talkBack[open] textarea').fill('谈判里我想先听对方说。')
    shot('reflect',650)
    p.evaluate('window.finishedNaturally=0;finale.addEventListener("ended",()=>window.finishedNaturally++)')
    click('journal')
    p.wait_for_function('finale.currentTime>0.16&&!finale.paused',timeout=10000)
    assert p.evaluate('finale.videoWidth===1344&&finale.videoHeight===768&&finale.currentSrc.startsWith("blob:")')
    click('#moviePlay')
    assert p.evaluate('finale.paused')
    click('#movieSound')
    assert p.evaluate('finale.muted')
    click('#moviePlay')
    if natural:
        p.wait_for_function('finale.currentTime>=4.85')
        shot('film',30)
    else:click('#movieSkip')
    p.wait_for_selector('#post[data-view=letter]',timeout=24000)
    if natural:assert p.evaluate('window.finishedNaturally===1')
    if not still:shot('evening-envelope',680)
    shot('letter',3050 if not still else 180)
    assert '小南' in sel('#postSheet').inner_text()
    assert p.locator('.pathGrid article').count()==3
    assert p.locator('.atlasNav button').count()==4 and p.locator('.radar .ring').count()==4
    assert p.locator('.trace').evaluate('e=>e.points.length')==5
    assert '6 次决定' in sel('#postSheet').inner_text()
    assert p.locator('.atlasPanel:visible').count()==1
    assert p.locator('.possibleList button').count()==3
    assert p.locator('.compass [data-trait]').all_text_contents()
    assert p.locator('.atlasPanel:visible .compass b').count()==5
    assert p.locator('.atlasPanel:visible .paperFacts').count()==1
    click('.compass [data-trait="team"]')
    assert p.locator('.powerNote:visible h3').inner_text()=='领导力'
    for key in ['ArrowDown','ArrowUp']:p.keyboard.press(key)
    assert p.locator('.barList button[aria-pressed=true]').get_attribute('data-power')=='team'
    click('[data-sheet="0"]')
    shot('portrait',1200)
    click('[data-sheet="1"]')
    assert not p.locator('.atlasSource').count()
    shot('paths',650)
    click('[data-flip="1"]')
    assert p.locator('.barList button').count()==5
    assert not any(t in p.inner_text('#postSheet') for t in ('任务依据','14 天','从一项练习开始','练习足迹','待接入'))
    names=['洞察力','沟通力','判断力','表达力','领导力']
    assert p.locator('.barList b').all_inner_texts()==names
    for i,name in enumerate(names):
        p.locator('.barList button').nth(i).click()
        assert p.locator('.powerNote:visible h3').inner_text()==name
        assert len(sel('.powerNote:visible .hintTape').inner_text())>10
        if name=='表达力':
            assert '未观察' in p.locator('.barList button').nth(i).inner_text()
        else:assert p.locator('.powerNote:visible details').count()
    assert p.locator('.barList span').count()==5
    shot('potential',960)
    p.keyboard.press('ArrowRight')
    assert all(t in sel('#postSheet').inner_text() for t in ['无限种可能','先听对方','大三法学生','写代码'])
    shot('wish',620)
    p.keyboard.press('ArrowLeft')
    assert sel('[data-sheet="2"]').get_attribute('aria-pressed')=='true'
    with p.expect_download() as dl:click('post-download')
    package=dest/'report.txt'
    dl.value.save_as(package)
    readback(package)
    body=package.read_text(encoding='utf-8-sig')
    for term in ['大三法学生','写代码','先听对方','很累',*names,'可以试试：','法律科技','非诉讼律师']:
        assert term in body,term
    assert '三条并行的路径' in body and not any(t in body for t in ('职场人格','14 天','本局依据','待接入'))
    assert '★' not in body and 'undefined' not in body and '得分' not in body
    click('post-replay')
    p.wait_for_function('!finale.paused&&finale.currentTime>0')
    click('#movieSkip')
    p.wait_for_selector('#post[data-view=letter]')
    click('post-close')
    stage('journal')
    assert p.evaluate('!post.open && finale.paused && !finale.hasAttribute("src")')
    click('letter')
    assert '小南' in sel('#postSheet').inner_text()
    p.keyboard.press('Escape')
    click('restart')
    click('new')
    stage('morning')
    assert not p.evaluate('sessionStorage.getItem("orbi.intro.v3")')
    assert not errors,errors
    save(dest/'checks.json',dict(device=device(p),stats=stats(p),results=results,natural=natural,tones=tones))
    assert not [x['name'] for x in results if x['flags']]
    print('PASS',len(results),'UI checkpoints; six chosen stops; confirmed opening context; timeline; film and letter',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--entry',default='index.html')
    parser.add_argument('--channel',default='chrome')
    parser.add_argument('--size',default='1440x900')
    parser.add_argument('--name',default='desktop')
    parser.add_argument('--scale',type=float,default=1)
    parser.add_argument('--still',action='store_true')
    parser.add_argument('--skip',action='store_true')
    parser.add_argument('--no-shots',action='store_true')
    parser.add_argument('--http',action='store_true')
    args=parser.parse_args()
    with desktop(channel=args.channel,http=args.http,size=tuple(map(int,args.size.split('x'))),reduced=args.still,scale=args.scale) as (page,base):
        play(page,base+args.entry,Path('.qa-local/letters')/args.name,args.still,not args.no_shots,not args.skip)
