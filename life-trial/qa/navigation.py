"""Exercise actual right-click, mini-map and interruption; validate plans against the live barriers."""
from desktop import *

def test(p,base,w,src):
 dest=Path('.qa-local/nav' if src else 'qa/shots/nav-'+str(w))
 p.goto(base+('index.html' if src else 'PLAY.html'))
 start(p,False)
 def check(test):
  assert p.evaluate(test),(test,p.evaluate("({area:walker.area,pose:walker.pose,toast:document.querySelector('#toast').textContent})"))
 def done():p.wait_for_function('!walker.guiding',timeout=17000);p.wait_for_timeout(272)
 def click(x,z,mini=True,move=0):
  px,py=p.evaluate("""([x,z,mini])=>{
    if(mini){
     const s=document.querySelector('#map svg'),a=s.createSVGPoint();
     a.x=x;a.y=z;const m=a.matrixTransform(s.getScreenCTM());return [m.x,m.y]
    }
    const q=new THREE.Vector3(x,.014,z).project(studio.camera);return [(q.x+1)*innerWidth*.5,(1-q.y)*innerHeight*.5]
   }""",[x,z,mini])
  assert 0<=px<w and 0<py<p.viewport_size['height'],(px,py)
  if move:
   p.mouse.move(px,py);p.mouse.down();p.mouse.move(px+move,py+move,steps=5);p.mouse.up()
  else:p.mouse.click(px,py,button='left' if mini else 'right')
 p.wait_for_timeout(338)
 p.mouse.click(int(w*.5),int(p.viewport_size['height']*.35),button='right')
 check('!walker.guiding && walker.pose.z>10')
 click(6.8,-2,True,22);check('!walker.guiding')
 click(0,4.7,False)
 check("walker.guiding && document.querySelector('#routeTrace').hasAttribute('points')")
 snap(p,dest,'01-marker',361)
 done();check('Math.abs(walker.pose.z-4.7)<.09')
 click(6.7,-2.1)
 p.wait_for_timeout(271);p.keyboard.press('a')
 check('!walker.guiding')
 click(-6.8,-2.2);done();check("walker.area==='study'&&walker.nearby==='home'")
 click(6.7,-2.1)
 snap(p,dest,'02-crossing',2370)
 done();check("walker.area==='lobby'&&walker.nearby==='sit'")
 click(0,-11);done();check("walker.nearby==='pier'")
 click(-.4,-4);done();check("Math.abs(walker.pose.z+4)<.24 && Math.abs(walker.pose.x+.4)<.24")
 check("!document.querySelector('#routeTrace').hasAttribute('points')")
 print('PASS native pointer ground, sky rejection, mini-map drag rejection, route cancellation, room and pier paths',flush=True)
 # Verify arbitrary paths, not just the four pre-authored centres. The doors are allowed to open.
 result=p.evaluate("""()=>{
  const f=makeFootpaths(studio.barriers,studio.doors);
  const sites=[[-6.84,-2.375],[0,8.77],[6.84,-1.117],[0,-11.48],[-8.83,-.6],[8.86,-3.83],[0,-2.8],[.3,1.17],[-6.12,.28],[6.08,.23],[-12,4],[12,3]];
  let tested=0,segments=0,impossible=0,cross=0,examples=[],seed=49269;
  const sample=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  while(sites.length<130){
   const x=(sample()-.5)*30.84,z=sample()*25.16-13.77;
   if(f.can(x,z,false))sites.push([x,z])
  }
  for(let i=0;i<sites.length;i++){
   const [a,b]=sites[i];
   if(!f.can(a,b,false))continue;
   for(let j=0;j<6;j++){
    const [c,d]=sites[j<4?j:Math.floor(sample()*sites.length)];
    if(!f.can(c,d,false))continue;
    const path=f.plan(a,b,c,d);
    tested++;
    if(!path.length){impossible++;if(examples.length<8)examples.push([a,b,c,d,'unreachable']);continue}
    let x=a,z=b;
    for(const [u,v] of path){
     if(!f.clear(x,z,u,v)){
      cross++;if(examples.length<8)examples.push([x,z,u,v,'collision'])
     }
     x=u;z=v;segments++
    }
   }
  }
  return {tested,segments,impossible,cross,examples}
 }""")
 print(result,flush=True)
 if not src:save('qa/metrics/navigation-'+str(w)+'.json',result)
 assert result['tested']>=715 and not result['cross'] and not result['impossible']
if __name__=='__main__':
 width=int(sys.argv[1]) if len(sys.argv)>1 else 1440
 with desktop(size=(width,{1280:720,1440:900,1920:1080}[width])) as (p,base):
  try:test(p,base,width,'src' in sys.argv)
  except Exception:
   snap(p,'.qa-local','failure-nav');raise
