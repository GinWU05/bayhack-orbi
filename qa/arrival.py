"""Regression for the first invitation. Desktop pointers and real DOM hit tests."""
import argparse
from desktop import desktop, ROOT, snap, save, device

def run(p,base,entry,label):
    dest=ROOT/'.qa-local/rounds'/label
    p.goto(base+entry)
    p.wait_for_function('window.cinema && window.studio')
    p.click('#playNow');p.click('#skipFilm')
    p.wait_for_selector('#welcome')
    report={'device':device(p),'entry':entry,'checks':[]}
    def check(width,height):
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(580)
        return p.evaluate("""()=>{
          const ids=['welcome','walkHelp','companion','zones','pet','place','map','gesture','utilities'];
          const rect=id=>document.getElementById(id).getBoundingClientRect();
          const boxes=Object.fromEntries(ids.map(id=>[id,rect(id)]));
          const overlaps=[],missed=[];
          ids.forEach((id,i)=>{
            const a=boxes[id];
            if(a.width<=0||a.height<=0||a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight)missed.push(id);
            ids.slice(i+1).forEach(other=>{
              const b=boxes[other];
              const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left);
              const dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
              // #pet's square button includes unused margin below the actual feet.
              if(dx>0&&dy>0&&!([id,other].includes('pet')&&[id,other].includes('companion')))
                overlaps.push([id,other,Math.round(dx),Math.round(dy)])
            })
          });
          const r=boxes.welcome;
          const hits=[.08,.5,.925].map(v=>document.elementFromPoint(r.left+v*r.width,r.top+r.height*.5)?.id);
          return {width:innerWidth,height:innerHeight,hits,missed,overlaps};
        }""")
    for w,h in [(1024,810),(960,640),(1091,768),(1280,720),(1440,900),(1920,1080)]:
        result=check(w,h)
        report['checks'].append(result)
        print(result,flush=True)
        if w in (1024,960,1440):
            snap(p,dest,'first-'+str(w),0)
    if label=='checked':
        save('qa/metrics/invitation.json',report)
    for r in report['checks']:
        assert not r['missed'] and not r['overlaps'] and r['hits']==['welcome']*3,r
    p.keyboard.down('w')
    p.wait_for_function("walker.pose.z<10.1 && document.querySelector('#walkHelp').hidden && document.querySelector('#welcome').hidden")
    p.keyboard.up('w')
    assert not p.evaluate('walker.guiding')
    print('PASS 6 desktop widths, invitation, instructions, controls, keyboard takeover')

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('label',choices=['before-css','trial-css','checked'])
    ap.add_argument('--entry',default='index.html',choices=['index.html','PLAY.html'])
    args=ap.parse_args()
    with desktop(size=(1024,810)) as (p,base):
        run(p,base,args.entry,args.label)
