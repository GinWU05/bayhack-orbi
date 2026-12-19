"""Hold Three itself at the local server, then exercise the real cold-start controls."""
import base64
from desktop import desktop, Path, save, readback, audit_path

DEST=audit_path('qa/shots/art/loading')

def cold(p,base):
    held=[];errors=[];requests=[]
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.on('response',lambda r:errors.append((r.url,r.status)) if r.status>=400 else None)
    p.on('request',lambda r:requests.append(r.url) if r.url.lower().endswith('.mp4') else None)
    p.route('**/vendor/three.min.js',lambda r:held.append(r))
    p.goto(base+'source-preview',wait_until='commit')
    p.wait_for_function("window.entryGate && document.querySelector('#playNow')")
    p.wait_for_function("document.getElementById('entryPoster').naturalWidth>0")
    assert len(held)==1 and p.evaluate('!window.THREE && !window.studio')
    assert p.is_visible('#playNow') and p.is_enabled('#playNow')
    # document.fonts.ready cannot resolve before the deliberately held script
    # finishes parsing. Capture the already painted compositor frame directly.
    cdp=p.context.new_cdp_session(p)
    def paint(name,selector=None):
        opts={'format':'png','fromSurface':True}
        if selector:
            box=p.locator(selector).bounding_box()
            opts['clip']=dict(**box,scale=1)
        data=cdp.send('Page.captureScreenshot',opts)
        DEST.mkdir(parents=True,exist_ok=True)
        dest=DEST/(name+'.png')
        dest.write_bytes(base64.b64decode(data['data']));readback(dest)
    paint('before-three')
    p.wait_for_function("document.querySelector('video.standby')?.currentTime>.16")
    p.evaluate("window.earlyMovie=document.querySelector('video.standby')")
    report=p.evaluate("""()=>({
      standby: [earlyMovie.currentTime,earlyMovie.muted,earlyMovie.loop],
      animations: document.getAnimations().map(a=>a.animationName),
      canvases: document.querySelectorAll('canvas').length,
      overlays: document.querySelectorAll('#loading,.cookieRoll,#loadNote').length,
      hasTitle:document.getElementById('launch').getBoundingClientRect().width>0
    })""")
    assert report['overlays']==report['canvases']==0 and report['hasTitle'],report
    assert 'nibble' not in report['animations']
    assert report['standby'][1:]==[True,True]
    assert not p.is_visible('#startupError')
    # When the brand text has settled the menu still works with Three held.
    # This delay belongs only to the test, not to the application.
    p.wait_for_timeout(1700)
    paint('menu')
    p.uncheck('#voiceOpt')  # Test the static preview without a backend.
    p.locator('#mute').focus()
    p.keyboard.press('Enter')
    assert p.inner_text('#mute')=='开声音'
    p.locator('#still').focus()
    p.keyboard.press('Enter')
    assert p.get_attribute('#still','aria-pressed')=='true'
    assert p.evaluate("earlyMovie.paused && earlyMovie.currentTime>0")
    p.keyboard.press('Enter')
    p.wait_for_function("!earlyMovie.paused && earlyMovie===document.querySelector('video')")
    chosen=[]
    for selector in ('#freeStart','#jobsStart'):
        p.locator(selector).focus()
        p.keyboard.press('Enter')
        picked=p.locator('#launch [data-chosen]')
        assert picked.count()==1 and picked.get_attribute('id')==selector[1:]
        chosen.append(picked.get_attribute('id'))
    b=p.locator('#playNow')
    box=b.bounding_box()
    b.focus()
    p.keyboard.press('Enter')
    assert not p.locator('#loading,.cookieRoll,#loadNote').count()
    assert not p.is_visible('#startupError') and p.is_visible('#launch')
    assert not p.evaluate('window.studio')
    picked=p.locator('#launch [data-chosen]')
    chosen.append(picked.get_attribute('id'))
    assert chosen==['freeStart','jobsStart','playNow']
    p.wait_for_timeout(70);paint('queued');cdp.detach()
    held.pop().continue_()
    p.wait_for_function("window.cinema && cinema.status.where==='story' || document.body.classList.contains('unavailable')",timeout=60000)
    assert not errors,errors
    p.wait_for_function("cinema.status.time>0")
    origin=p.evaluate("cinema.status.origin")
    expected=[(box['x']+box['width']/2)/p.viewport_size['width'],1-(box['y']+box['height']/2)/p.viewport_size['height']]
    assert max(abs(x-y) for x,y in zip(origin,expected))<.003,(origin,expected)
    assert not p.locator('#loading,.cookieRoll,#loadNote').count() and not p.is_visible('#entryPoster')
    assert p.inner_text('#mute')=='开声音' and p.get_attribute('#mute','aria-pressed')=='true'
    assert p.get_attribute('#still','aria-pressed')=='false'
    p.keyboard.press('Escape')
    p.wait_for_function("walker.active && cinema.status.transfers===1")
    assert p.evaluate("document.querySelectorAll('#pet').length===1 && !walker.guiding")
    assert not errors and set(requests)=={base+'art/orbi/cinema/V01.mp4'},(errors,requests)
    assert p.evaluate("!earlyMovie.isConnected && earlyMovie.paused && !document.querySelector('video')")
    save('qa/metrics/loading.json',dict(**report,earlySelections=chosen,origin=origin,expected=expected,media=requests,errors=errors))
    print('PASS no loader DOM or canvas, cold mute/reduce controls, last of three keyboard entries before Three, one handoff, only V01 before Three; no story requests',flush=True)

if __name__=='__main__':
    with desktop(size=(1440,900),http=True) as (p,base):
        cold(p,base)
