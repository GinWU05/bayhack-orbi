"""Exercise the delivered desktop title and native loop, using actual browser events."""
import argparse, base64, hashlib, statistics
from desktop import desktop, ROOT, device, snap, save, Path, accept_offer

TEMP=Path('.qa-local/start-screen')
REPORT=Path('qa/title')
WATCH="""(()=>{
  const w=window.titleProbe={events:[],wraps:[],frames:[],errors:[],made:0,revoked:0};
  for(const event of ['loadedmetadata','loadeddata','playing','seeking','seeked','ended','error','pause']){
    document.addEventListener(event,e=>{
      const v=e.target;
      if(!v.matches?.('video.standby'))return;
      w.events.push([event,performance.now(),v.currentTime]);
      if(event==='error'||event==='ended')w.errors.push(event);
      if(event==='loadedmetadata'&&!w.original){
        w.original=v;
        let last;
        function sample(now,m){
          if(w.stop)return;
          if(last && m.mediaTime<last[1]-8)w.wraps.push([last[1],m.mediaTime,now-last[0]]);
          last=[now,m.mediaTime,m.presentedFrames];
          if(w.idle)w.frames.push(last);
          v.requestVideoFrameCallback(sample)
        }
        v.requestVideoFrameCallback(sample)
      }
    },true);
  }
  const owned=new Set(),make=URL.createObjectURL,release=URL.revokeObjectURL;
  URL.createObjectURL=function(stream){
    const src=make.call(this,stream);
    if(stream.type==='video/mp4'){owned.add(src);w.made++}
    return src
  };
  URL.revokeObjectURL=function(src){
    if(owned.delete(src))w.revoked++;
    return release.call(this,src)
  }
})()"""

def check_media():
    """Compare the four packaged sources, not browser-decoded pixels."""
    data=(ROOT/'index.html').read_bytes()
    assets={}
    for name,prefix,end in (
        ('cinema/V01.mp4',b'<script id="standbyBytes" type="application/octet-stream">',b'</script>'),
        ('cinema/V01-cover.jpg',b'<img id="entryPoster" src="data:image/jpeg;base64,',b'"'),
        ('title/wordmark.png',b'<h1><img src="data:image/png;base64,',b'"'),
        ('title/start.png',b'<span class="playArt"><img src="data:image/png;base64,',b'"')):
        start=data.index(prefix)+len(prefix)
        raw=base64.b64decode(data[start:data.index(end,start)],validate=True)
        assert raw==(ROOT/'art/orbi'/name).read_bytes(),name
        assets[name]=dict(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest())
    print('PASS byte-identical embedded media',assets,flush=True)
    return assets

def frame(p):
    return p.evaluate("""()=>{const v=titleProbe.original,q=v.getVideoPlaybackQuality();
      return {ms:performance.now(),time:v.currentTime,draw:studio.renderer.info.render.frame,
              decoded:q.totalVideoFrames,dropped:q.droppedVideoFrames}
    }""")

def menu(p,resume=False):
    p.wait_for_function("cinema.status.visible==='V01' && document.querySelector('video.standby').currentTime>.14")
    assert p.is_visible('#continueStart')==resume
    assert p.get_by_role('button',name='开始体验',exact=True).count()==1
    assert p.evaluate("""()=>{
      const v=document.querySelector('video.standby'),poster=document.getElementById('entryPoster');
      const css=getComputedStyle(v);
      return !v.paused && v.muted && v.loop && v.readyState>=2 && v.playbackRate===1 &&
        v.videoWidth===1344 && v.videoHeight===768 && Math.abs(v.duration-12.25)<.02 &&
        document.querySelectorAll('video').length===1 && css.opacity==='1' &&
        css.objectFit==='cover' && css.objectPosition===getComputedStyle(poster).objectPosition &&
        !document.querySelector('#standbyBytes,#loading,#loadNote,.cookieRoll') &&
        [...document.querySelectorAll('#launch img')].every(e=>e.naturalWidth===2172 && e.naturalHeight===724)
    }""")

def measure(p):
    data=p.evaluate("""()=>{
      const b=sel=>document.querySelector(sel).getBoundingClientRect();
      const boxes=['#mast','#playNow','.shortcuts','#utilities','#continueStart'].map(b).filter(x=>x.width);
      let overlaps=[];
      boxes.forEach((a,i)=>boxes.slice(i+1).forEach((b,j)=>{
        if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)overlaps.push([i,i+1+j])
      }));
      return {size:[innerWidth,innerHeight],overlaps,boxes:boxes.map(b=>[b.x,b.y,b.right,b.bottom]),
        outside:boxes.some(b=>b.x<0||b.y<0||b.right>innerWidth||b.bottom>innerHeight)}
    }""")
    w,h=data['size']
    x,y,r,b=data['boxes'][1]
    assert x>.62*w and y>.73*h and r<.99*w and b<.99*h,data
    assert not data['overlaps'] and not data['outside'],data
    return data

def exercise(p,base,channel,assets):
    edge=channel=='msedge'
    errors=[];requests=[]
    p.on('console',lambda msg:errors.append(msg.text[:300]) if msg.type=='error' else None)
    p.on('request',lambda r:requests.append(r.url[:260]) if not r.url.startswith(('blob:','data:')) else None)
    p.set_default_timeout(55000)
    p.add_init_script(WATCH)
    p.goto(base+'index.html',wait_until='domcontentloaded')
    p.wait_for_function("!!window.cinema && cinema.status.where==='title'")
    if edge:
        assert p.is_visible('#entryPoster') and not p.locator('video').count()
        assert p.get_attribute('#still','aria-pressed')=='true'
        p.click('#still')
    menu(p)
    cfg=dict(device=device(p),entry='index.html',sha256=hashlib.sha256((ROOT/'index.html').read_bytes()).hexdigest(),
             systemReduce=edge,assets=assets,windows=[measure(p)])
    assert p.evaluate("titleProbe.original===document.querySelector('video') && titleProbe.made===1")
    cfg['timings']=p.evaluate("""()=>({paints:performance.getEntriesByType('paint').map(x=>[x.name,x.startTime]),
                        events:titleProbe.events,atReady:titleProbe.original.currentTime})""")
    print('Desktop ready',cfg['timings'],flush=True)
    folder=TEMP/channel
    if not edge:
        p.wait_for_timeout(580)
        before=frame(p)
        p.evaluate("titleProbe.idle=true")
        p.wait_for_function("titleProbe.wraps.length>=2 && titleProbe.frames.length>300",timeout=43000)
        p.evaluate("titleProbe.idle=false;titleProbe.stop=true")
        after=frame(p)
        wraps,frames=p.evaluate("[titleProbe.wraps,titleProbe.frames]")
        dt=(after['ms']-before['ms'])*.001
        gaps=sorted(b[0]-a[0] for a,b in zip(frames,frames[1:]))
        cfg['playback']=dict(wraps=wraps,fromFrame=before,toFrame=after,
            sampleCount=len(frames),elapsedSec=round(dt,3),nativeFps=round((frames[-1][2]-frames[0][2])*1000/(frames[-1][0]-frames[0][0]),2),
            medianMs=round(statistics.median(gaps),2),p95Ms=round(gaps[int(.95*len(gaps))],2),
            largestMs=round(max(gaps),2),sceneDraws=after['draw']-before['draw'],dropped=after['dropped']-before['dropped'])
        print('Native loop',cfg['playback'],flush=True)
        assert cfg['playback']['sceneDraws']==0
        assert all(a>11.5 and b<.5 for a,b,t in wraps)
        assert p.evaluate('titleProbe.original===document.querySelector("video") && !titleProbe.errors.length && !cinema.status.failed.length')
        snap(p,REPORT/'shots','welcome',45)
        p.wait_for_function('titleProbe.original.currentTime>8.2')
        snap(p,folder,'passing-tram',0)
    p.click('#still')
    p.wait_for_function("titleProbe.original.paused && cinema.status.paused")
    t=frame(p)['time']
    p.wait_for_timeout(360)
    assert abs(frame(p)['time']-t)<.01 and t>.12
    p.click('#mute')
    assert p.get_attribute('#mute','aria-pressed')=='true'
    p.click('#still')
    p.wait_for_function("!titleProbe.original.paused && !cinema.status.paused")
    assert p.evaluate("titleProbe.original===document.querySelector('video') && titleProbe.made===1 && titleProbe.original.muted")
    now=frame(p)['time']
    assert (now-t+12.25)%12.25<2,(now,t)
    cfg['pausedAt']=t;cfg['resumedAt']=now
    p.click('#mute')
    assert p.get_attribute('#mute','aria-pressed')=='false'
    if not edge:
        for w,h in ((2560,1080),(1024,768),(1280,720),(1920,1080)):
            p.set_viewport_size(dict(width=w,height=h))
            p.evaluate("titleProbe.original.currentTime=.1")
            p.wait_for_function('!titleProbe.original.seeking && titleProbe.original.currentTime>.18')
            cfg['windows'].append(measure(p))
            if w in (2560,1024):snap(p,folder,str(w),90)
        p.hover('#playNow')
        snap(p,folder,'hover',245)
    else:snap(p,folder,'motion-restored')
    button=p.locator('#playNow')
    if edge:
        button.focus();p.keyboard.press('Enter')
    else:button.click()
    p.wait_for_function("['entry','story'].includes(cinema.status.where)")
    snap(p,folder,'ripple',110)
    p.wait_for_function('cinema.status.time>.2')
    assert p.evaluate("titleProbe.original.paused && !titleProbe.original.isConnected && titleProbe.revoked===1 && document.querySelectorAll('video').length===0")
    p.keyboard.press('Escape')
    p.wait_for_function("walker.active && cinema.status.transfers===1 && document.body.dataset.phase==='roam'")
    assert p.evaluate('document.querySelectorAll("#pet").length===1 && !walker.guiding')
    if not edge:
        p.set_viewport_size(dict(width=1440,height=900))
        p.keyboard.down('w');p.wait_for_timeout(395);p.keyboard.up('w')
        p.wait_for_timeout(150)
        pose=p.evaluate('[walker.pose.x,walker.pose.z]')
        p.click('#returnBay');menu(p,True)
        cfg['windows'].append(measure(p))
        snap(p,REPORT/'shots','return',300)
        p.click('#continueStart')
        p.wait_for_function('walker.active && cinema.status.transfers===2')
        restored=p.evaluate('[walker.pose.x,walker.pose.z]')
        assert max(abs(a-b) for a,b in zip(pose,restored))<.08,(pose,restored)
        cfg['resume']=[pose,restored]
        p.click('#returnBay');menu(p,True)
        p.click('#jobsStart')
        p.wait_for_function("document.body.dataset.phase==='jobs' && !studio.moving")
        assert p.evaluate("cinema.status.transfers===3 && !document.querySelector('video')")
        snap(p,folder,'offer',170)
        accept_offer(p,'person')
        p.wait_for_function("document.body.dataset.phase==='brief' && !studio.moving")
        snap(p,folder,'law-firm',150)
    else:
        p.click('#returnBay');menu(p,True)
        p.click('#freeStart')
        p.wait_for_function('walker.active && cinema.status.transfers===2')
    cfg['result']=p.evaluate("""()=>({phase:document.body.dataset.phase,urls:[titleProbe.made,titleProbe.revoked],
        events:titleProbe.events,mediaErrors:titleProbe.errors,transfers:cinema.status.transfers})""")
    cfg.update(errors=errors,localRequests=requests)
    assert cfg['result']['urls']==[cfg['result']['transfers']]*2 and not cfg['result']['mediaErrors']
    assert requests==[base+'index.html'] and not errors,(requests,errors)
    save(REPORT/'metrics'/(channel+'.json'),cfg)
    print('PASS',channel,'standby, controls, transfer, return, native URL cleanup',cfg['result']['urls'],flush=True)

def background():
    """Real page lifecycle, not a synthetic visibility event or test animation."""
    with desktop(size=(1440,900),http=True,history_cache=True) as (p,base):
        p.set_default_timeout(38000)
        p.goto(base+'source-preview')
        p.wait_for_function("!!window.cinema")
        menu(p)
        p.evaluate("""()=>{
          window.idlePlayer=document.querySelector('video.standby');
          window.trace=[];window.cached=false;
          for(const e of ['visibilitychange','freeze','resume','pagehide','pageshow']){
            addEventListener(e,event=>{
              if(e==='pageshow')window.cached=event.persisted;
              trace.push([e,document.visibilityState,idlePlayer.paused,idlePlayer.currentTime])
            },true)
          }
        }""")
        p.goto(base+'lifecycle-away')
        p.wait_for_timeout(950)
        p.go_back(wait_until='commit')
        p.wait_for_function("window.cached && !document.hidden && !idlePlayer.paused")
        trace=p.evaluate('trace')
        hidden=next(i for i in trace if i[2])
        visible=next(i for i in trace if i[0] in ('resume','pageshow'))
        assert abs(hidden[3]-visible[3])<.15,trace
        p.wait_for_function("initial=>idlePlayer.currentTime>initial+.15 || idlePlayer.currentTime<initial-.5",arg=visible[3])
        assert p.evaluate("idlePlayer===document.querySelector('video')")
        print('title history cache',trace,flush=True)
        # Drop an invalid local take. No project file is changed, and a broken
        # decoder must not trap the player behind a dead button or retry loop.
        p.evaluate("""()=>{
           const d=new DataTransfer();
           d.items.add(new File(['bad local preview'],'V01.mp4',{type:'video/mp4'}));
           document.getElementById('launch').dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))
        }""")
        p.wait_for_function("cinema.status.causes.V01==='decode'")
        assert p.is_visible('#entryPoster') and not p.locator('video').count()
        snap(p,TEMP/'source','fallback',140)
        p.click('#playNow')
        p.wait_for_function("cinema.status.time>.2")
        p.keyboard.press('Escape')
        p.wait_for_function("walker.active && cinema.status.transfers===1")
        p.click('#returnBay')
        p.wait_for_function("cinema.status.where==='title'")
        p.wait_for_timeout(350)
        assert p.is_visible('#entryPoster') and not p.locator('video').count()
        p.click('#freeStart')
        p.wait_for_function("walker.active && cinema.status.transfers===2")
        save(REPORT/'metrics/source.json',dict(device=device(p),lifecycle=trace,reused=True,
            badPreview='explicit synthetic decode failure',poster=True,retries=0,transfers=2))
        print('PASS source V01 pauses in actual history cache, resumes the same clip; bad local drop falls back without retry',flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('channel',choices=['chrome','msedge','source'],default='chrome',nargs='?')
    opt=ap.parse_args()
    if opt.channel=='source':
        background();raise SystemExit(0)
    assets=check_media()
    with desktop(channel=opt.channel,size=(1366,768) if opt.channel=='msedge' else (1600,900),reduced=opt.channel=='msedge') as (p,base):
        try:exercise(p,base,opt.channel,assets)
        except Exception:
            print('failure',p.evaluate('({status:window.cinema?.status,phase:document.body.dataset.phase,events:titleProbe.events})'))
            snap(p,TEMP/opt.channel,'failure')
            raise
