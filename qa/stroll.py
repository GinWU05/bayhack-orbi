"""Hold real keys across both doorways, return to a draft, interrupt a route and check the footprint."""
from desktop import *
from playwright.sync_api import expect
def test(p,base,w,source):
 dest=Path('.qa-local/free' if source else 'qa/shots/free-'+str(w))
 key=p.keyboard.press;down=p.keyboard.down;up=p.keyboard.up;wait=p.wait_for_timeout
 def photo(name,t=240):snap(p,dest,name,t)
 def check(expr):assert p.evaluate(expr),(expr,p.evaluate("({phase:document.body.dataset.phase,area:walker.area,near:walker.nearby,pos:walker.pose})"))
 def walk(button,until):
  down(button)
  p.wait_for_function(until,timeout=4500)
  up(button);wait(342)
 def button(name):p.get_by_role('button',name=name,exact=True).click()
 p.goto(base+('index.html' if source else 'PLAY.html'))
 p.wait_for_function("window.studio && studio.renderer.info.render.calls>0")
 p.click('#freeStart');p.wait_for_function('walker.active')
 p.click('#companion');button('我的信息');button('填写称呼')
 # Explicit local answers only: markup must appear as literal text.
 p.fill('#sayText','小余<img src=x>')
 key('Enter');button('我的信息');button('填写年级/阶段')
 p.fill('#sayText','准备实习');key('Enter')
 assert not p.locator('#history img').count()
 button('直接探索')
 check("walker.active && !walker.guiding")
 # Drag, return and arrow-key tilt. No pointer look at rest.
 p.mouse.move(862,207);p.mouse.down();p.mouse.move(1120,281,steps=10)
 check("walker.pose.yaw>1")
 p.mouse.move(862,207,steps=8);p.mouse.up();check("Math.abs(walker.pose.yaw)<.001")
 walk('ArrowDown','walker.pose.pitch<-.088')
 p.evaluate("""()=>{
  const field=makeFootpaths(studio.barriers,studio.doors),c=studio.camera,pre=c.position.clone();
  const rr=studio.renderer,render=rr.render.bind(rr);
  window.entries=0;
  addEventListener('trial:game',e=>{if(e.detail.type==='scene.enter')entries++});
  window.audit={moving:0,positions:0,across:0,first:0,maxStep:0,gap:100,issues:[],thresholds:[],zone:walker.area};
  let old=false,prev=walker.pose.z;
  rr.render=(scene,camera)=>{
   const moving=walker.active&&!studio.moving;
   if(moving){
    const q=walker.pose,z=q.z,x=q.x;
    audit.positions++;
    if(!field.can(x,z))audit.issues.push([x,z]);
    if(old){
     const diff=c.position.distanceTo(pre);
     audit.maxStep=Math.max(audit.maxStep,diff);
     if(diff>.0001)audit.moving++;
     if((prev-.235)*(z-.235)<=0&&prev!==z&&Math.abs(Math.abs(x)-6.84)<1.07){
      const d=studio.doors[x<0?0:1];
      audit.gap=Math.min(audit.gap,d.offset*1.061-Math.abs(x-d.x));
      audit.across++
     }
    }
    if(audit.zone!==walker.area){
     audit.thresholds.push([audit.zone,walker.area,+(x.toFixed(2)),+(z.toFixed(2))]);
     audit.zone=walker.area
    }
    prev=z
   }
   old=moving;pre.copy(c.position);return render(scene,camera);
  };
 }""")
 down('Shift');walk('w','walker.pose.z<3.46');up('Shift')
 check('walker.pose.z>2.26 && walker.pose.z<3.5')
 walk('d','walker.pose.x>6.6')
 check("Math.abs(walker.pose.x-6.84)<.28")
 photo('01-outside')
 down('w');p.wait_for_function("walker.pose.z<1.36")
 key('c');up('w')
 paused=p.evaluate('[walker.pose.x,walker.pose.z]')
 wait(428);check("!document.querySelector('#conversation').hidden")
 assert paused==p.evaluate('[walker.pose.x,walker.pose.z]')
 button('我的信息')
 assert '小余<img src=x>' in p.inner_text('#history') and '准备实习' in p.inner_text('#history')
 button('清空记录与信息')
 assert '小余' not in p.inner_text('#history')
 key('Escape');photo('02-door',650)
 walk('w',"walker.area==='lobby' && walker.pose.z<-.598")
 check("walker.nearby==='sit' && studio.room.visible")
 # Misclick or a drag that returns to its starting point must not interact.
 p.mouse.click(w*.53,77)
 p.mouse.move(w*.46,403);p.mouse.down();p.mouse.move(w*.46+76,402);p.mouse.move(w*.46,403);p.mouse.up()
 check('walker.active')
 down('w');wait(990);up('w');wait(180)
 check('walker.pose.z>-1.633 && walker.pose.z<-1.44')
 photo('03-desk-stop')
 key('e');p.wait_for_selector('[data-a=table]');act(p,'table');wait(840)
 key('5');p.wait_for_selector('#memo')
 p.fill('#memo','离开再回来 · WASD ')
 p.locator('#memo').press('End');p.keyboard.type('wasd')
 check("document.body.dataset.phase==='report'")
 p.click('#companion');wait(500);key('Escape')
 check("document.querySelector('#memo').value.endsWith('wasd')")
 key('Escape');wait(736)
 old=p.evaluate('[walker.pose.x,walker.pose.z]')
 p.click('#leave');wait(820)
 assert old==p.evaluate('[walker.pose.x,walker.pose.z]')
 key('e');wait(812);key('5');check("document.querySelector('#memo').value.endsWith('wasd')")
 # Walking while not editing takes back control in the middle of a camera move.
 p.locator('#leave').focus()
 walk('a','walker.pose.x<4.98')
 check('walker.active')
 walk('w','walker.pose.z<-3.59')
 photo('04-window-side')
 p.mouse.move(180,320);p.mouse.down();p.mouse.move(863,294,steps=26);p.mouse.up()
 photo('05-exit-view')
 key('1');wait(250);down('s');wait(160);up('s');wait(270)
 check("!walker.guiding && walker.active")
 guide(p,1)
 photo('06-study')
 key('e');wait(910);p.click('#skip');act(p,'accept');p.wait_for_function('walker.guiding')
 wait(868);key('c');wait(331);key('Escape');wait(190)
 check('walker.guiding')
 key('a');wait(400);check('walker.active && !walker.guiding && entries===1')
 guide(p,4)
 check("document.body.dataset.phase==='roam' && !studio.room.visible && !studio.home.visible")
 key('e');wait(577)
 assert '望见' in p.inner_text('#history')
 key('Escape');photo('07-pier',880)
 key('3');wait(310);key('2');wait(400);key('1');wait(485);key('Escape')
 check("!walker.guiding && walker.active")
 guide(p,3)
 key('e');wait(897);key('5');check("document.querySelector('#memo').value.endsWith('wasd')")
 check('entries===1')
 data=p.evaluate('audit')
 print(data,flush=True)
 assert data['maxStep']<.32 and data['across']>=5 and data['gap']>.229 and not data['issues']
 if not source:save('qa/metrics/walk-'+str(w)+'.json',data)
 print('PASS keyboard, camera, real doorway crossing, input capture, route interruption, reusable context, preserved memo',w)
if __name__=='__main__':
 width=int(sys.argv[1]) if len(sys.argv)>1 else 1440
 with desktop(size=(width,{1280:720,1440:900,1920:1080}[width])) as (p,base):
  try:test(p,base,width,'src' in sys.argv)
  except Exception:
   print('Failure',p.evaluate("({phase:document.body.dataset.phase,pose:walker.pose,near:walker.nearby,area:walker.area,guide:walker.guiding,feedback:document.querySelector('#toast').textContent})"))
   snap(p,'.qa-local','failure-walk');raise
