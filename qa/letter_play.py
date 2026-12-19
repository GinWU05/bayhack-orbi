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
    p.wait_for_function('!!window.walker || document.body.classList.contains("unavailable")',timeout=80000)
    assert not errors,errors
    print(device(p),flush=True)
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
         if(!post.open&&!logbook.open&&conversation.hidden){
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
    stage('morning')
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
    shot('timeline')
    click('seek:Q:M16')
    assert state()['id']=='M16' and state()['path']==[]
    assert p.evaluate('document.body.dataset.sky==="night"')
    p.keyboard.press('t')
    click('undo-time')
    stage('desk')
    click('team:Q')
    assert state()['id']=='M04' and state()['compact']
    assert sel('#homeTime').inner_text()=='09:50'
    click('.pencil summary')
    shot('coach',560)
    click('.pencil summary')
    p.keyboard.press('c')
    sel('#sayText').fill('看不懂，应该怎么选？')
    click('#saySendBtn')
    assert '权属' in sel('#history').inner_text()
    click('#closeChat')
    seq=['M04','M07','M08','M10','M16','M20']
    for node,key in zip(seq,'CCBBAE'):
        print('play',node,flush=True)
        assert state()['id']==node
        shot(node,580)
        if node=='M08':
            p.reload()
            p.wait_for_function('!!window.walker')
            sel('#voiceOpt').uncheck()
            click('#continueStart')
            assert state()['id']==node
        click('pick:'+key)
        assert state()['mode']=='echo'
        if node in ['M04','M20']:shot('echo-'+node)
        click('next')
    stage('leave')
    assert [r['id'] for r in state()['path']]==seq
    click('return')
    cross('night')
    shot('night',620)
    click('#deskHint')
    click('later')
    stage('reflect')
    sel('[name="feel:will"]').select_option('M16')
    click('feel:will:4')
    sel('[name="feel:cost"]').select_option('M07')
    click('feel:cost:4')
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
    if not still:shot('evening-envelope',790)
    shot('letter',1230 if not still else 180)
    assert '小南' in sel('#postSheet').inner_text()
    assert p.locator('.pathGrid article').count()==3
    click('#post .leaf:nth-of-type(2)>summary')
    sel('#post .leaf:nth-of-type(2)').scroll_into_view_if_needed()
    shot('portrait')
    assert '或许还有另一面' in sel('#postSheet').inner_text()
    sel('.pathGrid').scroll_into_view_if_needed()
    shot('paths')
    with p.expect_download() as dl:click('post-download')
    package=dest/'report.txt'
    dl.value.save_as(package)
    readback(package)
    body=package.read_text(encoding='utf-8-sig')
    for term in ['大三法学生','写代码','按时下班','或许还有另一面','很累','14 天','企业法务','法律科技','法官与检察官','诉讼律师','非诉讼律师']:
        assert term in body,term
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
    print('PASS',len(results),'UI checkpoints; six scenes; confirmed opening context; timeline; film and letter',flush=True)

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
