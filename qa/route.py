"""First-person full route. Python Playwright is only a test dependency."""
from desktop import *
import shutil

def selection(p,k,start,end,text=None,drag=False):
 args=[k,start,end,text]
 p.evaluate("""([k,s,e,value])=>{
 const lines=document.querySelector('[data-list="'+k+'"]').children,begin=lines[s],last=lines[e],r=new Range();
 function at(line,n){
  const tw=document.createTreeWalker(line,NodeFilter.SHOW_TEXT);let t;
  while((t=tw.nextNode())){if(n<=t.length)return [t,n];n-=t.length}
  throw Error('Bad offset')
 }
 if(value){
  const i=begin.textContent.indexOf(value);if(i<0)throw Error('no match');
  r.setStart(...at(begin,i));r.setEnd(...at(begin,i+value.length))
 }else{
  r.setStart(...at(begin,0));r.setEnd(...at(last,last.textContent.length))
 }
 getSelection().removeAllRanges();getSelection().addRange(r)
 }""",args)
 p.wait_for_timeout(60)
 if drag:
  box=p.evaluate("""()=>{const r=getSelection().getRangeAt(0).getClientRects()[0];return [r.x+4,r.y+r.height/2]}""")
  goal=p.locator('[data-drop]').bounding_box()
  p.mouse.move(*box);p.mouse.down();p.wait_for_timeout(290)
  p.mouse.move(goal['x']+80,goal['y']+12,steps=20)
  p.mouse.move(goal['x']+85,goal['y']+11)
  p.mouse.up()

def scene(p,base,width,play=True):
 dest=Path('qa/shots')/str(width)
 def go(a,t=0):
  act(p,a)
  if t:p.wait_for_timeout(t)
 def key(k):p.keyboard.press(k)
 def frame(name,t=850):snap(p,dest,name,t)
 def phase(w):assert p.get_attribute('body','data-phase')==w,w
 def txt():return p.inner_text('#drawer')
 p.set_default_timeout(15000)
 if play:
  clean=ROOT/'.qa-local'/'single'
  clean.mkdir(exist_ok=True,parents=True)
  shutil.copyfile(ROOT/'index.html',clean/'index.html')
  assert (clean/'index.html').read_bytes()==(ROOT/'index.html').read_bytes()
  assert list(clean.iterdir())==[clean/'index.html']
  p.goto((clean/'index.html').as_uri())
 else:p.goto(base+'index.html')
 start(p)
 print(device(p))
 frame('01-window',2600);p.click('#skip');frame('02-offer')
 go('job-1');assert '方向预览' in txt() and not p.query_selector('[data-a=accept]')
 go('job-0');accept_offer(p,'person');p.wait_for_selector('[data-a=begin]')
 frame('03-brief',935);go('table');frame('04-work')
 # Hit actual 3D objects, not labels.
 coords=p.evaluate("""()=>Object.entries(studio.targets).map(([k,o])=>{
  const a=o.anchor.clone().add(studio.room.position).project(studio.camera),x=(a.x+1)*innerWidth/2,y=(1-a.y)*innerHeight/2;
  return [k,x,y,studio.hit(x,y)]
 })""")
 assert len(coords)==5 and all(k==hit and 0<x<width for k,x,y,hit in coords),coords
 def hit(k):
  _,x,y,_=next(o for o in coords if o[0]==k)
  p.mouse.click(x,y)
 hit('client')
 assert '旧邮箱' not in txt()
 go('ask-1');go('ask-1')
 assert txt().count('旧邮箱')==1
 frame('05-client')
 go('view-chat',850)
 selection(p,'chat',1,1,'税前一万',True)
 assert p.locator('mark').all_inner_texts()==['税前一万'],txt()
 frame('06-read',160)
 go('compare');go('pair-contract');frame('07-compare')
 selection(p,'chat',1,1);go('take-chat')
 assert '最终以' in p.inner_text('[data-doc=chat] mark')
 key('Control+z');assert p.inner_text('[data-doc=chat] mark')=='税前一万'
 selection(p,'chat',1,1);go('take-chat')
 selection(p,'contract',1,1);go('take-contract')
 assert '固定工资' in p.inner_text('[data-doc=contract] mark')
 frame('08-marked',230)
 key('Escape');phase('read')
 key('3');p.wait_for_timeout(860)
 go('page-contract')
 if width==1440:frame('09-flip',175)
 p.wait_for_timeout(600);frame('10-contract',120)
 key('4');p.wait_for_timeout(880)
 selection(p,'bank',1,1);go('take-bank')
 frame('11-bank',100)
 key('Escape');phase('work');frame('12-tabs')
 hit('report');frame('13-report')
 go('deliver');assert '勾' in p.inner_text('#toast')
 p.check('[data-r="0"]');go('deliver');p.keyboard.type('12345 ')
 phase('report');assert p.input_value('#memo')=='12345 '
 p.fill('#memo','先区分申报、固定部分与实际到账，再请来访人补充确认单。')
 go('deliver');phase('review');frame('14-review')
 go('trace-chat');assert '最终以' in p.inner_text('mark');frame('15-origin')
 key('5');assert '先区分' in p.input_value('#memo')
 go('deliver');phase('report');assert '重复' in p.inner_text('#toast')
 p.check('[data-r="1"]');go('deliver')
 assert '两稿对照' in txt()
 frame('16-changes')
 go('revise');p.check('[data-r="2"]')
 go('deliver');assert '第 3 稿' in txt()
 go('after');phase('evening');frame('17-evening')
 go('pref-1');go('careers');go('after')
 with p.expect_download() as result:go('save')
 out=audit_path('qa/sample.txt') if width==1440 else Path('.qa-local')/('sample-'+str(width)+'.txt')
 result.value.save_as(out);readback(out)
 report=out.read_text('utf-8-sig')
 assert all(word in report for word in ['旧邮箱','段 2','第 3 稿','申报','第 3 页','未对外发送'])
 assert '半天假' not in report and 'blob:' not in report
 go('retry');phase('compare');key('Escape');key('Escape');phase('work')
 # Return to newest choice; report and source state must survive.
 for n in range(30):key(str(n%5+1))
 phase('report');assert '先区分' in p.input_value('#memo')
 for _ in range(20):key('2');key('Escape')
 p.wait_for_timeout(940)
 assert p.evaluate("""()=>studio.mode==='work'&&Object.values(studio.targets).every(a=>a.g.position.distanceTo(a.home)<1e-6)""")
 key('5');assert '先区分' in p.input_value('#memo')
 print('PASS',width,'first person, 5 mesh hits, drag, replace, undo, trace, 3 handoffs, TXT, retry, 30 switches, 20 reopens',flush=True)
if __name__=='__main__':
 for w in map(int,sys.argv[1:] or (1440,1280,1920)):
  with desktop(size=(w,{1280:720,1440:900,1920:1080}[w])) as (p,base):
   try:scene(p,base,w)
   except Exception:
    snap(p,'.qa-local','failure-'+str(w))
    raise
