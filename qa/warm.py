"""Profile *only* the cold entry/replay. This instrumented run is not an FPS test."""
import argparse
from desktop import desktop,save,device
parser=argparse.ArgumentParser()
parser.add_argument('label')
parser.add_argument('--entry',default='index.html')
parser.add_argument('--delay',default=650,type=int)
opt=parser.parse_args()
with desktop(size=(1920,1080)) as (p,base):
    p.add_init_script("""(()=>{
      const mark=performance.now.bind(performance),rows=window.rows=[];
      window.stamp=(name,when=mark())=>rows.push([name,Math.round(when),+(mark()-when).toFixed(2)]);
      function timed(ref,key,after,all=false){
        const original=ref[key];
        if(!original)return;
        ref[key]=function(...args){
          const t=mark();
          const value=original.apply(this,args),dt=mark()-t;
          if(dt>4||all)stamp(key+(key==='render'?' '+(args[0]?.name||args[0]?.children[0]?.name||'scene'):'')+(key==='setRenderTarget'&&args[0]?' rt':''),t);
          if(after)after(value);return value
        }
      }
      for(const k of ['linkProgram','compileShader','getProgramParameter','getShaderParameter','getActiveAttrib','getUniformLocation','getActiveUniform','getError','getParameter','texImage2D','texSubImage2D','bindFramebuffer','useProgram','drawArrays','drawElements','renderbufferStorageMultisample','blitFramebuffer','clear']){
          timed(WebGL2RenderingContext.prototype,k)
      }
      if(window.AudioContext)timed(AudioContext.prototype,'resume');
      timed(CanvasRenderingContext2D.prototype,'fillText');
      timed(CanvasRenderingContext2D.prototype,'strokeText');
      window.instrument=()=>{
        for(const k of ['render','setRenderTarget','compile','compileAsync','clear','initTexture'])timed(studio.renderer,k);
        for(const k of ['createLetterRiver','createLateDesk','chime'])timed(window,k,null,true);
        timed(window,'createTide',v=>{
          for(const k of ['draw','build','click','warm','release'])timed(v,k)
        },true)
      };
      addEventListener('click',e=>stamp('click '+e.target.id),true);
      let last=0,mode='pre';
      const tick=t=>{
        const next=window.cinema?.status.where||'pre';
        if(mark()-last>31||next!==mode)stamp(mode+' -> '+next,last);
        last=mark();mode=next;requestAnimationFrame(tick)
      };
      requestAnimationFrame(tick)
    })()""")
    p.goto(base+opt.entry);p.wait_for_function('!!window.cinema',timeout=45000)
    p.evaluate("instrument()")
    for i in (0,1):
        p.wait_for_timeout(opt.delay)
        p.click('#playNow')
        p.wait_for_function("cinema.status.time>1.6",timeout=35000)
        p.click('#skipFilm')
        p.wait_for_function("walker.active")
        if i==0:p.click('#returnBay')
    logs=p.evaluate('rows')
    print([r for r in logs if r[2]>18 or 'click' in r[0] or 'create' in r[0]],flush=True)
    save('qa/metrics/start-'+opt.label+'.json',dict(device=device(p),entry=opt.entry,msToClick=opt.delay,tasks=logs))
