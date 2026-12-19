"""Check the game end of the upstream interface. No API, voice, DB or real user identity."""
from desktop import desktop,Path,act,snap,save,device,accept_offer
from route import selection
import argparse
DEST=Path('.qa-local/rounds/tryService')
# The browser is kept offline at the context boundary. Simulate an available
# endpoint in-process, not a server, and fail on any request not in the fixture.
SERVICE=r"""(()=>{
  let consent={decided:false,memory:false,profile:false,game:false};
  const calls=window.sampleCalls=[];
  const snap=()=>({user:{user_id:'local-test',consent},stats:{confirmed_count:1},
    dimensions:[{id:'area',label:'本地模拟',items:[{id:42,status:'confirmed',
     key:'记录',value:'<img src=x> 原样文字'}]}],memories:[],game_runs:[]});
  Object.defineProperty(navigator,'onLine',{get:()=>true});
  window.fetch=async(url,opts={})=>{
    const {pathname:path}=new URL(url,location.href);
    const body=JSON.parse(opts.body||'{}');
    delete body.user_id;
    calls.push({path,body});
    const json=obj=>new Response(JSON.stringify(obj),{headers:{'Content-Type':'application/json'}});
    if(path==='/api/health')return json({skill_loaded:true,llm_configured:true,llm_model:'模拟',api_key_configured:false});
    if(path==='/api/agent/bootstrap')return json({snapshot:snap(),llm_configured:true,llm_model:'模拟'});
    if(path==='/api/agent/profile')return json({snapshot:snap()});
    if(path==='/api/agent/consent'){
      if(window.holdConsent)await new Promise(resolve=>{window.releaseConsent=resolve});
      consent={...body,decided:true};return json({snapshot:snap()})
    }
    if(path==='/api/agent/chat')return new Response('event: delta\ndata: {"text":"仅在本机"}\n\nevent: done\ndata: {"reply":"模拟文字回执"}\n\n');
    if(path==='/api/agent/proactive')return json({message:'只测界面 · '+body.trigger});
    if(path==='/api/agent/game-events')return json({ok:true});
    throw Error(path)
  };
})()"""
def test(p,base,entry):
    key=p.keyboard.press
    def phase(label):
        p.wait_for_function("s=>document.body.dataset.phase===s",arg=label,timeout=45000)
        p.wait_for_function("!studio.moving")
    def audit():
        return p.evaluate("sampleCalls.filter(x=>x.path.endsWith('game-events')).map(a=>a.body.event_type)")
    p.add_init_script(SERVICE)
    p.goto(base+entry)
    p.wait_for_function('!!window.cinema',timeout=65000)
    p.wait_for_timeout(565)
    assert p.evaluate('!sampleCalls.length')
    p.click('#jobsStart');phase('jobs')
    key('Escape');phase('cover')
    p.click('#chatStart');phase('talk')
    act(p,'orbi-pregame')
    p.wait_for_selector('#conversation:visible')
    assert '先听当事人' in p.inner_text('#history')
    assert not p.is_visible('#voiceBar')
    p.click('#voiceCfgBtn')
    assert p.evaluate('!sampleCalls.length')
    snap(p,DEST,'01-local')
    p.click('#connectAgent')
    p.wait_for_selector('#consentBar:visible')
    assert p.is_visible('#voiceBar')
    assert p.evaluate("sampleCalls.map(a=>a.path)")==['/api/health','/api/agent/bootstrap']
    p.click('#voiceCfgBtn')
    snap(p,DEST,'02-consent')
    p.click('#profile')
    assert '<img src=x>' in p.inner_text('#profileBody') and not p.locator('#profileBody img').count()
    snap(p,DEST,'03-sample')
    key('Escape')
    assert p.is_visible('#conversation')
    p.fill('#sayText','本机接口检查')
    key('Enter')
    p.wait_for_function("document.querySelector('#history').innerText.includes('模拟文字回执')")
    assert p.evaluate("sampleCalls.find(x=>x.path.endsWith('/chat')).body.scene===''")
    key('Escape')
    act(p,'job-0');phase('jobs')
    accept_offer(p,'person');phase('brief')
    act(p,'begin');phase('read');act(p,'ask-0')
    assert audit()==[],audit()
    assert not p.locator('video').count()
    p.click('#companion')
    p.click('#consentAcceptBtn')
    p.wait_for_selector('#consentBar',state='hidden')
    p.click('#closeChat')
    act(p,'ask-1');act(p,'ask-1')
    key('2');phase('read')
    selection(p,'chat',1,1);act(p,'take-chat')
    act(p,'compare');act(p,'pair-contract');phase('compare')
    key('5');phase('report')
    p.check('[data-r="0"]')
    p.fill('#memo','仅本机保留，测试未同步的私人底稿。')
    act(p,'deliver');phase('review')
    act(p,'after');phase('evening')
    act(p,'orbi-debrief')
    p.wait_for_function("document.querySelector('#history').innerText.includes('只测界面 · post_game')")
    snap(p,DEST,'04-return',450)
    events=audit()
    assert events==['scene.question','scene.compare','scene.handoff','scene.reflect'],events
    assert p.evaluate("!JSON.stringify(sampleCalls).includes('测试未同步') && !JSON.stringify(sampleCalls).includes('memoExcerpt')")
    # Do not rely on network latency: leave revocation in flight, try a local
    # choice immediately, then explicitly disconnect before the reply arrives.
    p.evaluate('window.holdConsent=true')
    p.click('#profile');p.click('[data-ptab=privacy]')
    p.uncheck('#chkConsentGame')
    p.wait_for_function('!!window.releaseConsent')
    key('Escape');key('Escape')
    act(p,'pref-0')
    assert audit()==events
    p.click('#companion')
    p.click('#voiceCfgBtn');p.click('#connectAgent')
    p.evaluate('releaseConsent()')
    p.wait_for_timeout(200)
    assert not p.is_visible('#voiceBar') and not p.is_visible('#profileBadge')
    assert p.inner_text('#profileLabel')=='我的信息'
    p.click('#closeChat')
    act(p,'pref-1')
    assert audit()==events
    assert p.evaluate("!sampleCalls.find(x=>x.path.includes('call'))")
    save('qa/metrics/main-bridge.json',dict(entry=entry,device=device(p),mock=True,actualNetwork=False,
      beforeConnect=0,beforeGrant=0,authorized=events,pendingRevoke=0,lateReplyIgnored=True,afterDisconnect=0,includesMemo=False,streamChat=True,escaped=True))
    print('PASS local first, explicit connect, profile text-only, streaming, game consent gate, no draft upload, disconnect')

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--entry',choices=('index.html','PLAY.html'),default='PLAY.html')
    opts=args.parse_args()
    with desktop(size=(1024,810)) as (p,base):
        errors=[]
        p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
        try:
            test(p,base,opts.entry)
            assert not errors,errors
        except Exception:
            snap(p,DEST,'issue')
            print(p.evaluate("({phase:document.body.dataset.phase,calls:window.sampleCalls?.map(x=>x.path)})"),errors)
            raise
