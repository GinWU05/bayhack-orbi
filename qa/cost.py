"""Local diagnostic only: find fill/vertex cost at identical poses. Never report probes as game FPS."""
from desktop import desktop, save,device,stats
from artcheck import measure,VIEWS
import argparse,statistics
ap=argparse.ArgumentParser()
ap.add_argument('label')
ap.add_argument('views',nargs='*')
args=ap.parse_args()
with desktop(size=(1920,1080)) as (p,base):
    p.goto(base+'index.html')
    p.wait_for_function("window.cinema && window.studio",timeout=65000)
    p.click('#freeStart')
    p.wait_for_function("walker.active")
    p.wait_for_timeout(850)
    diag=dict(device=device(p),measures={},method='Diagnostic only: full drawing buffer, then different visibility masks on the same browser and pose. Warm for 15, observe for 86 rAFs. No screenshots.')
    for name in args.views or ['F_Bay','G_Office']:
        p.evaluate("""pose=>{
            const [eye,aim,f]=pose,offset=studio.room.position;
            const local=a=>new THREE.Vector3(...a).sub(offset).toArray();
            walker.leave();
            studio.presets.photo=[local(eye),local(aim),f,0];studio.go('photo',true);
            studio.render()
        }""",VIEWS[name])
        p.wait_for_timeout(520)
        diag['measures'][name]=case={}
        for test in ['base','scissor','far','flora','panes','ground','fixed','full']:
            stats1=p.evaluate("""part=>new Promise(resolve=>{
              const r=studio.renderer,base=r.render,scene=studio.scene;
              let n=0,objects=0,sceneGroups=0;
              const list=[];
              scene.traverse(o=>{
                objects++;if(o.isGroup)sceneGroups++;
                if(o.isMesh&&(
                   part==='far'&&(/headlands|Across_the_bay|Weather_/.test(o.name))||
                   part==='flora'&&(o.isInstancedMesh||/Boughs/.test(o.name))||
                   part==='panes'&&o.material.transparent||
                   part==='ground'&&(o.name==='Bay_water'||o.material.aoMap)
                ))list.push(o)
              });
              const cpu=[],raf=[],calls=[],triangles=[],start=[],hide=[];
              if(part==='scissor'){r.setScissorTest(true);r.setScissor(0,0,24,24)}
              r.render=function(s,c){
                if(s!==scene)return base.call(this,s,c);
                for(const o of list)if(o.visible){hide.push(o);o.visible=false}
                s.matrixWorldAutoUpdate=part!=='fixed';
                const t=performance.now();base.call(this,s,c);
                if(n>15){
                 cpu.push(performance.now()-t);start.push(t);
                 calls.push(r.info.render.calls);triangles.push(r.info.render.triangles)
                }
                for(const o of hide)o.visible=true;
                hide.length=0;s.matrixWorldAutoUpdate=true
              }
              function tick(t){
                if(++n>15)raf.push(t);
                if(n<101){studio.wake();requestAnimationFrame(tick);return}
                r.render=base;r.setScissorTest(false);
                const delta=a=>a.slice(1).map((t,i)=>t-a[i]);
                resolve({objects,sceneGroups,hidden:list.length,calls,triangles,cpu,raf:delta(raf),start:delta(start)});
                studio.wake()
              }
              requestAnimationFrame(tick)
            })""",test)
            row={k:measure(v) if isinstance(v,list) else v for k,v in stats1.items()}
            case[test]=row
            print(name,test,'rAF',row['raf']['mean'],'start',row['start']['mean'],'cpu',row['cpu']['mean'],'calls',row['calls']['p50'],'tris',row['triangles']['p50'],flush=True)
    save('qa/metrics/cost-'+args.label+'.json',diag)
