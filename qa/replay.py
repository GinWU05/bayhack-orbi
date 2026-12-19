"""Self-contained file, repeated intro disposal, context restoration and one handoff per entry."""
import hashlib, argparse, subprocess, sys
from desktop import ROOT, desktop, readback, snap, save, device
from opening import seek
BASE=ROOT/'.qa-local/replay'
def stage(compare):
    base=BASE/'isolated'
    base.mkdir(parents=True,exist_ok=True)
    path=base/'index.html'
    cmd=[sys.executable,'-B','tools/standalone.py',str(path)]
    check=subprocess.run(cmd,capture_output=True)
    print('build',cmd,'exit',check.returncode,check.stdout.decode('utf8','replace'),check.stderr.decode('utf8','replace'))
    check.check_returncode()
    readback(path)
    assert list(base.iterdir())==[path]
    if compare:
        assert path.read_bytes()==(ROOT/'index.html').read_bytes(),'Non-reproducible build or stale index.html'
    return path

def check(p,path,restore):
    urls=[];errors=[]
    p.on('request',lambda r: urls.append(r.url) if not r.url.startswith(('blob:','data:')) else None)
    p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    p.goto(path.as_uri())
    p.wait_for_function("!!window.cinema && cinema.status.where==='title'",timeout=75000)
    assert p.evaluate("ORBI_FILES.present.every(id=>id==='V01')")
    if p.evaluate("ORBI_FILES.present.includes('V01')"):
        p.wait_for_function("cinema.status.visible==='V01' && document.querySelector('video').loop")
    p.evaluate("""()=>{
      window.firstCamera=studio.camera;window.firstScene=studio.scene;
      window.gameNotifications=[];addEventListener('trial:game',e=>gameNotifications.push(e.detail.type))
    }""")
    def shadow():
        # Sample two small pavement patches on opposite sides of the house shadow.
        # These are WebGL pixels, not the UI, loading poster or a saved PNG.
        return p.evaluate("""()=>{
          studio.render();
          // The native title intentionally does not draw the town underneath.
          if(cinema.status.where==='title')studio.renderer.render(studio.scene,studio.camera);
          const gl=studio.renderer.getContext(),samples=new Uint8Array(8*6*4);
          function patch(x){
            gl.readPixels(x,gl.drawingBufferHeight-481,8,6,gl.RGBA,gl.UNSIGNED_BYTE,samples);
            let sum=0;
            for(let i=0;i<samples.length;i+=4)sum+=samples[i]*.3+samples[i+1]*.6+samples[i+2]*.1;
            return Math.round(sum/48)
          }
          return [patch(595),patch(658)]
        }""")
    original_light=shadow()
    metrics=[]
    report=dict(device=device(p),sha256=hashlib.sha256(path.read_bytes()).hexdigest(),count=metrics)
    for n in range(5):
        if n:
            p.click('#returnBay')
            p.wait_for_function("document.body.dataset.phase==='launch' && cinema.status.where==='title'")
            assert p.is_visible('#continueStart')
        p.locator('#playNow').click(position={'x':21,'y':23})
        p.wait_for_function('cinema.status.time>.15',timeout=20000)
        p.click('#pauseFilm')
        seek(p,12.8)
        if n==0 and restore:
            snap(p,BASE,'before-restore')
            # Only the test canvas is lost. Do not touch any browser or driver flags.
            available=p.evaluate("""()=>{
              const canvas=studio.renderer.domElement;
              const ext=studio.renderer.getContext().getExtension('WEBGL_lose_context');
              if(!ext)return false;
              window.contextProbe={ext,restored:0,lost:0};
              canvas.addEventListener('webglcontextlost',()=>contextProbe.lost++,{once:true});
              canvas.addEventListener('webglcontextrestored',()=>contextProbe.restored++,{once:true});
              ext.loseContext(); return true
            }""")
            if not available:raise RuntimeError('WEBGL_lose_context not supported')
            p.wait_for_function("contextProbe.lost===1")
            p.wait_for_timeout(450)
            p.evaluate("contextProbe.ext.restoreContext()")
            p.wait_for_function("contextProbe.restored===1 && !studio.renderer.getContext().isContextLost()",timeout=30000)
            p.wait_for_function('studio.renderer.info.render.calls>0')
            p.wait_for_timeout(620)
            snap(p,BASE,'after-restore')
            r=p.evaluate('({lost:contextProbe.lost,restored:contextProbe.restored,time:cinema.status.time,paused:cinema.status.paused})')
            assert r['paused'] and abs(r['time']-12.8)<.06,r
            report['loss']=r
        seek(p,21.75)
        assert p.evaluate('cinema.status.letters>24')
        seek(p,37.93)
        if n==0:snap(p,BASE,'bay')
        # Repeated skip in the same event stack must not produce a second handoff.
        if n%2:p.keyboard.press('Escape')
        else:p.evaluate("()=>{let b=document.querySelector('#skipFilm');b.click();b.click()}")
        p.wait_for_function("walker.active && cinema.status.where==='off'")
        p.wait_for_timeout(330)
        m=p.evaluate("""()=>{
          const r=studio.renderer.info;
          return {camera:studio.camera===firstCamera,scene:studio.scene===firstScene,
             transfers:cinema.status.transfers,programs:r.programs.length,geometry:r.memory.geometries,
             textures:r.memory.textures,actors:document.querySelectorAll('#pet').length,video:document.querySelectorAll('video').length,
             midnight:!!studio.scene.getObjectByName('Midnight_insert'),calls:r.render.calls,triangles:r.render.triangles}
        }""")
        print('transfer',n+1,m,flush=True)
        assert m['transfers']==n+1 and m['camera'] and m['scene'] and not m['midnight'] and m['actors']==1 and m['video']==0 and m['calls']>0
        assert not p.evaluate('gameNotifications.includes("scene.enter")||gameNotifications.includes("call.request")')
        metrics.append(m)
    for k in ('programs','geometry','textures'):
        assert len({x[k] for x in metrics[1:]})==1,(k,metrics)
    assert not errors,errors
    assert len(urls)==1 and urls[0].endswith('/index.html'),urls
    # Inspect the first live camera after the interrupted and uninterrupted paths.
    p.add_style_tag(content='body > :not(#stage):not(script){visibility:hidden!important}')
    p.emulate_media(reduced_motion='reduce')
    p.evaluate('studio.render()')
    snap(p,BASE,'street-'+('restored' if restore else 'baseline'),120)
    final_light=shadow()
    print('house cast shadow: shaded vs open, initial',original_light,'after replay',final_light)
    report['lighting']={'initial':original_light,'final':final_light}
    assert original_light[1]-original_light[0]>15
    assert max(abs(a-b) for a,b in zip(original_light,final_light))<6,'sunlight did not recover'
    report['localRequests']=len(urls)
    save('qa/metrics/replay'+('' if restore else '-baseline')+'.json',report)
    print('PASS isolated single file, 5 transfers, one scene, no accumulation, context recovery:',report.get('loss'))
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--preview',action='store_true')
    ap.add_argument('--skip-restore',action='store_true')
    args=ap.parse_args()
    path=stage(not args.preview)
    with desktop(size=(1280,720)) as (p,base):
        try:check(p,path,not args.skip_restore)
        except Exception:
            snap(p,BASE,'failure')
            raise
