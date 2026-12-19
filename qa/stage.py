"""Offline first-person scene smoke test. Rendered frames only, no reference images."""
from desktop import *
dest='qa/shots/character'
with desktop() as (p,base):
 p.goto(base+('PLAY.html' if 'play' in sys.argv else 'index.html'));start(p)
 p.set_default_timeout(15000)
 def frame(a,t=950):
  snap(p,dest,a,t)
  print(a,p.evaluate("document.body.dataset.phase"),stats(p),flush=True)
 frame('01-window',2450)
 print(device(p))
 p.click('#pet')
 frame('02-wave',140)
 act(p,'rest')
 frame('03-nap',400)
 p.click('#pet')
 p.click('#skip')
 frame('04-offer')
 accept_offer(p,'person')
 p.wait_for_selector('[data-a=table]')
 frame('05-room',934)
 act(p,'table')
 frame('06-desk')
 p.keyboard.press('3')
 frame('07-read')
