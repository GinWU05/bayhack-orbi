"""Time the real local entry without injecting any waits into the game. Development probe, not FPS."""
import argparse
from desktop import desktop,save,device
ap=argparse.ArgumentParser()
ap.add_argument('name')
ap.add_argument('--driver',action='store_true')
ap.add_argument('--entry',default='PLAY.html',choices=('PLAY.html','index.html'))
opt=ap.parse_args()
with desktop(size=(1440,900)) as (p,base):
    p.add_init_script("""(()=>{
      const stamp=()=>Math.round(performance.now()*10)/10,events=[],frames=[],tasks=[];
      window.startup={events,frames,tasks};
      const record=(type,t)=>events.push([type,t,+(stamp()-t).toFixed(1)]);
      if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
        new PerformanceObserver(list=>list.getEntries().forEach(e=>tasks.push([+e.startTime.toFixed(1),e.duration]))).observe({type:'longtask'});
      }
      function tick(t){
        frames.push([+t.toFixed(1),stamp()]);
        if(!window.cinema)requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick);
      function hook(obj,name,label=name){
        const fn=obj[name];
        if(!fn)return;
        obj[name]=function(...args){
          const t=stamp(),r=fn.apply(this,args);
          if(name==='warm'||stamp()-t>.79)record(label,t);
          if(r instanceof Promise)r.then(()=>record(label+' settled',t));
          return r
        }
      }
      for(const name of ['buildStudio','makeCraft','furnishOffice','makeDawn','createOfferPhone','buildHarbor','buildShore','growPromenade','buildArcade','buildGardenLane','furnishHome','batchStatic','bindVisitor','createBayGestures','dressDesk','directStudio','createCinema','createTide','createLateDesk','createLetterRiver']){
        let fn;
        Object.defineProperty(window,name,{configurable:true,get:()=>fn,set:f=>{
          fn=function(...args){
            const t=stamp();
            if(name==='directStudio'){
              const r=args[0].renderer;
              for(const k of ['initTexture','compile','compileAsync','render'])hook(r,k)
            }
            const r=f(...args);
            if(name==='createTide')hook(r,'warm');
            if(stamp()-t>1||name!=='batchStatic')record(name==='batchStatic'?name+' '+args[1].name:name,t);
            if(r instanceof Promise)r.then(()=>record(name+' settled',t));
            return r
          }
        }})
      }
    })()""")
    if opt.driver:
        p.add_init_script("""(()=>{
          const gl=window.WebGL2RenderingContext?.prototype;
          if(!gl)return;
          const driver=window.driver={},programs=new WeakMap();
          window.firstQueries=[];
          for(const key of ['createProgram','linkProgram','compileShader','shaderSource',
            'getProgramParameter','getShaderParameter','getActiveAttrib','getAttribLocation','getActiveUniform',
            'getUniformLocation','getProgramInfoLog','getShaderInfoLog','getParameter','getExtension',
            'texImage2D','texSubImage2D','generateMipmap','texStorage2D','createTexture',
            'useProgram','bufferData','bufferSubData','drawElements','drawArrays','createBuffer',
            'bindTexture','bindFramebuffer','clear','clearColor','pixelStorei','clientWaitSync']){
            const call=gl[key],m=driver[key]={calls:0,total:0,peak:0,late:[]};
            if(!call)continue;
            gl[key]=function(...args){
              const t=performance.now(),r=call.apply(this,args),d=performance.now()-t;
              if(key==='linkProgram')programs.set(args[0],+t.toFixed(1));
              if(key==='getProgramInfoLog'&&(firstQueries.length<3||d>10))firstQueries.push([programs.get(args[0]),+t.toFixed(1),+d.toFixed(1)]);
              m.calls++;m.total+=d;m.peak=Math.max(m.peak,d);
              if(d>6)m.late.push([+(t.toFixed(1)),+d.toFixed(1)]);
              return r;
            }
          }
        })()""")
    p.goto(base+opt.entry)
    p.wait_for_function("window.cinema && cinema.status.where==='title'",timeout=45000)
    p.wait_for_timeout(250)
    result=p.evaluate("""()=>({...startup,driver:window.driver,queries:window.firstQueries,paint:performance.getEntriesByType('paint').map(e=>[e.name,e.startTime]),
      ready:startup.frames.at(-1),start:performance.getEntriesByType('navigation')[0].toJSON()})""")
    result.update(device=device(p),entry=opt.entry)
    save('qa/metrics/boot-'+opt.name+'.json',result)
    if opt.driver:
        print('GL',sorted([(round(v['total'],1),k,v['calls'],round(v['peak'],1),v['late'][:3]) for k,v in result['driver'].items()],reverse=True)[:12])
    print('paint:',result['paint'],'ready:',result['ready'],'tasks:',result['tasks'][:25])
    print([(n,t,d) for n,t,d in result['events'] if d>=20])
