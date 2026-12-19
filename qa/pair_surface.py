"""Desktop title, 8 transparent looks and month-later storage. No personal browser or service."""
import argparse
from desktop import desktop,Path,snap,save

LOOKS=['idle','jobseeker','lawyer','legal','compliance','listening','speaking','sleeping']
INSTRUMENT="""()=>{
 window.profileCounts={devices:0,webgl:0};
 const base=window.AudioContext;
 if(base)window.AudioContext=new Proxy(base,{construct(t,args){profileCounts.devices++;return Reflect.construct(t,args)}});
 const ctx=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(name,...args){
  if(name.includes('webgl'))profileCounts.webgl++;return ctx.call(this,name,...args)
 }
}"""
# A fictional journal exported with exactly the fields the viewer is allowed to restore.
SEED="""()=>{
 const build=(kind,letterId)=>{
   const q=RotationCore.fresh();
   q.stage='desk';RotationCore.start(q,kind);q.mode='task';
   for(const key of (kind==='L'?'AAABCABE':'ABBACCAC')){
    q.draft.keys=[key];RotationCore.submit(q);RotationCore.advance(q)
   }
   q.stage='journal';q.letterId=letterId;
   const visits=Array.from({length:24},(_,i)=>({date:'2026-11-'+String(i+1).padStart(2,'0'),
     text:'练习提问 '+i+'：<img src=x onerror=bad()>',
     advice:'先想想你希望沟通解决什么。',action:'下次请同学核对第 '+(i+1)+' 次记录。'}));
   if(kind==='L'){q.visits=visits;q.visitOffset=3}
   return {date:'2026-11-24',stamp:'revision-'+kind,s:q,profile:{name:'试用者',interest:'写作',goal:'研究法律科技'}}
 };
 localStorage.setItem(PairVisit.key,JSON.stringify([build('L','letter-a'),build('M','letter-b')]));
 PairVisit.refresh()
}"""

def run(p,url,dest):
    p.add_init_script('('+INSTRUMENT+')()')
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function("document.querySelector('video.standby')?.currentTime>.25")
    assert p.evaluate('!window.studio && profileCounts.webgl===0 && !profileCounts.devices')
    assert p.locator('#launch svg').count()==0
    assert p.locator('#entryPreview').count()==0
    assert p.evaluate("document.getElementById('entryPoster').naturalWidth===1344")
    p.click('#playNow')
    assert p.evaluate("""wardrobe.open && wardrobe.matches(':modal') &&
         getComputedStyle(wardrobe,'::backdrop').backgroundColor==='rgba(0, 0, 0, 0.6)'""")
    assert p.evaluate("document.querySelector('video.standby').paused")
    p.click('#nextLook')
    assert p.get_attribute('#wardrobe','data-preview')=='jobseeker'
    p.click('#prevLook')
    p.wait_for_timeout(480)
    p.locator('#lookRail [data-offset="-1"]').click()
    assert p.get_attribute('#wardrobe','data-preview')=='sleeping'
    p.mouse.wheel(211,0)
    p.wait_for_function("wardrobe.dataset.preview==='idle'")
    for i,tag in enumerate(LOOKS):
        if i:p.keyboard.press('ArrowRight')
        p.wait_for_function("document.querySelector('#lookRail [data-offset=\"0\"] img').naturalWidth>0")
        assert p.get_attribute('#wardrobe','data-preview')==tag
        assert p.locator('#lookDots button[aria-pressed=true]').count()==1
        assert p.evaluate('!window.studio && profileCounts.webgl===0 && profileCounts.devices===0')
        if i in (0,2,4,7):snap(p,dest,tag,520)
    p.keyboard.press('Escape')
    assert p.evaluate("!OrbiLooks.chosen && !localStorage.getItem('orbi.portrait.v1')")
    p.wait_for_function("!document.querySelector('video.standby').paused")
    p.click('#looksButton')
    # Verify alpha on all new cutouts using the browser's real decoder.
    images=p.evaluate("""async()=>{
      const result={};
      const items=[...document.querySelectorAll('#lookRail .look img')].map(el=>[el.parentNode.dataset.key,el.src]);
      items.push(...Object.entries(OrbiLooks.art),['help',document.querySelector('#launch [data-action=help] img').src]);
      for(const [id,src] of items){
        const im=new Image();im.src=src;await im.decode();
        const el=document.createElement('canvas');el.width=el.height=128;
        const c=el.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0,128,128);
        const data=c.getImageData(0,0,128,128).data;
        let n=0,empty=0;
        for(let k=3;k<data.length;k+=4){if(data[k]>210)n++;if(!data[k])empty++}
        result[id]=[im.naturalWidth,im.naturalHeight,n,empty,src.startsWith('data:image/webp;')]
      }
      return result
    }""")
    assert len(images)==13 and all(v[2]>700 and v[3]>256 and v[-1] for v in images.values()),images
    for i,tag in enumerate(LOOKS):
        if i:p.click('#looksButton')
        p.locator('#lookDots button').nth(i).click()
        p.click('#chooseLook')
        assert p.evaluate("""k=>!wardrobe.open && OrbiLooks.id===k && localStorage.getItem('orbi.portrait.v1')===k &&
        [...document.querySelectorAll('img[data-look-image]')].every(i=>i.src===OrbiLooks.src&&i.dataset.look===k)""",tag)
    p.reload(wait_until='domcontentloaded')
    p.wait_for_function("window.OrbiLooks?.id==='sleeping'&&document.querySelector('video.standby')?.currentTime>.1")
    assert not p.evaluate('!!window.walker || !!profileCounts.webgl')
    p.emulate_media(reduced_motion='reduce')
    p.wait_for_function("document.querySelector('video.standby').paused")
    p.click('#still')
    p.wait_for_function("!document.querySelector('video.standby').paused")
    p.emulate_media(reduced_motion='no-preference')
    print('PASS title: native dark modal, keyboard/wheel/side buttons, 8 choices, alpha, reload, gesture-only GL, motion preference',flush=True)
    p.evaluate(SEED)
    def visit(page):
        page.click('#archiveButton')
        page.wait_for_selector('#pairVisit[open][data-mode=archive]')
        assert page.locator('.pairShelf button').count()==2
        page.click('[data-report=letter-a]')
        assert '第 28 版' in page.inner_text('#postSheet')
        page.click('[data-action=post-visit]')
        assert '核对第 24 次' in page.inner_text('#pairLog')
        assert not page.locator('#pairLog img, .pairTrail img').count()
    snap(p,dest,'archive-home',320)
    visit(p)
    assert p.locator('.pairTrail details').count()>=24
    snap(p,dest,'history')
    first='这个月我不想再做诉讼，更想尝试企业合规。'
    p.fill('#pairWords',first)
    p.click('#pairSend')
    assert '企业法务' in p.input_value('#pairAction')
    p.fill('#pairAction','下周试做模拟采购复核。')
    # Open another tab in the same isolated browser before confirming. It
    # must never overwrite the newly committed first tab's update.
    other=p.context.new_page();errors=[]
    other.on('pageerror',lambda e:errors.append(str(e)))
    other.goto(url,wait_until='domcontentloaded')
    visit(other)
    p.bring_to_front()
    p.click('#pairCommit')
    assert '第 29 版' in p.inner_text('#postSheet')
    p.click('[data-sheet="1"]')
    assert '企业法务' in p.inner_text('.pathGrid') and '诉讼律师' not in p.inner_text('.pathGrid')
    stored=p.evaluate('JSON.parse(localStorage.getItem(PairVisit.key))')
    assert stored[0]['s']['visitOffset']==4 and len(stored[0]['s']['visits'])==24
    assert stored[0]['s']['visits'][0]['date']=='2026-11-02'
    assert stored[1]['s']['visits']==[]
    other.bring_to_front()
    other.fill('#pairWords','来自旧标签页的回访')
    other.click('#pairSend');other.click('#pairCommit')
    assert '另一页更新' in other.inner_text('#pairStatus')
    assert '旧标签页' not in other.evaluate('localStorage.getItem(PairVisit.key)')
    assert not errors
    other.close();p.bring_to_front()
    p.click('[data-action=post-close]')
    p.reload(wait_until='domcontentloaded')
    p.click('#archiveButton')
    p.click('[data-report=letter-a]')
    assert '第 29 版' in p.inner_text('#postSheet')
    p.click('[data-action=post-visit]')
    assert '模拟采购复核' in p.inner_text('#pairLog')
    p.fill('#pairWords','我又有新的计划了。')
    p.click('#pairSend')
    p.uncheck('#pairKeep')
    p.click('#pairCommit')
    assert '第 30 版' in p.inner_text('#postSheet')
    assert '新的计划' not in p.evaluate('localStorage.getItem(PairVisit.key)')
    p.click('[data-action=post-close]')
    assert p.evaluate('!window.studio && !profileCounts.devices && !profileCounts.webgl')
    p.wait_for_function("!document.querySelector('video.standby').paused")
    # Refuse quota: the user retains their draft and can retry without persistence.
    p.click('#archiveButton');p.click('[data-report=letter-b]')
    p.click('[data-action=post-visit]')
    p.fill('#pairWords','今天试了数据整理。')
    p.click('#pairSend')
    p.evaluate("""()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
       if(k===PairVisit.key)throw new DOMException('full','QuotaExceededError');return set.call(this,k,v)} }""")
    p.click('#pairCommit')
    assert '保存失败' in p.inner_text('#pairStatus')
    assert '整理' in p.input_value('#pairSummary')
    p.uncheck('#pairKeep');p.click('#pairCommit')
    assert '第 2 版' in p.inner_text('#postSheet')
    print('PASS memory: 2 letters, 24-item retention, versions 28–30, preserved prior decisions, conflict, quota, no injected markup',flush=True)
    save(dest/'surface.json',dict(browser=p.evaluate('navigator.userAgent'),images=images,versionTest=[28,29,30],
           conflict=True,quota=True,archiveWebGL=p.evaluate('profileCounts.webgl')))
if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('name');a.add_argument('--channel',default='chrome')
    a.add_argument('--entry',default='PLAY.html')
    a.add_argument('--size',default='1440x900');a.add_argument('--scale',type=float,default=1)
    args=a.parse_args();assert args.name.isidentifier()
    dest=Path('.qa-local/pair-1219')/args.name
    with desktop(args.channel,size=tuple(map(int,args.size.split('x'))),scale=args.scale) as (p,base):
        try:run(p,base+args.entry,dest)
        except Exception:
            print(p.inner_text('body')[:310],flush=True);snap(p,dest,'error');raise
