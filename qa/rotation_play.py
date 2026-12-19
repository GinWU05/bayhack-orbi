"""Desktop mouse-only production walkthroughs. Uses the existing local desktop fixture."""
import argparse
from desktop import desktop, device, stats, snap, save, readback, Path, json, ROOT

# Test expectations only. These are not loaded by either game entry.
PATHS = {
    'E1':'AAAAAAAA',        # accept directly
    'E2':'CBAACACE',        # confirmation found → fight
    'E3':'AAAABBBE',        # no confirmation → fight
    'E1-C':'ACACBACD', # conditional advice, evidence missing
    'E2-C':'BBBBACCC',      # conditional advice, evidence present
    'M-A':'AAAAAAAA',
    'M':'ACABCABC',
    'M+':'CBBCCBAB',
}

def play(p,url,dest,paths,shots,extra,reduced,agent=False):
    errors=[]
    if not agent:
        p.on('request',lambda r:errors.append('Unexpected API call in local mode: '+r.url[:100])
             if r.url.startswith(('http:','https:')) and '/api/' in r.url else None)
    p.on('console',lambda m:errors.append(m.text[:850]) if m.type=='error' else None)
    p.on('pageerror',lambda e: (errors.append(str(e)),print(str(e.stack)[:1050],flush=True)))
    p.add_init_script('''window.checkCalls=[];addEventListener('trial:game',e=>checkCalls.push(e.detail));''')
    p.goto(url)
    def ready():
        p.wait_for_function('!!window.PairVisit && !!window.OrbiLooks',timeout=30000)
        assert p.locator('#startupError').is_hidden(),errors
        # This server serves static files, not the teammate's voice API. Use
        # the player's silent-start control, including after reload. Never
        # change the opt-in flow for agent_journey or intercept a response.
        if not agent and p.locator('#voiceOpt').is_visible():
            p.locator('#voiceOpt').uncheck()
            assert not p.locator('#voiceOpt').is_checked()
    ready()
    result=dict(engine=None,paths=[],frames=[],artifacts=[])
    print('Testing',url[:165],flush=True)
    def loc(a):
        return p.locator(a if a.startswith(('#','.','[')) else '[data-action="'+a+'"]').filter(visible=True).first
    def click(a):
        loc(a).click(timeout=6000)
        assert not errors,errors
    def stage(at):
        p.wait_for_selector('body[data-stage="'+at+'"]',timeout=30000)
        assert not errors,errors
    def wait():
        p.wait_for_function('!window.studio||!studio.moving',timeout=12000)
        p.wait_for_timeout(86)
    def check(name,do_wait=False):
        if do_wait or name in shots or '*' in shots:
            wait()
        info=p.evaluate(r'''()=>{
          const d=Object.assign({},document.body.dataset),a=document.getElementById('drawer'),
            v=document.getElementById('subtitle'),u=document.getElementById('utilities');
          function box(e){
            const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)
          }
          function outside(e){
            const [a,b,c,d]=box(e);return a<0||b<0||c>innerWidth||d>innerHeight
          }
          const stuck=e=>e.scrollWidth>e.offsetWidth+2;
          const c=[a,u,v,...['shiftTop','nextAction','toast','petBalloon','companion'].map(id=>document.getElementById(id))].filter(e=>e.offsetHeight);
          const clashes=[];
          for(const [n,k] of c.entries())for(const l of c.slice(n+1)){
            const [x,y,w,h]=box(k),[i,j,s,t]=box(l);
            if(Math.min(w,s)-Math.max(i,x)>4&&Math.min(h,t)-Math.max(y,j)>4)clashes.push([k.id,l.id])
          }
          return {...d,time:document.querySelector('time').textContent,place:document.getElementById('where').textContent,
            clashes,
            invalid:/undefined|\[object Object\]|NaN|差额两千|选择岗位|顾律师|LD-01|加急费|制衣厂/.test(document.body.innerText),
            overflow:c.filter(e=>outside(e)||stuck(e)).map(e=>[e.id,box(e)]),
            text:v.hidden?null:box(v),drawer:a.hidden?null:box(a),scroll:a.hidden?0:a.scrollHeight-a.clientHeight,
            actors:window.studio?.cast.cast||[],location:window.studio?.cast.location||''}
        }''')
        result['frames'].append(dict(name=name,**info))
        assert not errors and not info['invalid'] and not info['overflow'] and not info['clashes'],(name,errors,info)
        if (name in shots or '*' in shots) and name not in taken:
            snap(p,dest,name)
            taken.add(name)
        return info
    def get():
        return p.evaluate('''()=>JSON.parse(sessionStorage.getItem(RotationSave.key))?.s''')
    def companion():
        if not agent:return
        if not p.is_visible('#conversation'):click('#companion')
        p.wait_for_function("document.querySelector('#profileLabel').innerText === '我的档案'")
        if loc('#consentAcceptBtn').count():
            click('#consentAcceptBtn')
            p.wait_for_selector('#consentBar',state='hidden')
        click('#closeChat')
    def restored():
        p.reload()
        ready()
        click('#continueStart')
        stage('play')
        companion()
        wait()
    def cross(going):
        k='outbound' if going else 'homebound'
        if not reduced:
            stage(k)
            p.wait_for_timeout(2875)
            check(k+('' if going else '-'+path))
        stage('desk' if going else 'night')
        wait()
    def phone():
        # Project the actual physical handset, not a screen-space fixture.
        pt=p.evaluate('''()=>{const v=new THREE.Vector3();studio.futurePhone.getWorldPosition(v);
             v.project(studio.camera);return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]}''')
        p.mouse.click(*pt)
    def fill(name,value):
        p.locator('#drawer [name="'+name+'"]').fill(value)
    taken=set()
    check('title')
    assert p.locator('#backdrop').count()==0 and p.is_visible('#entryPoster')
    assert not p.is_visible('#stage') and p.is_visible('#voiceChoice')
    if extra:
        click('#launch [data-action=help]')
        assert '鼠标' in p.locator('#logbook').inner_text()
        click('close')
    for cycle,path in enumerate(paths):
        print('Route',path,flush=True)
        track='M' if path.startswith('M') else 'L'
        if cycle:
            click('restart')
            click('new')
        else:
            if agent:
                click('#playNow')
                click('#chooseLook')
                click('#roomChat')
            else:click('#quickStart')
        stage('morning')
        if not result['engine']:result['engine']=device(p)
        companion()
        assert check('morning',True)['time']=='07:12'
        if extra and cycle==0:
            click('curtain')
            click('#tips')
            p.locator('#retain').check()
            assert p.evaluate('localStorage.getItem(RotationSave.key+".keep")==="1"')
            p.locator('#retain').uncheck()
            click('close')
            phone()
        else:
            click('phone')
        stage('mail')
        check('mail')
        click('depart')
        cross(True)
        assert check('desk')['actors']==['值班同事']
        if agent:
            click('orbi-pregame')
            p.wait_for_selector('#conversation')
            click('#closeChat')
        click('team:'+track)
        seq=[]
        stage('play')
        assert check('intro-'+track,True)['mode']=='brief'
        click('brief')
        for i,key in enumerate(PATHS[path],1):
            node=track+'0'+str(i)
            seq.append(node)
            data=check(node)
            assert data['node']==node and data['mode']=='task',data
            assert p.locator('#drawer .pick').count()==(5 if node=='L08' else 3)
            if i==2 and (extra or agent):
                click('open:compare')
                check(node+'-compare')
                click('clip:contract:0')
                click('open:report')
                fill('extra','核对原件 <em>只进本局手记</em>')
                click('back')
            if i==3 and extra and not agent and not cycle:
                restored()
                assert get()['id']==node
                check('restored-'+node)
            if track=='L':
                click('.scriptFull summary')
                assert p.locator('#drawer .scriptFull p').count()
                assert not p.locator('#drawer .scriptFull p img').count()
                click('.scriptFull summary')
                if i==6:assert p.locator('.originalChat p').count()==4
                if i==8:
                    assert p.is_visible('.caseResult')
                    expected={'E1':'和解','E2':'一审赢了','E3':'被驳回'}[path[:2]]
                    assert expected in p.inner_text('.caseResult')
            elif i in (4,5):assert p.is_visible('.wechat')
            click('pick:'+key)
            data=check(node+'-echo')
            assert data['mode']=='echo'
            if track=='M':
                assert p.locator('.pulseBtn').count()==15
                if extra:
                    for j in range(5):click('pulse:'+str(j)+':'+str((j+i)%3))
            click('next')
        stage('leave')
        check('leave-'+path)
        if extra or agent:
            click('history')
            p.locator('#logbook details summary').nth(1).click()
            assert '<em>只进本局手记</em>' in p.inner_text('#logbook')
            click('source:1:0')
            assert p.locator('#logbook mark').count()==1
            if 'quote-'+track in shots:snap(p,dest,'quote-'+track)
            click('close')
        click('return')
        cross(False)
        night=check('night-'+path,True)
        click('phone')
        stage('reflect')
        check('reflect-'+path)
        if track=='L':
            assert p.locator('fieldset.selfRate').count()==4
            if extra:
                for j,name in enumerate(('pressure','drain','engagement','control')):
                    click('survey:self_'+name+':'+str(j+1))
                p.select_option('[name=anchor_favorite]','S3')
                fill('self_note','比起开庭，我更喜欢安静地核对原件。')
        else:
            assert p.locator('details.talkBack').count()==5
            if extra:p.locator('.talkBack[open] textarea').first.fill('谈判有点紧张。')
        click('journal')
        p.wait_for_selector('#post[data-view=movie]')
        click('#movieSkip')
        p.wait_for_selector('#post[data-view=letter]')
        p.wait_for_function('!postSheet.classList.contains("unsealing")')
        assert p.locator('#postSheet .atlasPanel').count()==4
        assert '8 次决定' in p.inner_text('#postSheet')
        assert '只进本局手记' not in p.text_content('#postSheet')
        if 'report-'+path in shots:snap(p,dest,'report-'+path)
        click('post-close')
        stage('journal')
        check('journal-'+path,True)
        s=get()
        assert [a['id'] for a in s['path']]==seq and not s['gaps']
        assert ''.join(a['answer']['keys'][0] for a in s['path'])==PATHS[path]
        summary=p.evaluate('s=>RotationCore.outcome(s)',s)
        if track=='L':assert summary['code']==path[:2]
        with p.expect_download() as dl:click('#drawer [data-action=save]')
        txt=dest/(path+'-journal.txt')
        dl.value.save_as(txt)
        readback(txt)
        report=txt.read_text(encoding='utf-8-sig')
        assert summary['title'] in report and all(n in report for n in seq) and 'undefined' not in report
        if extra or agent:assert '<em>只进本局手记</em>' in report
        result['artifacts'].append(txt.name)
        answers={a['id']:a['answer']['keys'][0] for a in s['path']}
        result['paths'].append(dict(path=path,steps=seq,answers=answers,outcome=summary,
          conclusion=summary['title'],atHome=night['time'],stats=stats(p)))
        print(path,summary['title'],night['time'],flush=True)
    result['events']=p.evaluate('checkCalls')
    if not extra:
        for k in ['scene.enter','scene.reflect','scene.exit']:
            assert sum(e['type']==k for e in result['events'])==len(paths),k
        assert sum(e['type']=='scene.question' for e in result['events'])==sum(len(r['steps']) for r in result['paths'])
    assert not any(x in json.dumps(result['events'],ensure_ascii=False) for x in ('核对原件','只进本局手记','谈判有点紧张'))
    assert not errors
    save(dest/'play.json',result)
    print('PASS',len(result['frames']),'states;',len(result['paths']),'routes')
    return result

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('--entry',choices=['index.html','PLAY.html','../index.html','../PLAY.html'],default='index.html')
    a.add_argument('--paths',nargs='+',choices=list(PATHS),default=['E3','M'])
    a.add_argument('--shots',nargs='*',default=[])
    a.add_argument('--size',default='1440x900')
    a.add_argument('--scale',type=float,default=1)
    a.add_argument('--name',default='desk')
    a.add_argument('--channel',default='chrome',choices=['chrome','msedge'])
    a.add_argument('--extra',action='store_true')
    a.add_argument('--http',action='store_true')
    a.add_argument('--motion',action='store_true')
    a.add_argument('--isolated',action='store_true',help='copy just PLAY.html to an otherwise empty folder')
    args=a.parse_args()
    assert args.name.isidentifier() and not (args.http and '..' in args.entry)
    dest=Path('.qa-local/rotation')/args.name
    if args.isolated:
        assert not args.http and args.entry.endswith('PLAY.html')
        copy=dest/'only'/'PLAY.html'
        copy.parent.mkdir(parents=True,exist_ok=True)
        assert not set(copy.parent.iterdir())-{copy}
        copy.write_bytes(Path(args.entry).read_bytes())
        readback(copy)
        assert copy.read_bytes()==Path(args.entry).read_bytes()
    with desktop(channel=args.channel,http=args.http,reduced=not args.motion,
                 size=tuple(map(int,args.size.split('x'))),scale=args.scale) as (page,base):
        play(page,copy.resolve().as_uri() if args.isolated else base+args.entry,dest,args.paths,args.shots,args.extra,not args.motion)
