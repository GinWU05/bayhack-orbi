"""Sample render-time world-space clearances. Not used for frame-time benchmarks."""
from desktop import *
with desktop() as (p,base):
 p.set_default_timeout(15000)
 p.goto(base+'index.html');start(p)
 p.click('#skip');accept_offer(p,'material');act(p,'table');p.wait_for_timeout(810)
 p.evaluate("""()=>{
  const r=studio.renderer,original=r.render.bind(r),v=new THREE.Vector3();
  window.bad=[];window.frames=0;window.mins={};window.peakY=0;
  r.render=(scene,camera)=>{
   original(scene,camera);frames++;peakY=Math.max(peakY,camera.position.y);
   const parts={};
   for(const [k,a] of Object.entries(studio.targets)){
    const box=new THREE.Box3().setFromObject(a.g);
    parts[k]=box;
    const ground=k==='client'||(k==='report'&&a.g.position.x>.78)?.76:.766;
    const near=camera.position.distanceTo(box.clampPoint(camera.position,v));
    const low=box.min.y-ground;
    mins[k]=[Math.min(mins[k]?.[0]??1,near),Math.min(mins[k]?.[1]??1,low)];
    if(low<-.0001||near<.05)bad.push([frames,k,near,low])
   }
  };
 }""")
 key=p.keyboard.press
 for k in '1234514325':
  key(k);p.wait_for_timeout(783)
  if k=='1':snap(p,'.qa-local','client-check',10)
 key('2');p.wait_for_timeout(900)
 act(p,'compare');act(p,'pair-contract');snap(p,'.qa-local','dual-check',850)
 key('Escape');key('Escape');p.wait_for_timeout(730)
 for k in '321445224113544321151354432155':
  key(k);p.wait_for_timeout(42)
 for _ in range(4):
  key('2');p.wait_for_timeout(145);act(p,'compare');act(p,'pair-contract');p.wait_for_timeout(316);key('4');p.wait_for_timeout(162)
 key('Escape');p.wait_for_timeout(890)
 data=p.evaluate("""()=>({frames,mins,peakY,violations:bad.length,examples:bad.slice(0,12),mode:studio.mode,
  resting:Object.values(studio.targets).every(a=>a.g.position.distanceTo(a.home)<1e-7),
  leaves:studio.scene.getObjectByName('Turning_page')?.name||null})""")
 print(data,flush=True)
 save('qa/metrics/clearance.json',data)
 assert data['peakY']<=1.827 and not data['violations'] and data['resting'] and data['leaves'] is None and data['mode']=='work'
