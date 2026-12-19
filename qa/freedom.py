"""Desktop acceptance: standalone voice note, free movement, clock and Home."""
import argparse
from desktop import Path, sync_playwright, save, snap, device


def run(page, source, dest):
    tests, errors = [], []
    page.set_default_timeout(7200)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("request", lambda req: errors.append("Unexpected connection") if req.url.startswith(('http:', 'https:')) else None)
    page.add_init_script("""
      window.captures=[];
      const media=navigator.mediaDevices;
      const acquire=media.getUserMedia.bind(media);
      media.getUserMedia=async args=>{
        if(window.denyGrab)throw new DOMException('test','NotAllowedError');
        const input=await acquire(args);captures.push(input);
        if(window.delayGrab)await new Promise(done=>window.giveIt=done);
        return input
      };
    """)
    ev=page.evaluate
    press=page.keyboard.press

    def btn(key):
        s=key if key.startswith(('#','[','.')) else '[data-action="'+key+'"]'
        return page.locator(s).filter(visible=True).first

    def click(key):
        btn(key).click()
        assert not errors,errors

    def phase(where):
        page.wait_for_function("x=>document.body.dataset.phase===x||document.body.dataset.stage===x",arg=where)
        assert not errors,errors

    def state():
        return ev("JSON.parse(sessionStorage.getItem(RotationSave.key)).s")

    def pic(name):
        snap(page, dest, name, 260)
        assert not ev(r"/undefined|NaN|\[object Object\]|六幕|完整版|精华 *6|与MOSS对话/i.test(document.body.innerText)")

    def ok(name):
        assert not errors,errors
        print("PASS",name,flush=True)
        tests.append(name)

    def accessible():
        # Hit-test the physical centers, including the native modal top layer.
        page.wait_for_function("""[leave,returnBay].every(b=>{
            const a=b.getBoundingClientRect();
            return a.width>0 && b.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2))
        })""")

    def home(*, clock=False):
        if clock:
            assert ev("dayLine.matches(':modal')&&dayLine.contains(document.activeElement)")
            page.keyboard.press("Home")
        else:
            accessible()
            click("#returnBay")
        phase('launch')
        assert ev("!launch.hidden&&!launch.inert&&!entryPoster.hidden&&!post.open&&!logbook.open&&conversation.hidden&&!walker.active")
        assert ev("!continueStart.hidden&&captures.every(s=>!s.active)")

    def resume(stage):
        click("#continueStart")
        phase(stage)
        accessible()

    def jump(id):
        click("#clockBand")
        assert ev("!dayLine.hidden&&clockBand.getAttribute('aria-expanded')==='true'")
        assert ev(r"""Array.from(dayLine.querySelectorAll('button')).every(b=>/^\d\d:\d\d$/.test(b.innerText.trim()))""")
        assert not ev("dayLine.querySelector('.timeTabs,h2,small,p')!==null")
        st=state()
        element=btn("seek:"+(st['track'] or st.get('clockTrack') or 'M')+":"+id)
        value=element.inner_text().strip()
        element.click()
        assert ev("dayLine.hidden&&homeTime.textContent")==value
        assert not errors,errors

    def ask(value,expected):
        btn("#sayText").fill(value)
        click("#saySendBtn")
        assert expected in btn("#history").inner_text(),btn("#history").inner_text()[-230:]

    try:
        page.goto(source)
        page.wait_for_function("!!window.entryGate && !window.walker",timeout=70000)
        assert ev("!voiceOpt.checked&&!captures.length")
        pic("title")
        click('#playNow')
        click('#chooseLook')
        page.wait_for_function("openingRoom.open&&memoVoice.currentTime>0.15&&memoVoice.duration>1")
        assert ev("!captures.length&&openingRoom.clientWidth===innerWidth&&openingRoom.clientHeight===innerHeight")
        assert '兴趣' in ev('roomBody.innerText') and '随时' in ev('roomBody.innerText')
        pic('opening')
        click("#recordIntro")
        page.wait_for_function("window.memoStop&&!memoStop.disabled&&memoTime.textContent==='00:01'")
        assert ev("captures.length===1&&captures[0].active&&captures[0].getVideoTracks().length===0")
        pic("record")
        click("#memoEnd")
        page.wait_for_function("window.memoPlayback&&memoPlayback.readyState>=1&&!captures[0].active")
        click('#memoListen')
        page.wait_for_function("memoPlayback.currentTime>0.08")
        blob=ev("""async()=>{const b=await (await fetch(memoPlayback.src)).blob();return {mime:b.type,bytes:b.size}}""")
        assert blob['bytes']>200 and blob['mime'].startswith('audio/'),blob
        assert ev("memoCounter.innerText!=='00:00 / 00:00'")
        btn('#memoEdit').fill('这是手动小记')
        ev("""()=>{window.SpeechRecognition=class {
            static async available(options){return options.processLocally?'available':'unavailable'}
            get processLocally(){return true}
            set processLocally(v){}
            start(track){
                if(!track||track.kind!=='audio')throw Error('track');
                this.onresult({results:[Object.assign([{transcript:'我叫小南，我是大三法学生，我喜欢写代码。'}],{isFinal:true})]})
            }
            abort(){}
            stop(){}
        }}""")
        click("#memoAgain")
        page.wait_for_function("memoTime.textContent==='00:01'")
        click("#memoEnd")
        page.wait_for_function("window.memoPlayback&&memoPlayback.readyState>=1&&captures.length===2&&captures.every(s=>!s.active)")
        assert btn('#memoEdit').input_value()=='我叫小南，我是大三法学生，我喜欢写代码。'
        pic("playback")
        assert not ev("JSON.stringify(sessionStorage).includes('小南')")
        click('#roomMore')
        assert '深入聊聊' in ev('roomBody.innerText')
        click('#memoType')
        btn('#memoWords').fill('我打算去律所实习。')
        press('Enter')
        click('#roomBuild')
        assert btn('[data-room-field=name]').input_value()=='小南'
        assert btn('[data-room-field=goal]').input_value()=='去律所实习'
        pic('profile')
        click('#roomSave')
        phase("morning")
        assert not ev('openingRoom.open')
        assert ev("JSON.parse(sessionStorage.getItem('orbi.intro.v3')).interest==='写代码'")
        assert not ev(r"/blob:|audio\/webm|base64/.test(JSON.stringify(sessionStorage))")
        click("#homeMemo")
        click('[data-turn="0"]')
        btn('#memoListen').wait_for()
        click('#memoClear')
        assert not ev('window.memoPlayback&&memoPlayback.isConnected')
        click('#roomSkip')
        ok('fullscreen narration, MediaRecorder, replay, retake, local transcription stub, deeper chat and profile')
        ev('window.denyGrab=true')
        click('#homeMemo')
        click('#recordIntro')
        btn('#memoWords').wait_for()
        assert '授权' in ev('roomBody.innerText')
        click('#roomSkip')
        ev('window.denyGrab=false;window.delayGrab=true')
        click('#homeMemo')
        click('#recordIntro')
        page.wait_for_function("!!window.giveIt")
        click('#roomSkip')
        ev("window.giveIt();window.delayGrab=false")
        page.wait_for_function("captures.length===3&&captures.every(s=>!s.active)")
        click('#homeMemo')
        click('#recordIntro')
        page.wait_for_function("captures.length===4&&captures[3].active")
        click('#roomHome')
        phase('launch')
        assert ev("captures.every(s=>!s.active)")
        resume('morning')
        ok('permission denied, late permission and Home release all tracks')
        click('#deskHint')
        page.wait_for_function("!studio.moving && document.body.dataset.stage==='mail'")
        gap=ev("""()=>{let v=new THREE.Vector3();studio.futurePhone.getWorldPosition(v);
                    return {distance:v.distanceTo(studio.camera.position),z:studio.futurePhone.position.z,x:studio.futurePhone.position.x}}""")
        assert gap['distance']>.59 and gap['z']<.1 and gap['x']<-.27,gap
        pic('phone')
        ok("handset held forward, clear of the player's torso: "+str(gap))
        click('depart')
        phase('desk')
        assert page.locator('#drawer .team').count()==2
        pic('teams')
        click('team:M')
        phase('play')
        assert state()['id']=='M01'
        press('t')
        pic('clock')
        press('Escape')
        jump('M04')
        pic('choice')
        click('#companion')
        ask('A 和 C 有什么区别？','C：')
        ask('权属是啥？','东西归谁')
        pic('guide')
        home()
        resume('play')
        assert state()['id']=='M04'
        click('#clockBand')
        home(clock=True)
        resume('play')
        click('#tips')
        home()
        resume('play')
        click('#historyButton')
        home()
        resume('play')
        ok('one timeline, contextual questions and Home from clock, chat, help and history')
        jump('M05')
        click('pick:A')
        click('pulse:0:2')
        press('5')
        btn('[name=extra]').fill('保留这个底稿')
        click('#leave')
        phase('roam')
        assert ev('walker.active&&!walker.guiding&&walker.area==="lobby"')
        assert state()['draft']['keys']==['A'] and state()['draft']['extra']=='保留这个底稿'
        pic('office')
        click('#zones [data-zone="2"]')
        assert ev("walker.area==='harbor'&&!walker.guiding")
        pic('street')
        initial=ev("walker.pose.z")
        page.keyboard.down('w')
        page.wait_for_function("z=>walker.pose.z<z-.12",arg=initial)
        page.keyboard.up('w')
        click('#companion')
        page.get_by_role('button',name='回办公室',exact=True).click()
        assert ev("walker.active&&walker.area==='lobby'&&!walker.guiding")
        press('2')
        assert ev("walker.area==='harbor'")
        home()
        pose=state()['pose']
        resume('roam')
        assert ev('walker.pose.x')==pose['x'] and ev('walker.pose.z')==pose['z']
        press('g')
        phase('shift')
        assert btn('[name=extra]').input_value()=='保留这个底稿'
        assert state()['id']=='M05' and state()['draft']['keys']==['A']
        jump('M07')
        click('undo-time')
        assert state()['id']=='M05' and btn('[name=extra]').input_value()=='保留这个底稿'
        ok('WASD, instant street and office, resume exact pose, document and checked draft')
        jump('night')
        phase('night')
        click('#deskHint')
        phase('reflect')
        first='#drawer details[open] textarea'
        btn(first).fill('明早回电')
        click('#leave')
        phase('roam')
        assert ev("walker.area==='study'")
        click('#zones [data-zone="3"]')
        assert ev("walker.area==='lobby'")
        click('#leave')
        assert btn(first).input_value()=='明早回电'
        press('g')
        phase('roam')
        press('g')
        phase('shift')
        click('journal')
        page.wait_for_selector('#post[data-view=movie]')
        home()
        resume('journal')
        click('letter')
        page.wait_for_selector('#post[data-view=letter]')
        assert '小南' in ev('postSheet.innerText')
        assert ev('!captures.some(s=>s.active)')
        pic('letter')
        home()
        resume('journal')
        press('Home')
        phase('launch')
        resume('journal')
        ok('night call, wrap-up, film, letter and keyboard Home')
        jump('desk')
        click('team:L')
        jump('L06')
        assert state()['id']=='L06'
        click('#tips')
        click('#leave')
        phase('roam')
        assert ev('walker.active&&!logbook.open')
        click('#leave')
        assert state()['id']=='L06'
        jump('night')
        click('#deskHint')
        phase('reflect')
        press('g')
        assert ev('walker.active')
        jump('L08')
        assert not ev('walker.active') and state()['id']=='L08'
        ok('court, walking from help, night and jumping out of free movement')
        home()
        click('#playNow')
        click('memo')
        click('#memoType')
        btn('#memoWords').fill('我叫明明，我喜欢画画。')
        click('#memoSend')
        assert '画画' in ev('roomBody.innerText')
        btn('#memoWords').fill('我想试试法律科技。')
        click('#memoSend')
        click('#roomBuild')
        assert btn('[data-room-field=interest]').input_value()=='画画'
        assert btn('[data-room-field=goal]').input_value()=='法律科技'
        click('#roomBack')
        click('#roomPlay')
        phase('morning')
        assert not ev("sessionStorage.getItem('orbi.intro.v3')")
        ok('two typed turns, career plan and direct start without a profile')
        save(dest/'checks.json',dict(device=device(page),passed=tests,capture=blob,errors=errors))
    except BaseException:
        print('failed scene:',ev('({...document.body.dataset})'),errors,flush=True)
        snap(page,dest,'failure')
        raise


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--entry',default='index.html')
    cli.add_argument('--name',default='freedom')
    cli.add_argument('--channel',choices=['msedge','chrome'],default='chrome')
    cli.add_argument('--size',default='1280x720')
    opt=cli.parse_args()
    assert opt.name.isidentifier()
    width,height=map(int,opt.size.split('x'))
    with sync_playwright() as pw:
        br=pw.chromium.launch(channel=opt.channel,headless=True,args=[
            '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        try:
            p=br.new_page(viewport=dict(width=width,height=height),reduced_motion='reduce')
            run(p,Path(opt.entry).resolve().as_uri(),Path('.qa-local/letters')/opt.name)
        finally:
            br.close()
