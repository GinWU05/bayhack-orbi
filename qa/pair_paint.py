"""Observe the actual composited desktop window, separating opening movement from MP4 events."""
import argparse,base64
from desktop import desktop,save,readback,Path,ROOT
from pair_perf import PROBE

# Use the decoded colour samples on the mascot only. This does not save an edited screen.
MOTION="""async frames=>{
 let prev=null;const series=[];
 for(const [ts,frame] of frames){
   const bytes=Uint8Array.fromBase64(frame);
   const i=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
   const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
   const context=c.getContext('2d',{willReadFrequently:true});context.drawImage(i,0,0);i.close();
   const b=context.getImageData(.15*c.width,.655*c.height,.25*c.width,.31*c.height).data;
   let diff=0,energy=0;
   for(let p=0;p<b.length;p+=4){
     if(prev)diff+=Math.abs(b[p+1]-prev[p+1]);
     energy+=b[p]-b[p+2]
   }
   const val=energy*4/b.length;
   series.push({t:ts,colour:+val.toFixed(1),delta:prev?+(diff*4/b.length).toFixed(2):0});
   prev=b;
 }
 return series
}"""

def trial(p,mode,dest):
    with_delay=mode=='delayed'
    p.evaluate(f"""()=>{{sessionStorage.setItem('qaHoldReel','{int(with_delay)}')}}""")
    stream=[]
    session=p.context.new_cdp_session(p)
    def receive(e):
        session.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
        if 'timestamp' in e['metadata']:stream.append((e['metadata']['timestamp'],e['data']))
    session.on('Page.screencastFrame',receive)
    session.send('Page.startScreencast',dict(format='jpeg',quality=92,maxWidth=840,maxHeight=525,everyNthFrame=1))
    p.reload(wait_until='commit')
    p.wait_for_function("window.probe?.events.playing && document.querySelector('video.standby')?.currentTime>.45")
    session.send('Page.stopScreencast')
    session.remove_listener('Page.screencastFrame',receive)
    p.wait_for_timeout(160)
    session.detach()
    state=p.evaluate("""()=>({origin:performance.timeOrigin,events:probe.events,
        paint:performance.getEntriesByType('paint').map(x=>Math.round(x.startTime)),
        media:probe.frames.slice(0,3),picture:document.getElementById('entryPoster').currentSrc.slice(0,22)})""")
    t0=state['origin']
    seq=[(round(timestamp*1000-t0),data) for timestamp,data in sorted(stream) if timestamp*1000>=t0]
    frames=p.evaluate(MOTION,seq)
    for i,f in enumerate(frames):
        if i>=16:break
        fn=dest/(mode+'-'+str(i).zfill(2)+'.jpg')
        fn.write_bytes(base64.b64decode(seq[i][1]))
        readback(fn)
    assert not p.locator('#entryPreview').count() and p.locator('video.standby').count()==1
    t_video=state['events']['loadeddata'][0]
    state['motion']=frames
    # Ignore any prior page and its blank transition. Measure consecutive game pictures only.
    valid=[b for a,b in zip(frames,frames[1:]) if min(a['colour'],b['colour'])>35 and a['t']>=state['paint'][-1]-22 and b['t']<t_video and .4<b['delta']<28]
    state['preVideoMotion']=[v['t'] for v in valid]
    print(mode, state['picture'], 'paint',state['paint'],'loaded',round(t_video), 'pre-video movement',state['preVideoMotion'],flush=True)
    state['firstAfterPaint']=valid[0]['t']-state['paint'][-1] if valid else None
    return state
if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('name')
    a.add_argument('--entry',default='PLAY.html')
    a.add_argument('--channel',choices=('chrome','msedge'),default='chrome')
    args=a.parse_args();assert args.name.isidentifier()
    folder=ROOT/'.qa-local/pair-1219'/args.name
    folder.mkdir(exist_ok=True,parents=True)
    entry=Path(args.entry).resolve().as_uri()
    with desktop(args.channel) as (page,_):
        page.add_init_script('('+PROBE+')()')
        page.add_init_script("""(()=>{if(sessionStorage.getItem('qaHoldReel')==='1'){
          const cfg=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');
          Object.defineProperty(HTMLMediaElement.prototype,'src',{...cfg,set(value){
            if(!this.classList.contains('standby'))return cfg.set.call(this,value);
            const held=()=>{
              if(performance.getEntriesByName('first-contentful-paint').length) {
                setTimeout(()=>cfg.set.call(this,value),850)
              }else requestAnimationFrame(held)
            };
            held()
          }})
        }})()""")
        page.goto(entry)
        page.wait_for_function("document.querySelector('video.standby')?.currentTime>.25")
        samples={mode:trial(page,mode,folder) for mode in ('delayed','normal','repeat')}
        save(folder/'motion.json',samples)
        assert any(samples[k]['preVideoMotion'] for k in ('normal','repeat'))
        # Even with a deliberately slow decoder, the character keeps moving.
        early=samples['delayed']['preVideoMotion']
        assert len(early)>=4 and early[-1]-early[0]>400
        page.emulate_media(reduced_motion='reduce')
        page.evaluate("sessionStorage.removeItem('qaHoldReel')")
        page.reload(wait_until='domcontentloaded')
        assert not page.locator('#entryPreview').count()
        assert page.evaluate("entryGate.reduced() && !document.querySelector('video.standby')")
        print('PASS actual moving poster while MP4 is held back, no second video player.')
