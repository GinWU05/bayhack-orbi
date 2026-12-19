"""Desktop QA: real 20:25 camera + video + one-piece letter, abort and motion off."""
import argparse
from desktop import desktop, device, snap, save, Path


SIZES = [(1024,600),(1093,600),(1280,720),(1440,900),(1920,1080)]
CLOCK = """()=>{
 const rect=el=>el.getBoundingClientRect();
 const buttons=[...dayLine.querySelectorAll('button')], labels=buttons.map(b=>b.querySelector('time'));
 const box=rect(dayLine), css=getComputedStyle(dayLine);
 const flags=[];
 if(!dayLine.matches(':modal')||box.x||box.y||box.width!==innerWidth||box.height!==innerHeight||
    css.backgroundColor!=='rgba(0, 0, 0, 0.6)')flags.push('scrim');
 if(dayLine.querySelectorAll('[aria-current=time]').length!==1||buttons.length!==14)flags.push('active');
 for(const [i,label] of labels.entries()){
  const r=rect(label),b=buttons[i],tick=rect(b.querySelector('i'));
  if(!/^\\d{2}:\\d{2}$/.test(b.innerText.trim())||b.hasAttribute('title'))flags.push('label');
  if(r.left<0||r.right>innerWidth||Math.abs(tick.y+tick.height/2-innerHeight/2)>1||
    !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||
    !b.contains(document.elementFromPoint(tick.x+tick.width/2,tick.y+tick.height/2)))flags.push('hit'+i);
  if(i>=2&&rect(labels[i-2]).right>=r.left)flags.push('overlap'+i)
 }
 return {size:[innerWidth,innerHeight],labels:labels.map(b=>b.textContent),flags}
}"""
# Measure presentation frames rather than approximating playback with a timer.
WATCH = """()=>{
 window.closingFrames=[];window.naturalEnds=0;window.paperNode=null;
 finale.addEventListener('ended',()=>naturalEnds++,{once:true});
 const start=performance.now(),round=n=>Math.round(n*1000)/1000;
 const take=()=>{
  const paper=postSheet.querySelector('.reportPage');
  const box=paper?.getBoundingClientRect();
  if(box&&!paperNode)paperNode=paper;
  const shot={t:Math.round(performance.now()-start),mode:studio.mode,flow:post.dataset.flow||'',
    camera:studio.camera.position.toArray().map(round),video:round(finale.currentTime),
    opacity:round(+getComputedStyle(finale).opacity),ready:finale.readyState,
    muted:finale.muted,ended:naturalEnds,width:box?round(box.width):0,
    height:box?round(box.height):0,locked:paper?.inert||false,
    sleeve:!!postSheet.querySelector('.sleeve'),same:!box||paper===paperNode};
  closingFrames.push(shot);
  if(!box||shot.locked)requestAnimationFrame(take)
 };take()
}"""
CHECK = """()=>{
 const box=n=>n.getBoundingClientRect(),panel=postSheet.querySelector('.atlasPanel:not([hidden])');
 const paper=postSheet.querySelector('.reportPage'),scroller=panel.parentNode;
 const flags=[];
 if(box(paper).left<0||box(paper).right>innerWidth||box(paper).top<0||box(paper).bottom>innerHeight)
  flags.push('outside');
 if(paper.scrollWidth>paper.clientWidth+1||scroller.scrollWidth>scroller.clientWidth+1)
  flags.push('overflow');
 for(const el of [...panel.querySelectorAll('button'),...paper.querySelectorAll('header button,footer button')]){
  const b=box(el);
  if(!b.width||getComputedStyle(el).visibility!=='visible'||el.disabled)continue;
  if(b.bottom>box(scroller).bottom&&panel.contains(el)&&scroller.scrollHeight>scroller.clientHeight)continue;
  if(!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))flags.push(el.textContent.trim())
 }
 return {size:[innerWidth,innerHeight],tab:panel.getAttribute('aria-label'),height:scroller.clientHeight,
  scroll:scroller.scrollHeight-scroller.clientHeight,flags}
}"""


def run(p,url,dest,still):
    ev=p.evaluate
    wait=p.wait_for_function
    def click(key):
        selector=key if key.startswith(('#','[','.')) else f'[data-action="{key}"]'
        p.locator(selector+':visible').first.click()
    def resize(w,h):
        p.set_viewport_size(dict(width=w,height=h))
        p.mouse.move(4,4)
        p.wait_for_timeout(120)
    def frame(label,delay=100):
        snap(p,dest,label,delay)

    p.goto(url)
    wait('!!window.entryGate && !window.walker',timeout=75000)
    p.locator('#voiceOpt').uncheck()
    click('#quickStart')
    wait('!!window.walker')
    output=dict(device=device(p),clocks=[],pages=[])
    assert ev('studio.reduced()')==still
    click('#clockBand')
    p.wait_for_timeout(520)
    for w,h in SIZES:
        resize(w,h)
        measure=ev(CLOCK)
        assert not measure['flags'],measure
        output['clocks'].append(measure)
        if w==1024:frame('ruler-small')
    p.mouse.click(10,12)
    assert ev('!dayLine.open && !post.open')
    resize(1440,900)
    # Leave work late on the non-litigation branch using only player-facing actions.
    for node,answer in [('M01','B'),('M03','B'),('M04','C'),('M05','C'),('M06','A'),('M07','C'),('M08','A')]:
        p.keyboard.press('t')
        click('seek:M:'+node)
        click('pick:'+answer)
        click('next')
    click('return')
    if p.is_visible('[data-action=jump]'):click('jump')
    click('#deskHint')
    wait("studio.mode==='calling' && homeTime.innerText==='20:25'")
    frame('night-desk',720)
    ev(WATCH)
    click('journal')
    if not still:
        wait("post.dataset.flow==='glide' && studio.mode==='outlook'")
        frame('glide',660)
        wait("studio.camera.position.z < studio.home.position.z - .19")
        frame('window',0)
    wait("!finale.paused && finale.currentTime>.15")
    if not still:frame('crossfade',0)
    wait("finale.ended && post.dataset.view==='letter'",timeout=26000)
    if not still:
        frame('envelope',440)
        frame('emerging',480)
        frame('unfolding',400)
    wait("closingFrames[closingFrames.length-1].width>0 && !closingFrames[closingFrames.length-1].locked")
    shots=output['frames']=ev('closingFrames')
    assert ev("paperNode===postSheet.querySelector('.reportPage') && !postSheet.querySelector('.sleeve')")
    assert shots[-1]['ended']==1 and all(s['same'] and (not s['width'] or s['ended']==1) for s in shots)
    travel=[s for s in shots if s['flow']=='glide']
    dissolve=[s for s in shots if s['flow']=='playing' and 0<s['opacity']<1]
    opening=[s for s in shots if s['locked']]
    if still:
        assert not travel and not opening and not dissolve
    else:
        assert len(travel)>3 and all(s['video']==s['opacity']==0 for s in travel)
        assert travel[0]['camera'][2]-travel[-1]['camera'][2]>1
        assert travel[-1]['camera'][1]-travel[0]['camera'][1]>.22
        assert dissolve and all(s['ready']>=2 for s in dissolve)
        assert len(opening)>3 and all(s['sleeve'] and s['opacity']==1 for s in opening)
        assert opening[0]['width']<shots[-1]['width']*.5 and opening[0]['height']<shots[-1]['height']*.5
        assert any(shots[-1]['width']*.58<s['width']<shots[-1]['width']*.9 for s in opening)
    print('frames: glide',len(travel),'crossfade',len(dissolve),'single-sheet',len(opening),flush=True)
    for w,h in SIZES:
        resize(w,h)
        for chapter in range(4):
            click(f'[data-sheet="{chapter}"]')
            p.wait_for_timeout(60 if still else 460)
            measure=ev(CHECK)
            output['pages'].append(measure)
            if w in (1024,1920) and chapter in (0,2,3):
                frame(str(w)+'-'+str(chapter),640 if not still else 30)
            assert not measure['flags'],measure
    save(dest/'motion.json',output)
    click('[data-sheet="0"]')
    for power in ev("Array.from(postSheet.querySelectorAll('[data-trait]'),b=>b.dataset.trait)"):
        click(f'[data-trait="{power}"]')
        assert ev(f"document.activeElement.dataset.power==='{power}'")
        assert p.is_visible('#power-'+power)
        click('[data-sheet="0"]')
    click('[data-sheet="2"]')
    for power in ('verify','listen','risk','write','team'):
        click('[data-power='+power+']')
        assert p.is_visible('#power-'+power)
    click('post-replay')
    wait("post.dataset.flow==='playing'")
    click('#movieSkip')
    if not still:
        wait("postSheet.classList.contains('unsealing')")
    p.keyboard.press('Home')
    wait("!post.open && document.body.dataset.phase==='launch'")
    assert ev("finale.paused && !finale.hasAttribute('src') && postSheet.childElementCount===0")
    click('#continueStart')
    wait("document.body.dataset.stage==='journal' && !post.open")
    p.keyboard.press('t')
    click('seek:M:reflect')
    click('journal')
    p.keyboard.press('g')
    wait("document.body.dataset.phase==='roam'")
    p.wait_for_timeout(2750)
    assert ev("!post.open && finale.paused && !finale.hasAttribute('src') && studio.mode!=='outlook'")
    assert ev("!postSheet.classList.contains('unsealing') && !document.body.classList.contains('watching')")
    print('PASS 20:25 real camera, first frame, natural video end, same paper, 20 desktop panels, 5 links, Home and G interruption')


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--entry',default='index.html')
    ap.add_argument('--channel',default='chrome')
    ap.add_argument('--name',default='closing')
    ap.add_argument('--still',action='store_true')
    args=ap.parse_args()
    dest=Path('.qa-local/letters')/args.name
    with desktop(args.channel,size=(1440,900),reduced=args.still) as (page,base):
        try:run(page,base+args.entry,dest,args.still)
        except BaseException:
            snap(page,dest,'failure')
            print(page.locator('body').inner_text()[:460])
            if page.evaluate("!!window.closingFrames"):save(dest/'frames-failure.json',page.evaluate('closingFrames'))
            raise
