"""Desktop mouse-only production walkthroughs. Uses the existing local desktop fixture."""
import argparse
from desktop import desktop, device, stats, snap, save, readback, Path, json, ROOT

# Test expectations only. These are not loaded by the game entry.
PATHS = {
 'E1': dict(L11='A'),
 'E2': dict(L11='B'),
 'E3': dict(L11='C',L17='B'),
 'E4': dict(L07='B',L11='C',L13='B',L17='B'),
 'E5': dict(L07='B',L11='C',L17='B'),
 'E6': dict(L11='C',L17='A'),
 'E6-16':dict(L07='B',L11='C',L13='B',L17='A'),
 'E6-10':dict(L07='B',L11='C',L13='A',L17='A'),
 'M-A':dict(M01='D',M17='A',M19='A',M20='A'),
 'M': dict(M02='ABCF',M03='ABCDEH',M04='C',M05='B',M06='B',M09='ABD',M11='BD',M12='C',M14='B',M16='C',M17='B',M18='ABD',M19='B',M20='E'),
 'M+':dict(M02='DE',M03='EF',M05='C',M07='C',M08='B',M09='BH',M10='C',M11='AC',M12='A',M17='C',M18='AC',M19='C',M20='D')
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
        p.wait_for_function('!!window.walker || document.body.classList.contains("unavailable")',timeout=80000)
        assert p.locator('#startupError').is_hidden(),errors
        # This server serves static files, not the teammate's voice API. Use
        # the player's silent-start control, including after reload. Never
        # change the opt-in flow for agent_journey or intercept a response.
        if not agent and p.locator('#voiceOpt').is_visible():
            p.locator('#voiceOpt').uncheck()
            assert not p.locator('#voiceOpt').is_checked()
    ready()
    result=dict(engine=device(p),paths=[],frames=[],artifacts=[])
    print('Testing',url[:165],result['engine'],flush=True)
    def loc(a):
        return p.locator(a if a.startswith(('#','.','[')) else '[data-action="'+a+'"]').filter(visible=True).first
    def click(a):
        loc(a).click(timeout=6000)
        assert not errors,errors
    def stage(at):
        p.wait_for_selector('body[data-stage="'+at+'"]',timeout=30000)
        assert not errors,errors
    def wait():
        p.wait_for_function('!studio.moving',timeout=12000)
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
            invalid:/undefined|\[object Object\]|NaN|差额两千|选择岗位|顾律师|LD-01/.test(document.body.innerText),
            overflow:c.filter(e=>outside(e)||stuck(e)).map(e=>[e.id,box(e)]),
            text:v.hidden?null:box(v),drawer:a.hidden?null:box(a),scroll:a.hidden?0:a.scrollHeight-a.clientHeight,
            actors:studio.cast.cast,location:studio.cast.location}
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
        p.wait_for_function("document.querySelector('#profileLabel').innerText === '我的档案'")
        if loc('#consentAcceptBtn').count():
            click('#consentAcceptBtn')
            p.wait_for_selector('#consentBar',state='hidden')
        click('#closeChat')
    def restored():
        p.reload()
        ready()
        click('#continueStart')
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
            click('#playNow')
        stage('morning')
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
        for loop in range(23):
            stage('play')
            data=p.evaluate('Object.assign({},document.body.dataset)')
            node=data['node']
            assert node and node[0]==track and node not in seq,(path,node,seq)
            seq.append(node)
            print(node,end=' ',flush=True)
            if data['mode']=='write':
                check(node+'-draft')
                if extra and node=='L02':
                    fill('note','留稿 <em>保留原文</em> & 确认时间')
                    click('open:compare')
                    check('L02-compare',True)
                    click('clip:contract:0')
                    click('open:report')
                    fill('extra','核对绿勾和原机')
                    check('L02-report',True)
                    click('back')
                    assert '<em>' in loc('[name="note"]').input_value()
                    click('note')
                else:
                    click('skipNote')
            info=check(node)
            assert info['mode']=='task',info
            if extra and node in ('L01','M01','M13','M15','M11','M09'):
                click('#tips')
                assert loc('#logbook .operation').count()
                click('close')
            answer=PATHS[path].get(node,'B' if path=='E6' else 'A')
            if node=='L17' and path.startswith('E6'):
                click('open:compare')
                amt={'E6':'28','E6-16':'16','E6-10':'10'}[path]
                assert '最后报价：'+amt+' 万元' in loc('#drawer').inner_text()
                click('back')
                check('offer-'+path)
            if extra and node in ('L18','L19'):
                click('transcript')
                assert ('六段语音' if node=='L18' else '应收清单') in loc('#logbook').inner_text()
                click('close')
            if extra and node=='M18':
                click('diff')
                assert loc('#drawer mark').inner_text()=='尽合理努力'
                click('diff')
                click('open:compare')
                click('diff')
                assert '尽合理努力' in loc('#drawer mark').inner_text()
                click('back')
            if node in ('M02','M03','M09','M11','M18'):
                if extra and node=='M02':
                    click('submit')
                    assert '请先' in loc('#toast').inner_text()
                    check('M02-empty')
                    click('toggle:E')
                    assert p.locator('#toast').is_hidden()
                    click('submit')
                    click('retry')
                    click('toggle:E')
                for letter in answer:click('toggle:'+letter)
                if extra and node=='M09':
                    click('.item details summary')
                    loc('.item textarea').fill(' ')
                    click('submit')
                    assert loc('#drawer textarea[aria-invalid=true]').count()
                    check('M09-empty')
                    loc('.item textarea').fill('补充原件和签字页')
                    assert p.locator('#toast').is_hidden()
                    assert loc('.item:has(textarea) > span').inner_text()=='补充原件和签字页'
                    check('M09-edit')
                    click('open:report')
                    fill('extra','只留在我的便签')
                    click('back')
                    assert loc('.item textarea').input_value()=='补充原件和签字页'
                    click('.supplement summary')
                    fill('supplement','另要一份决议附件')
                    top=p.locator('#drawer').evaluate('e=>e.scrollTop')
                    assert top>0 and str(len(answer)+1) in loc('#choiceCount').inner_text()
                    click('#nextAction button[data-action="open:report"]')
                    assert loc('[name=extra]').input_value()=='只留在我的便签'
                    click('back')
                    assert abs(top-p.locator('#drawer').evaluate('e=>e.scrollTop'))<2
                    assert loc('[name=supplement]').input_value()=='另要一份决议附件'
                    restored()
                    assert loc('.checkRow[aria-pressed=true]').count()
                    assert get()['draft']['supplement']=='另要一份决议附件'
                    assert get()['draft']['extra']=='只留在我的便签'
                if extra and node=='M11':
                    fill('note','需一并核查')
                    check('M11-mark')
                click('submit')
            elif node in ('M13','M15'):
                for i in range(4):
                    if extra and i in (0,2):
                        click('submit')
                        missing={'M13':['事实','风险'],'M15':['重大客户控制权变更限制','历史担保可能存续']}[node][i//2]
                        assert '「'+missing+'」还空着' in loc('#toast').inner_text()
                        assert loc('#drawer [aria-invalid=true]').count()
                        check(node+('-empty' if not i else '-partial'))
                    if node=='M13':click('row:'+str(i)+':'+('1' if path=='M+' else '0'))
                    else:loc('[name="rows:'+str(i)+'"]').select_option(str((i+(1 if path=='M+' else 0))%4))
                    assert p.locator('#toast').is_hidden()
                check(node+'-filled')
                assert not loc('#drawer [aria-invalid=true]').count()
                click('submit')
            else:
                if extra and node=='M10':
                    click('open:work')
                    click('#pin-bank')
                    receipt=loc('#drawer .orig').inner_text()
                    assert '另要一份决议附件' in receipt and '只留在我的便签' not in receipt
                    click('back')
                click('pick:'+answer)
            after=check(node+'-echo')
            assert after['mode']=='echo',after
            if extra and node in ('M01','L01'):
                click('.ratingBox summary')
                click('rate:will:5')
                click('rate:cost:4')
                check('rating')
            if extra and node=='L02':
                restored()
                assert get()['draft']['clips'] and get()['draft']['extra']=='核对绿勾和原机'
                assert loc('#drawer em').count()==0
                assert get()['mode']=='echo'
            click('next')
            if node in ['L12','L17','M20']:
                stage('leave')
                check('leave-'+path)
                click('return')
                cross(False)
                night=check('night-'+path)
                assert night['sky']=='night',night
                if extra:phone()
                else:click('phone')
                if node=='M20':
                    stage('call')
                    check('reply-'+path)
                    if extra:fill('postscript','核对授权再发')
                    click('reply' if extra else 'later')
                    break
            elif node=='L19':break
        stage('reflect')
        check('reflect-'+path)
        if extra:
            click('.extraHour summary')
            click('again:0')
        def open_letter():
            p.wait_for_selector('#post[open]')
            click('#movieSkip')
            assert len(p.locator('.pathGrid article').all())==3
            click('post-close')
        if agent:
            with p.expect_response(lambda r:r.url.endswith('/game-events') and
                    r.request.post_data_json['event_type']=='scene.reflect') as event:
                click('journal')
            run=event.value.json()['game_run']
            assert run['pack_id']=='ORBIT-'+track and run['status']=='evening'
            assert run['draft_count'] and run['asked'] and run['pref'],run
            if track=='L':
                assert run['pairs'] and run['evidence_count'] and not run['memo_excerpt'],run
            open_letter()
            click('orbi-debrief')
            p.wait_for_selector('#conversation')
            click('#profile')
            click('[data-ptab=memories]')
            p.get_by_text(run['pack_title'],exact=True).first.wait_for()
            snap(p,dest,'history-'+track)
            click('#closeChat')
            print('PASS authorized debrief',track,run['draft_count'],len(run['asked']))
        else:
            click('journal')
            open_letter()
        stage('journal')
        check('journal-'+path,True)
        s=get()
        assert s['stage']=='journal' and [q['id'] for q in s['path']]==seq
        summary=p.evaluate('s=>RotationCore.outcome(s)',s)
        if track=='L':
            assert path.partition('-')[0]==summary['id'],summary
            if path.startswith('E6'):
                assert [summary['received'],summary['unpaid']]=={'E6':[280000,0],'E6-16':[160000,0],'E6-10':[100000,50000]}[path]
        else:assert seq==['M%02d'%i for i in range(1,21)] and ('21:25' if path=='M' else '22:10')==night['time']
        if extra:
            click('history')
            assert p.locator('#logbook details').count()==len(seq)
            click('#logbook details summary')
            assert p.locator('#logbook details').first.get_attribute('open') is not None
            click('source:0')
            assert loc('#logbook .orig').count() and not loc('#logbook button[data-action^="clip:"]').count()
            click('history:0')
            if track=='L':
                p.locator('#logbook details summary').nth(1).click()
                click('source:1:0')
                assert '变更单' in loc('#logbook mark').inner_text()
                check('quote-L02')
                click('history:1')
            click('close')
        with p.expect_download() as dl:click('save')
        txt=dest/(path+'-journal.txt')
        dl.value.save_as(txt)
        readback(txt)
        report=txt.read_text(encoding='utf-8-sig')
        assert summary['title'] in report and seq[-1] in report and not 'undefined' in report
        if extra:
            assert '再做意愿 5' in report
            if track=='L':assert '留稿 <em>' in report and '核对绿勾和原机' in report
            else:assert all(t in report for t in ['补充原件和签字页','另要一份决议附件','只留在我的便签','核对授权再发'])
        result['artifacts'].append(txt.name)
        answers={a['id']:''.join(a['answer']['keys']) or a['answer']['rows'] for a in s['path']}
        result['paths'].append(dict(path=path,steps=seq,answers=answers,outcome=summary,
          conclusion=summary['title'],atHome=night['time'],stats=stats(p)))
        print('\n',path,summary['title'],night['time'],flush=True)
    result['events']=p.evaluate('checkCalls')
    if not extra:
        for k in ['scene.enter','scene.reflect','scene.exit']:
            assert sum(e['type']==k for e in result['events'])==len(paths),k
        assert sum(e['type']=='scene.question' for e in result['events'])==sum(len(r['steps']) for r in result['paths'])
    assert not errors
    save(dest/'play.json',result)
    print('PASS',len(result['frames']),'states;',len(result['paths']),'routes')
    return result

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('--entry',choices=['index.html'],default='index.html')
    a.add_argument('--paths',nargs='+',choices=list(PATHS),default=['E3','M'])
    a.add_argument('--shots',nargs='*',default=[])
    a.add_argument('--size',default='1440x900')
    a.add_argument('--scale',type=float,default=1)
    a.add_argument('--name',default='desk')
    a.add_argument('--channel',default='chrome',choices=['chrome','msedge'])
    a.add_argument('--extra',action='store_true')
    a.add_argument('--http',action='store_true')
    a.add_argument('--motion',action='store_true')
    a.add_argument('--isolated',action='store_true',help='copy just index.html to an otherwise empty folder')
    args=a.parse_args()
    assert args.name.isidentifier() and not (args.http and '..' in args.entry)
    dest=Path('.qa-local/rotation')/args.name
    if args.isolated:
        assert not args.http and args.entry.endswith('index.html')
        copy=dest/'only'/'index.html'
        copy.parent.mkdir(parents=True,exist_ok=True)
        assert not set(copy.parent.iterdir())-{copy}
        copy.write_bytes(Path(args.entry).read_bytes())
        readback(copy)
        assert copy.read_bytes()==Path(args.entry).read_bytes()
    with desktop(channel=args.channel,http=args.http,reduced=not args.motion,
                 size=tuple(map(int,args.size.split('x'))),scale=args.scale) as (page,base):
        play(page,copy.resolve().as_uri() if args.isolated else base+args.entry,dest,args.paths,args.shots,args.extra,not args.motion)
