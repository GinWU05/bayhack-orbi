"""Attribute the triangles actually submitted from the game's own cameras, including instances."""
import sys
from artcheck import VIEWS, ROOT, save, sync_playwright
from collections import Counter
views=sys.argv[2:] or ['F_Bay','turn','G_Office','seated','pier','study','reverse']
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,channel='chrome')
    p=b.new_page(viewport={'width':1440,'height':900},offline=True,reduced_motion='reduce')
    p.on('pageerror',lambda e:print(e))
    p.goto((ROOT/'index.html').as_uri())
    p.wait_for_function("window.studio && studio.renderer.info.render.calls>0")
    data={}
    for k in views:
        v=p.evaluate("""pose=>{
            const [eye,aim,f]=pose, offset=studio.room.position;
            const local=a=>new THREE.Vector3(...a).sub(offset).toArray();
            studio.presets.photo=[local(eye),local(aim),f,0];studio.go('photo',true);
            const rows=[];
            const undo=[];
            studio.scene.traverse(o=>{
               if(!o.isMesh)return;
               const orig=o.onBeforeRender;
               o.onBeforeRender=function (...args){
                orig.apply(this,args);
                const g=o.geometry;
                const n=Math.min(g.drawRange.count,g.index?.count||g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
                const path=[o.name];let a=o.parent;while(a){if(a.name)path.unshift(a.name);a=a.parent}
                rows.push({path:path.join('/'),name:o.name,triangles:n,material:args[4].type,shadow:o.castShadow})
               };
               undo.push(()=>o.onBeforeRender=orig)
            });
            studio.render();
            undo.forEach(fn=>fn());
            return rows
        }""",VIEWS[k])
        data[k]=v
        sums=Counter()
        for q in v:sums[q['name']]+=q['triangles']
        print(k,len(v),sum(sums.values()),sums.most_common(14),flush=True)
    save('qa/metrics/draw-'+sys.argv[1]+'.json',data)
    b.close()
