"""Chrome frame pacing under real keyboard walking, not a screenshot or a synthetic time loop."""
from desktop import *
def report(series):
 a=sorted(series)
 if not a:return {'n':0}
 def p(v):return round(a[math.ceil(v*len(a))-1],3)
 return dict(n=len(a),mean=round(statistics.mean(a),3),hz=round(1000/statistics.mean(a),2) if statistics.mean(a) else None,
             median=round(statistics.median(a),3),p95=p(.95),p99=p(.99),maximum=p(1),over25=sum(v>25 for v in a),over33=sum(v>33.4 for v in a),over50=sum(v>50 for v in a))
def run(p,base,width,label):
 t=time.perf_counter()
 p.goto(base+'index.html')
 p.wait_for_function("window.studio && studio.renderer.info.render.calls>0")
 cold=(time.perf_counter()-t)*1000
 data={'device':device(p),'method':'file offline. rAF timestamps, main scene draw starts (no compositing passes) and Orbi command-to-next-draw; no screenshots, DPR=1. renderer info does not include driver buffers. Heap as exposed by performance.memory. Long frames >33.4 ms, over-budget >25.','entryMs':round(cold,1),'street':stats(p)}
 p.evaluate("""()=>{
  const r=studio.renderer,orig=r.render.bind(r);
  let begin=0;
  const frame=new Float64Array(10000),stamp=new Float64Array(10000),render=new Float64Array(10000),region=new Array(10000);
  let count=0;
  r.render=(sc,cam)=>{
   // Do not count the phone, type and water passes as extra movement frames.
   if(sc!==studio.scene)return orig(sc,cam);
   const t=performance.now(),i=count++;
   stamp[i]=t;region[i]=studio.mode;
   orig(sc,cam);render[i]=performance.now()-t
  };
  let n=0;
  function measure(t){frame[n++]=t;requestAnimationFrame(measure)}
  requestAnimationFrame(measure);
  window.sliceProfile=()=>{
   const intervals=[],cpu=[],ms=[],events=[];
   for(let i=1;i<count;i++){
    const value=+(stamp[i]-stamp[i-1]).toFixed(2);ms.push(value);
    cpu.push(+render[i].toFixed(2));
    if(value>33.4&&events.length<20)events.push([i,region[i-1],region[i],value,cpu.at(-1)])
   }
   for(let i=1;i<n;i++)intervals.push(+(frame[i]-frame[i-1]).toFixed(2));
   n=count=0;
   const m=orbi.stats;
   const buf=m.cpuMs.slice(0,Math.min(m.frames,600)),switches=m.switchMs.slice(0,Math.min(m.switchCount,128));
   const heap=performance.memory?.usedJSHeapSize||null;
   m.frames=m.switchCount=0;
   return {intervals,ms,cpu,events,rigDraw:[...buf],reactionMs:[...switches],heap}
  }
 }""")
 def grab(name):
  stream=p.evaluate('sliceProfile()')
  rec={k:report(v) for k,v in stream.items() if k in ('intervals','ms','cpu','rigDraw','reactionMs')}
  rec.update(heap=stream['heap'],samples=stream['events'],info=stats(p))
  data[name]=rec
  print(name,rec['intervals'],'render starts',rec['ms'].get('p95'),'CPU',rec['cpu'].get('p95'),'long examples',rec['samples'][:3],flush=True)
 def quiet():p.wait_for_timeout(300);p.evaluate('sliceProfile()')
 p.wait_for_timeout(650);p.click('#playNow');p.wait_for_timeout(1750)
 p.click('#skipFilm');p.wait_for_function('walker.active && !walker.guiding')
 p.wait_for_timeout(620);grab('greeting')
 guide(p,1);guide(p,3);guide(p,4);grab('firstWalk')
 guide(p,2);quiet()
 guide(p,1);guide(p,3);guide(p,4);grab('warmWalk')
 p.keyboard.press('2');p.wait_for_function('!walker.guiding', timeout=16000);quiet()
 p.keyboard.down('w');p.keyboard.down('Shift')
 p.wait_for_function('walker.pose.z< -10')
 p.keyboard.up('w');p.keyboard.up('Shift')
 grab('straight')
 p.keyboard.press('c')
 p.get_by_role('button',name='动一动',exact=True).click()
 quiet()
 for n in range(4):
  for k in ('挥手','换装','跳一下','思考','换装'):
   p.get_by_role('button',name=k,exact=True).click()
   p.wait_for_timeout(162)
 p.wait_for_timeout(640)
 grab('interrupt')
 data['allocation']=p.evaluate("""()=>({heapLimit:performance.memory?.jsHeapSizeLimit,heapUsed:performance.memory?.usedJSHeapSize,
  maxDispatch:orbi.stats.commandMaxMs,actionCount:orbi.controller.switches,mesh:orbi.controller.mesh.xy.length/2})""")
 print('Summary',width,cold,data['device']['device'],data['interrupt']['rigDraw'],data['interrupt']['reactionMs'],data['allocation'],flush=True)
 save('qa/metrics/'+label+'-walk-chrome-'+str(width)+'.json',data)
if __name__=='__main__':
 for width in map(int,sys.argv[2:] or (1440,)):
  with desktop(size=(width,{1280:720,1440:900,1920:1080}[width])) as (p,base):
   run(p,base,width,sys.argv[1])
