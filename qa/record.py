"""Capture actual local Chrome frames to H.264. The encoder does not supply game imagery."""
import base64, subprocess, bisect, datetime
from desktop import *

def capture(p,script,name):
 c=p.context.new_cdp_session(p)
 samples=[]
 def frame(evt):
  samples.append((evt['metadata']['timestamp'],evt['data']))
  c.send('Page.screencastFrameAck',{'sessionId':evt['sessionId']})
 c.on('Page.screencastFrame',frame)
 c.send('Page.startScreencast',dict(format='jpeg',quality=81,maxWidth=1280,maxHeight=800,everyNthFrame=1))
 script()
 p.wait_for_timeout(830)
 c.send('Page.stopScreencast')
 end=time.time()
 p.wait_for_timeout(200)
 c.remove_listener('Page.screencastFrame',frame)
 stamps=[t for t,_ in samples]
 assert len(stamps)>30 and end-stamps[0]<100
 while len(stamps)>3 and stamps[1]-stamps[0]>.5:stamps.pop(0);samples.pop(0)
 out=ROOT/'.qa-local'/name
 fps=30
 ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate',str(fps),'-c:v','mjpeg','-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],stdin=subprocess.PIPE)
 for i in range(round((end-stamps[0])*fps)):
  n=bisect.bisect_right(stamps,stamps[0]+i/fps)-1
  ff.stdin.write(base64.b64decode(samples[n][1]))
 ff.stdin.close()
 assert ff.wait()==0
 print('captured',len(stamps),'Chrome frames in',round(end-stamps[0],2),'s')
 readback(out)
 subprocess.run(['ffmpeg','-v','error','-i',str(out),'-f','null','-'],check=True)

class ClockedTake:
 """One rendered Chrome frame per output sample. Encoder stalls cannot stretch a gesture.
 This is a controlled replay of real desktop inputs, not a performance measurement."""
 def __init__(self,p,ff):
  self.p=p;self.ff=ff;self.frames=self.duration=self.elapsed=0
  self.cdp=p.context.new_cdp_session(p)
  self.seen=set()
 def __getattr__(self,name):
  return getattr(self.p,name)
 def wait_for_timeout(self,ms):
  self.duration+=ms
  while self.frames<round(self.duration*.03):
   target=round((self.frames+1)*1000/30)
   self.p.clock.run_for(target-self.elapsed)
   self.elapsed=target
   data=self.cdp.send('Page.captureScreenshot',dict(format='jpeg',quality=92,fromSurface=True,optimizeForSpeed=True))
   jpeg=base64.b64decode(data['data'])
   self.seen.add(hashlib.sha256(jpeg).digest())
   self.ff.stdin.write(jpeg);self.frames+=1
   if self.frames%150==0:print('frame',self.frames,flush=True)
 def wait_for_function(self,expr,timeout=16000):
  before=self.elapsed
  while not self.p.evaluate(expr):
   self.wait_for_timeout(34)
   if self.elapsed-before>timeout:raise AssertionError(expr)

def clocked_start(p,base):
 # Install the browser test clock before page load. No game variable or asset is replaced.
 t=datetime.datetime(2026,12,18,7,12,tzinfo=datetime.timezone.utc)
 p.clock.install(time=t);p.clock.pause_at(t+datetime.timedelta(seconds=15))
 p.goto(base+'index.html')
 p.clock.run_for(350)
 deadline=time.monotonic()+65
 while not p.evaluate('!!window.cinema && !!window.studio && studio.renderer.info.render.calls>0'):
  if time.monotonic()>deadline:raise TimeoutError('No rendered frame under controlled browser clock')
  # A shader compile/fence can outlive any number of simulated frames.
  p.clock.run_for(35)

def record(p,base,script,name):
 clocked_start(p,base)
 candidate=ROOT/'.qa-local'/('take-'+name)
 candidate.parent.mkdir(parents=True,exist_ok=True)
 ff=subprocess.Popen(['ffmpeg','-hide_banner','-v','error','-y','-threads','2','-f','image2pipe',
   '-framerate','30','-c:v','mjpeg','-i','-','-an','-c:v','libx264','-threads','3','-preset','fast',
   '-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',str(candidate)],stdin=subprocess.PIPE)
 take=ClockedTake(p,ff)
 try:
  script(take)
  take.wait_for_timeout(1040)
 finally:
  ff.stdin.close();code=ff.wait()
 assert code==0
 print('captured',take.frames,'Chrome frames,',len(take.seen),'distinct at fixed 30 samples/s,',
       round(take.elapsed*.001,3),'seconds; input playback under Playwright Clock, NOT FPS evidence.',flush=True)
 assert len(take.seen)>take.frames*.68
 readback(candidate)
 subprocess.run(['ffmpeg','-v','error','-i',str(candidate),'-f','null','-'],check=True)
 out=ROOT/'.qa-local'/('review-'+name)
 out.write_bytes(candidate.read_bytes())
 assert out.read_bytes()==candidate.read_bytes()
 readback(out)

def greeting(p):
 p.wait_for_timeout(870)
 p.click('#playNow')
 p.wait_for_timeout(1730)
 p.click('#skipFilm')
 p.wait_for_timeout(690)
 p.click('#companion');p.click('#profile')
 p.get_by_role('button',name='填写称呼',exact=True).click()
 p.fill('#sayText','小周');p.keyboard.press('Enter')
 p.wait_for_timeout(720)
 p.get_by_role('button',name='帮我带路',exact=True).click()
 p.wait_for_timeout(990)
 p.keyboard.press('Escape')
 p.wait_for_timeout(800)
 p.keyboard.press('f')
 p.keyboard.down('w')
 p.wait_for_timeout(1080)
 p.keyboard.up('w')
 p.wait_for_timeout(320)
 guide(p,1)
 p.wait_for_timeout(600)
 p.keyboard.press('e')
 p.wait_for_timeout(970)
 p.click('#skip');p.wait_for_timeout(1300)
 accept_offer(p,'person')
 p.wait_for_selector('[data-a="table"]')
 p.wait_for_timeout(980)
 act(p,'table')
 p.wait_for_timeout(1150)
 p.keyboard.press('f')
 p.wait_for_timeout(620)
 p.keyboard.press('c')
 p.wait_for_timeout(820)
 p.get_by_role('button',name='动一动',exact=True).click()
 p.get_by_role('button',name='挥手',exact=True).click()
 p.wait_for_timeout(480)
 p.get_by_role('button',name='跳一下',exact=True).click()
 p.wait_for_timeout(260)
 for _ in range(3):
  p.get_by_role('button',name='换装',exact=True).click()
  p.wait_for_timeout(700)
 p.get_by_role('button',name='思考',exact=True).click()
 p.wait_for_timeout(1160)
 p.keyboard.press('Escape')

def traverse(p):
 p.wait_for_timeout(465)
 p.click('#freeStart')
 p.wait_for_timeout(1147)
 p.wait_for_timeout(690)
 p.keyboard.down('w');p.wait_for_timeout(1250);p.keyboard.up('w')
 p.mouse.move(807,249);p.mouse.down()
 for i in range(28):
  d=math.sin((i+1)*math.pi/56)
  p.mouse.move(807-171*d,249+34*d)
  p.wait_for_timeout(19)
 p.mouse.up()
 p.wait_for_timeout(302)
 guide(p,1)
 p.wait_for_timeout(420)
 p.keyboard.press('f')
 p.wait_for_timeout(1050)
 p.keyboard.press('e')
 p.wait_for_timeout(1380)
 p.click('#skip')
 p.wait_for_timeout(1050)
 act(p,'agenda')
 p.wait_for_timeout(1160)
 accept_offer(p,'material')
 p.wait_for_function("document.body.dataset.phase==='brief'",timeout=24000)
 p.wait_for_timeout(780)
 act(p,'begin')
 p.wait_for_timeout(996)
 for k,delay in [('2',340),('4',442),('3',926)]:
  p.keyboard.press(k)
  p.wait_for_timeout(delay)
 act(p,'page-contract')
 p.wait_for_timeout(940)
 act(p,'compare');act(p,'pair-chat')
 p.wait_for_timeout(1850)
 p.keyboard.press('Escape');p.wait_for_timeout(698)
 p.keyboard.press('Escape')
 p.wait_for_timeout(850)
 p.keyboard.down('s');p.wait_for_timeout(850);p.keyboard.up('s')
 guide(p,4)
 p.wait_for_timeout(430);p.keyboard.press('f');p.wait_for_timeout(1750)

if __name__=='__main__':
 with desktop(size=(1280,720)) as (p,base):
  script,name=(traverse,'Walkthrough.mp4') if 'walk' in sys.argv else (greeting,'Orbi.mp4')
  if '--clock-only' in sys.argv:
   clocked_start(p,base)
   print('PASS clocked startup with a real WebGL frame, no recording')
  elif '--verify-only' in sys.argv:
   # Exercise the published controls in real time without encoding any media.
   p.goto(base+'index.html')
   p.wait_for_function("!!window.cinema && !!window.studio",timeout=75000)
   script(p)
   assert p.evaluate('studio.offer.accepted')
   if 'walk' in sys.argv:assert p.evaluate("walker.nearby==='pier'")
   print('PASS existing',script.__name__,'desktop inputs, no recording')
  elif 'live' in sys.argv:
   p.goto(base+'index.html')
   p.wait_for_function("window.studio && studio.renderer.info.render.calls>0")
   p.wait_for_timeout(530)
   capture(p,lambda:script(p),name)
  else:record(p,base,script,name)
