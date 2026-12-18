"""Probe the actual prop animator at fixed time fractions, without replacing the game's handlers."""
from desktop import *

with desktop() as (p,base):
 p.add_init_script("""Object.defineProperty(window,'dressDesk',{
  configurable:true,set(factory){
   Object.defineProperty(window,'dressDesk',{configurable:true,value:J=>{
     const move=factory(J);window.sampleLayout=move;return move
   }})
  }
 })""")
 p.goto(base+('index.html' if 'src' in sys.argv else 'PLAY.html'))
 p.wait_for_function('window.sampleLayout && window.studio')
 data=p.evaluate(Path('qa/solids.js').read_text('utf8'))
 print(json.dumps(data,ensure_ascii=False)[:1328],flush=True)
 if 'src' not in sys.argv:save('qa/metrics/solids.json',data)
 assert data['frames']>5300 and data['penetration']==0
 assert data['maxPivotY']<1.14 and data['discontinuity']<1e-7
 print('PASS oriented prop envelopes across all pairs, closing hinge, pen and interrupted transfers')
