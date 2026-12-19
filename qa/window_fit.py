"""Windowed desktop game: painted button centres, sticky footer, inspector bounds and actual 3D phone corners."""
from desktop import desktop,save,snap,act,ROOT
import argparse
ap=argparse.ArgumentParser()
ap.add_argument('name')
ap.add_argument('--entry',default='PLAY.html',choices=('index.html','PLAY.html'))
ap.add_argument('--probe',action='store_true')
opt=ap.parse_args()
dest=ROOT/'.qa-local/rounds'/opt.name
views=[(896,644),(900,850),(960,720),(1024,576),(1152,650),(1280,720),(1440,900),(1920,1080)]
def run(p,base):
    p.goto(base+opt.entry);p.wait_for_function('window.cinema && window.studio')
    data=[]
    def phase(name):
        p.wait_for_function("v=>document.body.dataset.phase===v",arg=name,timeout=44000)
        p.wait_for_function('!studio.moving')
    def scan(name,shots=()):
        for w,h in views:
            p.set_viewport_size(dict(width=w,height=h))
            p.wait_for_function('!studio.moving')
            p.wait_for_timeout(460 if name=="chat" else 110)
            a=p.evaluate("""()=>{
             const phase=document.body.dataset.phase,drawer=document.querySelector('#drawer');
             const fails=[],points=[],seen=[];
             function key(e){return e.id||e.dataset.a||e.textContent.trim().slice(0,16)||e.tagName}
             function rect(e){return e.getBoundingClientRect()}
             const chat=document.body.classList.contains('chatting');
             for(const b of document.querySelectorAll('button:not(:disabled),summary,textarea,#sayText,[data-r]')){
               const r=rect(b),s=getComputedStyle(b);
               if((chat&&!b.closest('#conversation'))||!r.width||!r.height||s.visibility==='hidden'||s.pointerEvents==='none'||b.id==='pet'||!b.checkVisibility({opacityProperty:true}))continue;
               const x=r.x+r.width*.5,y=r.y+r.height*.5;
               let clipped=false;
               for(let a=b.parentElement;a&&a!==document.body;a=a.parentElement){
                 if(!['auto','scroll'].includes(getComputedStyle(a).overflowY))continue;
                 const d=rect(a);
                 if(y<d.top||y>d.bottom)clipped=true;
               }
               if(clipped)continue;
               seen.push(key(b));
               if(x<0||x>innerWidth||y<0||y>innerHeight){fails.push(['outside',key(b)]);continue}
               const top=document.elementFromPoint(x,y);
               if(top!==b&&!b.contains(top)){
                 if(phase==='report'&&b.closest('#drawer')&&top.closest('.row:has([data-a=deliver])'))continue;
                 fails.push(['blocked',key(b),key(top)])
               }
             }
             for(const sel of ['#conversation','#drawer','#bar','.spread section','.spread .take','#launch','#reelBar']){
               const el=document.querySelector(sel);if(!el||!rect(el).width)continue;
               const diff=el.scrollWidth-el.clientWidth;
               if(diff>3)fails.push(['x-overflow',sel,diff])
             }
             if(chat){
               const pet=rect(document.querySelector('#pet')),box=rect(document.querySelector('#conversation'));
               if(pet.right>box.left+2)fails.push(['chat on top of Orbi',Math.round(pet.right-box.left)])
             }
             if(phase==='compare'){
               const area=rect(drawer);
               for(const button of drawer.querySelectorAll('.take button')){
                 const b=rect(button);
                 if(b.bottom>area.bottom-2)fails.push(['pair clipped',key(button),Math.round(b.bottom-area.bottom)])
               }
             }
             if(phase==='work'){
               const a=rect(document.querySelector('#help')),b=rect(document.querySelector('#companion'));
               if(a.x<b.right+1)fails.push(['help-chat',Math.round(b.right-a.x)])
             }
             if(phase==='jobs'&&!chat){
               for(const side of [-1,1])for(const end of [-1,1]){
                 const v=studio.futurePhone.localToWorld(new THREE.Vector3(.081*side,.022,.155*end)).project(studio.camera);
                 const x=Math.round(innerWidth*(1+v.x)*.5),y=Math.round(innerHeight*(1-v.y)*.5);
                 points.push([x,y]);
                 if(x<1||x>=rect(drawer).left||y<1||y>=innerHeight)fails.push(['clipped phone',x,y])
               }
               const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
               for(const sel of ['header>span:first-child','#leave','#companion']){
                 const r=rect(document.querySelector(sel));
                 if(r.left<Math.max(...xs)+3&&r.right>Math.min(...xs)-3&&r.top<Math.max(...ys)+3&&r.bottom>Math.min(...ys)-3)
                  fails.push(['UI overlaps phone case',sel])
               }
             }
             return {phase,seen,fails,points,width:innerWidth,height:innerHeight}
            }""")
            a['label']=name
            data.append(a)
            if a['fails']:print(name,w,a['fails'],flush=True)
            if w in shots:snap(p,dest,name+'-'+str(w),160)
        p.set_viewport_size(dict(width=1280,height=720))
    key=p.keyboard.press
    scan('title',(896,900))
    p.click('#jobsStart');phase('jobs');scan('mail',(896,900,1024))
    key('Escape');phase('cover');scan('room',(896,900,1024))
    key('e');phase('jobs');act(p,'agenda');scan('expanded',(900,))
    act(p,'priority-material');act(p,'accept');phase('brief');scan('brief',(896,900))
    act(p,'begin');phase('read');scan('reading',(896,))
    act(p,'compare');act(p,'pair-chat');phase('compare');scan('pair',(896,900,1024))
    key('Escape');key('Escape');phase('work');scan('desk',(896,900,1024))
    key('c');p.wait_for_selector('#conversation:visible');scan('chat',(896,900,1024))
    key('Escape');key('5');phase('report');scan('report',(896,900))
    save(ROOT/'qa/metrics'/('windows-'+opt.name+'.json'),{'views':views,'entry':opt.entry,'checks':data})
    errors=[(a['label'],a['width'],a['fails']) for a in data if a['fails']]
    print(len(data),'states;',len(errors),'with issues',flush=True)
    if not opt.probe:assert not errors,errors[:6]
with desktop(size=(1280,720)) as (p,base):run(p,base)
