"""Desktop report-library, audio-lifetime and SSE tests; no user profile, real mic or network."""
import argparse
from desktop import sync_playwright,Path,save,snap,json

FIXTURE="""()=>{
 const s=RotationCore.fresh();
 s.stage='desk';RotationCore.start(s,'M');s.mode='task';
 for(const key of 'ACABBCAC'){s.draft.keys=[key];RotationCore.submit(s);RotationCore.advance(s)}
 s.stage='journal';s.letterId='qa-test-0001';
 s.replies.M08='我当时在想一个折中的办法。';
 s.visits=[{date:'2026-11-19',text:'我在律所做了一个月尽调。',advice:'试试交叉核对。',action:'找导师核对一张表。'}];
 const row={s,profile:{name:'小晴',interest:'公益',goal:'想试试谈判'},date:'2026-11-19',stamp:'first'};
 localStorage.setItem(PairVisit.key,JSON.stringify([row]));
 dispatchEvent(new StorageEvent('storage',{key:PairVisit.key}))
}"""
MIC="""()=>{
 window.tracks=[];window.recognitions=[];window.modeTest='normal';
 const capture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
 navigator.mediaDevices.getUserMedia=async options=>{
  if(modeTest==='denied')throw new DOMException('Test','NotAllowedError');
  const s=await capture(options);tracks.push(...s.getTracks());
  if(modeTest==='late')await new Promise(allow=>window.grant=allow);
  return s
 };
 window.SpeechRecognition=class{
  static async available(opts){return modeTest==='cloud'?'unavailable':'available'}
  set processLocally(value){this.offline=value}
  get processLocally(){return !!this.offline}
  start(track){
   if(!track||track.kind!=='audio')throw Error('audio only');
   recognitions.push(this);
   this.onresult({results:[[{transcript:'我最近参加了公益调解，想再试试。'}]]})
  }
  abort(){this.aborted=true}
  stop(){this.done=true}
 }
}"""
def run(br,url,dest,game_consent):
    context=br.new_context(viewport={'width':1280,'height':720},reduced_motion='reduce')
    p=context.new_page()
    errors=[];requests=[];chats=[]
    p.set_default_timeout(6500)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script('('+MIC+')()')
    def stub(route):
        req=route.request
        path=req.url.split('?')[0]
        headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS',
                 'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Private-Network':'true'}
        if req.method=='OPTIONS':return route.fulfill(status=204,headers=headers)
        if not path.startswith('http://127.0.0.1:8000/api/'):
            errors.append('unexpected nonlocal HTTP request');return route.abort()
        requests.append(path.rsplit('/',1)[1])
        if path.endswith('/health'):
            return route.fulfill(json={'llm_configured':True,'skill_loaded':True},headers=headers)
        if path.endswith('/bootstrap'):
            user={'consent':{'game':game_consent,'memory':False,'decided':True}}
            return route.fulfill(json={'llm_configured':True,'snapshot':{'user':user,'stats':{}}},headers=headers)
        if path.endswith('/chat'):
            chats.append(req.post_data_json)
            if len(chats)==3:return route.fulfill(status=503,body='offline',headers=headers)
            line='从上一次谈判里挑一段，请同学交换立场。<b>继续</b>'
            body='event: delta\ndata: '+json.dumps({'text':'从上一次'})+'\n\nevent: done\ndata: '+json.dumps({'reply':line})+'\n\n'
            return route.fulfill(body=body,content_type='text/event-stream',headers=headers)
        errors.append('unexpected endpoint: '+path);route.abort()
    context.route('http://**/*',stub);context.route('https://**/*',stub)
    p.goto(url,wait_until='domcontentloaded')
    p.evaluate(FIXTURE)
    assert not requests and not p.evaluate('!!window.walker')
    p.click('#archiveButton')
    assert '第 2 版' in p.inner_text('#postSheet')
    def visit():
        p.click('[data-action=post-visit]')
        assert '找导师核对' in p.inner_text('#pairLog')
    visit()
    speak=p.locator('#pairVisit [data-dictate]')
    if game_consent:
        p.evaluate("modeTest='denied'");speak.click()
        p.wait_for_function("document.querySelector('#pairVisit .reviewVoice small').innerText.includes('权限')")
        assert not p.is_disabled('#pairWords')
        p.evaluate("modeTest='late'");speak.click()
        p.wait_for_function('!!window.grant')
        p.keyboard.press('Escape')
        p.evaluate('grant()');p.wait_for_function("tracks.every(t=>t.readyState==='ended')")
        visit()
        p.evaluate("modeTest='normal'");speak.click()
        p.wait_for_function("pairWords.value.includes('公益调解')")
        assert p.evaluate("recognitions.at(-1).processLocally&&tracks.at(-1).readyState==='live'")
        p.fill('#pairWords','我校对过了这条公益调解记录。')
        p.evaluate("recognitions.at(-1).onresult({results:[[{transcript:'晚到的转写'}]]})")
        assert '校对过' in p.input_value('#pairWords')
        p.wait_for_timeout(480)
        speak.click()
        p.wait_for_selector('#pairVisit audio')
        assert p.evaluate("tracks.every(t=>t.readyState==='ended')&&recognitions.at(-1).done")
        assert p.evaluate("async()=> (await(await fetch(document.querySelector('#pairVisit audio').src)).blob()).size>100")
        snap(p,dest,'voice-checked')
        p.click('#pairSend')
        assert '校对过' in p.input_value('#pairSummary')
        assert not requests
        assert not p.locator('#pairVisit audio').count()
        assert '校对过' not in p.evaluate('localStorage.getItem(PairVisit.key)')
        p.evaluate("modeTest='cloud'")
        speak.click()
        p.wait_for_function("document.querySelector('#pairVisit .reviewVoice small').innerText.includes('无本机')")
        assert p.evaluate('recognitions.length===1')
        speak.click()
        p.check('#allowSpeech');speak.click()
        p.wait_for_function("recognitions.length===2 && !recognitions.at(-1).processLocally")
        p.keyboard.press('Escape')
        assert p.evaluate("tracks.every(t=>t.readyState==='ended')")
        assert not requests
        visit()
        print('PASS: mic denied, late grant, active recording, local transcript, edit, replay, explicit online recognition opt-in, release',flush=True)
    p.click('#pairOnline')
    p.wait_for_function("pairOnline.innerText.includes('改用本机')")
    assert requests==['health','bootstrap'],requests
    p.fill('#pairWords','后来我参与了谈判，想了解另一个角度。')
    p.click('#pairSend')
    p.wait_for_function("pairAdvice.value.includes('交换立场')")
    assert not p.locator('#pairLog p b').count()
    assert chats[0]['mode']=='returning'
    assert bool(chats[0]['scene'])==game_consent
    if game_consent:assert '找导师核对' in chats[0]['scene']
    assert chats[0]['ephemeral_history']==[]
    p.fill('#pairWords','我还能怎么试？');p.click('#pairSend')
    p.wait_for_function("!pairSend.disabled")
    assert [t['role'] for t in chats[1]['ephemeral_history']]==['user','assistant']
    p.fill('#pairWords','最近加班让我很累。');p.click('#pairSend')
    p.wait_for_function("pairNet.innerText.includes('本机建议')")
    assert '时间可控' in p.input_value('#pairAdvice')
    p.fill('#pairAction','请同学跟我一起试一周。')
    p.click('#pairCommit')
    assert '第 3 版' in p.inner_text('#postSheet')
    disk=p.evaluate('localStorage.getItem(PairVisit.key)')
    assert '跟我一起试' in disk and not any(x in disk for x in ('blob:','base64','audio/webm','晚到的转写'))
    p.click('[data-store-letter]');p.click('[data-pair=drop]')
    assert not p.evaluate('localStorage.getItem(PairVisit.key)')
    p.click('[data-action=post-close]')
    assert not p.is_visible('#archiveButton')
    assert not errors,errors
    print('PASS: local SSE adapter, game consent',game_consent,'returning turns, error fallback, update, deletion',flush=True)
    context.close()
    return {'requests':requests,'chats':len(chats),'share':game_consent,'errors':errors}

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('name');a.add_argument('--channel',default='chrome')
    a.add_argument('--entry',default='PLAY.html')
    args=a.parse_args()
    assert args.name.isidentifier()
    dest=Path('.qa-local/pair-1219')/args.name
    with sync_playwright() as pw:
        br=pw.chromium.launch(channel=args.channel,headless=True,args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        try:
            results=[run(br,Path(args.entry).resolve().as_uri(),dest,consent) for consent in (True,False)]
            save(dest/'checks.json',results)
        except BaseException:
            for c in br.contexts:
                for p in c.pages:
                    print(p.inner_text('body')[-760:]);snap(p,dest,'failure')
            raise
        finally:br.close()
