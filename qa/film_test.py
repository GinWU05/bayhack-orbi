"""Offline 42-second delivery checks, with and without *synthetic* motion charts.
Charts live only under .qa-local; the standby file can play but is never modified.
"""
import argparse, math, statistics, subprocess, sys
from desktop import ROOT, Path, desktop, device, save, readback, snap
from opening import seek
sys.path.insert(0,str(ROOT/'tools'))
import cinema as scan

DUR={'V01':12,'V02':8,'V03':6,'V04a':5,'V04b':5,'V04':10,'V05':12}
MAIN=[k for k in DUR if k!='V04']
TMP=ROOT/'.qa-local/film-tests'
OUT=ROOT/'qa/metrics'
def fixtures():
    TMP.mkdir(parents=True,exist_ok=True)
    def chart(out,src,seconds,filter):
        cmd=['ffmpeg','-loglevel','error','-y','-f','lavfi','-i',src+(':' if '=' in src else '=')+'size=320x180:rate=24',
             '-t',str(seconds),'-vf',filter,'-an','-c:v','libx264','-threads','2','-preset','veryfast',
             '-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',str(out)]
        result=subprocess.run(cmd,capture_output=True,timeout=36)
        print('fixture',cmd,'exit',result.returncode,result.stdout,result.stderr,flush=True)
        result.check_returncode()
        readback(out)
    for i,(k,t) in enumerate(DUR.items()):
        # Deliberately recognisable SMPTE-like moving charts, not story footage.
        chart(TMP/(k+'.mp4'),'testsrc2',t,'drawbox=x=0:y=0:w=320:h=180:c='+
              ('teal','midnightblue','navy','darkcyan','orchid','red','olive')[i]+'@0.68:t=fill')
    folder=TMP/'seam'
    folder.mkdir(exist_ok=True)
    chart(folder/'V04a.mp4','color=c=teal',1,'null')
    chart(folder/'V04b.mp4','color=c=teal',1,"drawbox=x=0:y=0:w=320:h=180:c=gold:t=fill:enable='gte(n,3)'")
    old=scan.MEDIA
    try:
        scan.MEDIA=folder
        lead=scan.seam(('V04a','V04b'))
        assert abs(lead-.125)<1e-5,lead
        assert scan.seam(('V04a',))==0
        print('PASS seam sample: 3 coincident frames at 24 fps',lead,flush=True)
    finally:scan.MEDIA=old

def attach(p,chosen,broken=()):
    p.evaluate("""()=>{
        const el=document.createElement('input');el.id='chart';el.type='file';el.multiple=true;
        el.hidden=true;document.body.append(el)
    }""")
    files=[dict(name=k+'.mp4',mimeType='video/mp4',buffer=b'not a media stream' if k in broken else (TMP/(k+'.mp4')).read_bytes()) for k in chosen]
    p.set_input_files('#chart',files)
    assert p.evaluate("""()=>{
        const el=document.getElementById('chart'),d=new DataTransfer();
        for(const file of el.files)d.items.add(file);
        const event=new DragEvent('drop',{dataTransfer:d,cancelable:true,bubbles:true});
        document.getElementById('launch').dispatchEvent(event);el.remove();
        return event.defaultPrevented
    }""")

def opened(p,base,entry):
    p.goto(base+entry)
    p.wait_for_function("!!window.cinema && cinema.status.where==='title'",timeout=30000)
    assert p.evaluate("cinema.status.where==='title' && !walker.active && document.querySelectorAll('#pet').length===1")
    assert p.evaluate("ORBI_FILES.present.every(id=>id==='V01')"), 'Use this isolated check without live story clips.'
    p.evaluate("""()=>{
        window.auditErrors=[];window.trialEvents=[];
        addEventListener('trial:game',e=>trialEvents.push(e.detail.type));
        window.liveCamera=studio.camera;window.liveBay=studio.scene;window.liveGL=studio.renderer;
        window.changesOfVisibility=[];
        for(const event of ['visibilitychange','freeze','resume'])document.addEventListener(event,()=>{
          const v=document.querySelector('#reels video[style*="opacity: 1"]');
          changesOfVisibility.push([event==='visibilitychange'?document.visibilityState:event,cinema.status.time,v?.currentTime,v?.paused])
        })
    }""")
    return device(p)
def state(p):
    return p.evaluate("""()=>({...cinema.status,active:walker.active,guide:walker.guiding,
     playheads:[...document.querySelectorAll('video')].map(v=>[v.currentTime,v.paused,v.readyState,v.muted,v.style.opacity]),
     tex:studio.renderer.info.memory.textures,geometries:studio.renderer.info.memory.geometries})""")
def check_end(p,n=1):
    p.wait_for_function('walker.active && !walker.guiding',timeout=3500)
    assert p.evaluate("""n=>cinema.status.transfers===n&&cinema.status.where==='off'&&
     !trialEvents.includes('call.request')&&!trialEvents.includes('scene.enter')&&
     !document.querySelector('video') && document.querySelectorAll('#pet').length===1 &&
     document.getElementById('prologue').hidden && !document.querySelector('#loading,.cookieRoll') &&
     studio.camera===liveCamera&&studio.scene===liveBay&&studio.renderer===liveGL &&
     !studio.scene.getObjectByName('Midnight_insert')""",n),state(p)
def observe(p):
    p.evaluate("""()=>{
        const frames=[];window.movieAudit=frames;
        const transition=window.entryAudit=[],programs=window.glPrograms=[];
        const gl=studio.renderer.getContext(),link=gl.linkProgram;
        window.glLinks=[];
        gl.linkProgram=function(...args){
          const s=cinema.status;
          window.glLinks.push([s.where,s.time]);
          return link.apply(this,args)
        };
        let previous;
        const marks=window.mainBlocks=[];
        if(typeof PerformanceObserver==='function'&&PerformanceObserver.supportedEntryTypes.includes('longtask')){
          new PerformanceObserver(xs=>xs.getEntries().forEach(t=>marks.push([t.startTime,t.duration]))).observe({type:'longtask'});
        }
        function poll(stamp){
            const s=cinema.status;
            if(s.where==='off')return;
            const n=studio.renderer.info.programs.length;
            if(!programs.length||programs.at(-1)[2]!==n)programs.push([s.where,s.time,n]);
            if(s.where==='entry'||previous==='entry'){
              transition.push([stamp,s.where,s.time,performance.now()-stamp]);
            }
            previous=s.where;
            if(s.where==='story'){
                const v=Array.from(document.querySelectorAll('#reels video')).find(v=>v.style.opacity==='1');
                frames.push([stamp,s.time,s.id,s.visible,s.letters,s.waiting,v?.currentTime,
                  document.querySelectorAll('#reels video').length,document.querySelectorAll('#pet').length]);
            }
            requestAnimationFrame(poll)
        }
        requestAnimationFrame(poll)
    }""")
def normal(p,base,entry,media):
    hardware=opened(p,base,entry)
    if media:
        attach(p,MAIN)
        p.wait_for_function("cinema.status.visible==='V01' && document.querySelector('video').currentTime>.25")
        assert p.evaluate('document.querySelector("video").muted')
    else:p.wait_for_timeout(620)
    observe(p)
    p.click('#playNow',position={'x':46,'y':23})
    p.wait_for_function("cinema.status.time>.07",timeout=16000)
    p.wait_for_function('walker.active',timeout=78000)
    check_end(p)
    frames=p.evaluate('movieAudit')
    s=state(p)
    print('end',s,flush=True)
    assert frames[0][1]<.4 and frames[-1][1]>41.75 and not s['failed']
    assert max(f[-2] for f in frames)<=3 and all(f[-1]==1 for f in frames)
    steps=[b[1]-a[1] for a,b in zip(frames,frames[1:])]
    assert min(steps)>-1e-8 and max(steps)<.65,(min(steps),max(steps))
    order=list(dict.fromkeys(f[2] for f in frames))
    assert order==MAIN[1:]+['V06'],order
    wall=(frames[-1][0]-frames[0][0])*.001
    shots={}
    def timing(seq):
        q=sorted(seq)
        return dict(n=len(q),p50=round(statistics.median(q),3),p95=round(q[math.ceil(.95*len(q))-1],3),
          max=round(q[-1],3),over50=sum(v>50 for v in q),fps=round(1000/statistics.mean(q),2))
    for k in order:
        f=[row for row in frames if row[2]==k]
        visible=[row for row in f if row[3]==k]
        if media and k!='V06':assert len(visible)>.90*len(f),(k,len(visible),len(f))
        else:assert not visible
        if k in ('V04b','V05'):assert max(row[4] for row in f)>75
        delays=[abs(row[1]-f[0][1]-row[6]) for row in visible]
        shots[k]=dict(fromSec=round(f[0][1],4),endSec=round(f[-1][1],4),realFrames=len(visible),
         maxLetters=max(row[4] for row in f),meanDeltaMediaSec=round(statistics.mean(delays),4) if delays else None,
         clock=timing([b[0]-a[0] for a,b in zip(f,f[1:])]))
    join=[f for f in frames if 18.75<f[1]<19.25]
    assert len(join)>3 and min(f[4] for f in join)>6
    entry_frames,blocks=p.evaluate('[entryAudit,mainBlocks]')
    gaps=[dict(shot=a[2],at=round(a[1],4),gapMs=round(b[0]-a[0],3),step=round(b[1]-a[1],4))
          for a,b in zip(frames,frames[1:]) if b[0]-a[0]>32.]
    transition=timing([b[0]-a[0] for a,b in zip(entry_frames,entry_frames[1:])]) if len(entry_frames)>1 else {}
    print('start gesture',transition,'main > 50 ms',blocks[:12],'story > 32 ms',gaps[:12],flush=True)
    programs,links=p.evaluate('[glPrograms,glLinks]')
    print('GL programs:',programs[:10],'links:',links[:10],flush=True)
    data=dict(transition=transition,programs=programs,links=links,blocks=blocks,gaps=gaps,hardware=hardware,entry=entry,source='synthetic Indexed MP4 charts' if media else 'standby V01, no story clips, procedural intro',
      elapsedSeconds=round(wall,4),clock=timing([b[0]-a[0] for a,b in zip(frames,frames[1:])]),
      maxClockStep=round(max(steps),4),waitFrames=sum(int(f[5]) for f in frames),
      shots=shots,seam=join,status=s)
    print('continuous',data['source'],wall,data['clock'],shots,flush=True)
    save(OUT/('film-'+('charts' if media else 'fallback')+'.json'),data)
    assert 41.05<wall<46,wall
    assert p.is_visible('#welcome')
    p.keyboard.down('w');p.wait_for_timeout(385);p.keyboard.up('w')
    assert p.evaluate('walker.pose.z<10.22 && document.querySelector("#walkHelp").hidden')
    print('PASS unbroken 42 seconds, one handoff, immediate movement',data['source'],flush=True)

def short(p,base,entry):
    opened(p,base,entry)
    attach(p,[k for k in MAIN if k!='V04b']+['V04'])
    p.wait_for_function("cinema.status.visible==='V01' && document.querySelector('video').currentTime>.16")
    snap(p,TMP,'chart-title')
    button=p.locator('#playNow')
    center=button.bounding_box()
    button.focus();p.keyboard.press('Enter')
    origin=state(p)['origin']
    assert abs(origin[0]*p.viewport_size['width']-center['x']-.5*center['width'])<.9
    assert abs((1-origin[1])*p.viewport_size['height']-center['y']-.5*center['height'])<.9
    p.wait_for_timeout(170);snap(p,TMP,'chart-ripple',20)
    # Check a uniformly lit area away from both crests in the actual screenshot.
    image=(TMP/'chart-ripple.png').read_bytes()
    import base64
    color=p.evaluate("""async url=>{
     const im=new Image(); im.src=url;await im.decode();
     const c=document.createElement("canvas").getContext("2d");c.drawImage(im,0,0,64,36);
     return [...c.getImageData(9,18,1,1).data]
    }""",'data:image/png;base64,'+base64.b64encode(image).decode())
    assert color[1]>40 and color[2]>40 and max(color[:3])>74,color
    p.wait_for_function("cinema.status.visible==='V02' && cinema.status.time>.31")
    p.click('#mute')
    assert p.evaluate("[...document.querySelectorAll('video')].find(v=>v.style.opacity==='1').muted")
    p.click('#subSwitch')
    p.wait_for_function('!document.querySelector("#filmLine").textContent')
    p.click('#subSwitch')
    p.wait_for_function('document.querySelector("#filmLine").textContent')
    p.keyboard.press('Space')
    pos=state(p)
    assert pos['paused'] and pos['playheads'][0][1]
    p.wait_for_timeout(615)
    assert abs(state(p)['time']-pos['time'])<.002
    for t,k in ((11,'V03'),(13.2,'V03'),(16.4,'V04a'),(19.5,''),(26,'V05'),(37.1,'')):
        seek(p,t)
        p.wait_for_function("expected=>cinema.status.visible===expected",arg=k)
        current=state(p)
        assert current['paused'] and abs(current['time']-t)<.06
        print('single missing',t,current,flush=True)
        if t==16.4:assert current['letters']<12
        if t==19.5:assert current['id']=='V04b' and current['letters']>20
        if t==13.2:
            for w,h in ((1672,941),(1440,900),(1024,810)):
                p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(200)
                snap(p,TMP,'screen-'+str(w))
                assert state(p)['time']==current['time']
        else:snap(p,TMP,'seek-'+str(t))
    seek(p,12.17)
    p.click('#pauseFilm')
    p.wait_for_function("cinema.status.time>12.31")
    # Headless Chromium's tab switch does not actually hide a test page.
    # Enter the real history cache: pagehide, visibilitychange, freeze and
    # resume are generated by the browser, never by dispatchEvent.
    p.evaluate("""()=>{
        window.cached=false;
        addEventListener('pageshow',e=>window.cached=e.persisted,{once:true})
    }""")
    p.goto(base+'lifecycle-away')
    p.wait_for_timeout(850)
    p.go_back(wait_until='commit',timeout=20000)
    p.wait_for_function('window.cached && !document.hidden && window.changesOfVisibility?.length>=2',timeout=10000)
    changes=p.evaluate('changesOfVisibility')
    states={row[0]:row for row in changes}
    assert 'visible' in states and 'hidden' in states,changes
    print('real page lifecycle',changes,flush=True)
    before,after=('freeze','resume') if 'freeze' in states else ('hidden','visible')
    assert states[before][3] and abs(states[before][1]-states[after][1])<.001,changes
    assert abs(states[before][2]-states[after][2])<.105,changes
    p.wait_for_function('t=>cinema.status.time>t+.15',arg=changes[-1][1])
    print('visibility',changes,flush=True)
    p.keyboard.press('Escape');check_end(p)
    p.click('#returnBay')
    p.wait_for_function("cinema.status.visible==='V01'")
    p.click('#playNow')
    p.wait_for_function("cinema.status.time>.11")
    p.click('#still');check_end(p,2)
    p.click('#returnBay')
    p.click('#playNow');check_end(p,3)
    print('PASS one missing split, full backup rejected, resize, pause, mute, actual background/foreground, Escape, replay, reduced motion',flush=True)

def backup(p,base,entry):
    opened(p,base,entry)
    attach(p,['V04','V02'],['V02'])
    p.click('#playNow')
    p.wait_for_function("cinema.status.failed.includes('V02') && cinema.status.time>.36")
    assert not state(p)['visible']
    p.click('#pauseFilm')
    seek(p,15.98)
    p.wait_for_function("cinema.status.visible==='V04'")
    a=state(p)
    assert a['id']=='V04' and a['letters']==4,a
    snap(p,TMP,'backup')
    seek(p,19.41)
    p.wait_for_function("cinema.status.visible==='V04'")
    b=state(p)
    assert b['id']=='V04' and b['letters']>20
    # A transport stall: intentionally hold video.play without altering the game's timeline.
    p.evaluate("""()=>{const v=document.querySelector('#reels video');v.play=()=>Promise.resolve()}""")
    p.click('#pauseFilm')
    p.wait_for_function('cinema.status.waiting')
    assert not p.locator('#loading,.cookieRoll').count() and p.is_enabled('#skipFilm')
    snap(p,TMP,'hold-frame',0)
    p.wait_for_function("cinema.status.failed.includes('V04') && cinema.status.time>19.64",timeout=4400)
    assert not state(p)['visible']
    p.click('#skipFilm');check_end(p)
    p.click('#returnBay');p.click('#playNow')
    p.wait_for_function("cinema.status.time>.25")
    assert p.locator('video').count()==0
    p.keyboard.press('Escape');check_end(p,2)
    print('PASS invalid decode, backup V04 with 4 glyphs, intentional transport stall, bounded fallback, no retry',flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('parts',nargs='*')
    ap.add_argument('--entry',default='PLAY.html',choices=('PLAY.html','index.html'))
    args=ap.parse_args()
    for name in args.parts or ['fixtures','fallback','charts','short','backup']:
        if name=='fixtures':fixtures();continue
        with desktop(http=name=='short',history_cache=name=='short',size=(1920,1080) if name in ('charts','fallback') else (1440,900)) as (p,base):
            errors=[]
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            try:
                if name in ('fallback','charts'):normal(p,base,args.entry,name=='charts')
                elif name=='short':short(p,base,args.entry)
                elif name=='backup':backup(p,base,args.entry)
                else:ap.error('Unknown test '+name)
                assert not errors,errors
            except Exception:
                print('failure state',state(p),flush=True)
                snap(p,TMP,'fault-'+name);raise
