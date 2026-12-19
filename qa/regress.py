"""Offline alternative branches, input priority, imported pack boundary and local attachments."""
from route import *
from playwright.sync_api import expect
def run(p,base):
 p.set_default_timeout(14500)
 p.goto(base+'index.html');start(p)
 wait=p.wait_for_timeout
 def go(name):act(p,name)
 def key(k):p.keyboard.press(k)
 def text(sel='#drawer'):return p.inner_text(sel)
 def phase(v):expect(p.locator('body')).to_have_attribute('data-phase',v,timeout=14000)
 def mesh(node):
  x,y=p.evaluate("""name=>{
   const o=studio.scene.getObjectByName(name);
   const v=o.localToWorld(new THREE.Vector3(0,.03,0)).project(studio.camera);
   return [innerWidth*(1+v.x)/2,innerHeight*(1-v.y)/2]
  }""",node)
  p.mouse.click(x,y)
  return x,y
 p.evaluate("""()=>{
 window.events=[];
 addEventListener('trial:game',e=>events.push(e.detail));
 window.voice=(type,payload={},sid)=>dispatchEvent(new CustomEvent('trial:voice',{detail:{
 version:1,type,payload,session:sid||events.findLast(e=>e.type==='call.request').session}}))
 }""")
 wait(630)
 p.click('#mute');p.click('#still')
 p.click('#pet');go('hidepet')
 p.wait_for_selector('#pet',state='hidden')
 assert p.is_visible('#petBack') and not p.is_visible('#pet')
 p.click('#petBack')
 # The pre-shift explainer becomes the mail replay after work. Exercise its
 # manual v1 option now, not on a restored evening save.
 p.click('#chatStart');phase('talk');go('voice')
 assert p.evaluate("events.at(-1).payload.opening==='orbi'")
 p.evaluate("voice('call.error')")
 assert '未连接语音' in text()
 go('home');phase('cover')
 p.click('#start');phase('phone');wait(2020)
 assert '未连接语音' in text()
 p.evaluate("voice('call.ready');voice('call.caption',{text:'过期字幕'})")
 assert '过期字幕' not in text()
 key('Escape');phase('cover')
 p.click('#start');phase('phone')
 p.evaluate("""()=>{
 voice('call.ready');voice('call.caption',{text:'模拟接管'});
 voice('call.caption',{text:'错误会话'},'other')
 }""")
 assert text('#subtitles')=='模拟接管'
 p.evaluate("""()=>{
 voice('context.ready',{startAt:'material',summary:'材料优先',packId:'missing'});
 voice('context.ready',{startAt:'person',summary:'重复'});voice('call.caption',{text:'已过时'})
 }""")
 assert '材料优先' in text() and '未加载' in text() and '重复' not in text()
 go('material');phase('brief');go('begin')
 assert '劳动合同' in text()
 assert p.evaluate("events.map(e=>e.type).join(',')")=='call.request,call.stop,call.request,call.stop,call.request,call.stop,scene.enter,scene.focus'
 print('PASS optional phone, timeout, stale/wrong/repeated sessions, explicit confirmation, material first')
 key('Escape');phase('work')
 # Drag out and back without selecting anything; view reset and real mesh targets.
 p.mouse.move(355,600);p.mouse.down();p.mouse.move(822,388,steps=12);p.mouse.move(355,600,steps=10);p.mouse.up()
 phase('work')
 p.mouse.move(820,400);p.mouse.wheel(0,-85);wait(250)
 p.click('#reset');phase('work')
 key('5');go('deliver');assert '原话' in text('#toast')
 key('Escape')
 assert '已摘录 0' in text('#status')
 key('2');selection(p,'chat',0,1);go('take-chat')
 assert p.locator('mark').count()==2
 go('remove-chat');assert not p.locator('mark').count()
 go('undo');assert p.locator('mark').count()==2
 go('zoom');go('plain')
 assert p.locator('mark').count()==2
 p.set_viewport_size(dict(width=1280,height=720))
 assert p.locator('mark').count()==2
 go('plain');key('3')
 assert '1/2' in text('[data-a=page-contract]')
 go('page-contract')
 assert '2/2' in text('[data-a=page-contract]')
 key('5')
 p.fill('#memo','编辑手记')
 key('End');p.keyboard.type(' 12345');phase('report')
 key('Control+z');assert p.input_value('#memo')=='编辑手记'
 p.check('[data-r="1"]');go('deliver');phase('review')
 assert '尚未引用' in text()
 assert not p.evaluate("events.some(e=>JSON.stringify(e).includes('陈经理')||JSON.stringify(e).includes('编辑手记'))")
 print('PASS drag return, no false pickup, multi-paragraph, zoom, remove/undo, input priority, minimum handoff, bridge minimization')
 p.reload();start(p);phase('cover')
 assert '下班回家' in text('#cover')
 p.click('#chatStart');phase('jobs')
 assert '回律所继续实习' in text()
 go('home');phase('cover')
 def pack(data):
  p.set_input_files('#inFile',dict(name='fixture.json',mimeType='application/json',buffer=json.dumps(data,ensure_ascii=False).encode()))
  wait(170)
 def template():return json.loads(Path('content/template.json').read_text('utf8'))
 for key_,value in [('evidence',[]),('requests',{}),('ask',[[1,2]]),('version',{}),('quote',200)]:
  q=template()
  if key_=='quote':q['evidence'][1]['quote']=value
  else:q[key_]=value
  pack(q)
  assert '失败' in text('#toast') and p.evaluate("LESSON.id")== 'LD-01'
 q=template()
 q['version']='2.0'
 q['title']='<img src=x onerror="window.testError=true">'
 q['evidence'][1].update(version='A',page='附录甲',lines=['第'+str(i+1)+'段　'+'文字'*175 for i in range(24)])
 p.once('dialog',lambda d:d.dismiss());pack(q)
 assert p.evaluate("LESSON.id")== 'LD-01'
 p.once('dialog',lambda d:d.accept());pack(q)
 p.wait_for_function("LESSON.id==='TEMPLATE-01'")
 p.click('#still');wait(240);mesh('FuturePhone');phase('jobs')
 accept_offer(p,'person');phase('brief')
 assert '<img' in text() and not p.evaluate('window.testError') and '周予宁' not in text()
 go('begin');assert '来访人甲' in text()
 key('3')
 assert '劳动合同' not in text()
 p.locator('[data-line="23"]').scroll_into_view_if_needed()
 selection(p,'contract',23,23,'文字文字');go('take-contract')
 assert p.inner_text('mark')=='文字文字'
 key('5');assert '附录甲' in text() and '2.0' in text()
 go('trace-contract')
 assert p.evaluate("""()=>{const a=document.querySelector('mark').getBoundingClientRect(),b=document.querySelector('.original').getBoundingClientRect();return a.y>=b.top-1&&a.y<b.bottom}""")
 print('PASS pack validation, cancellation, escaping, long source, version and page trace')
 # Synthetic render buffers only: no files imported from outside the project.
 p.context.set_offline(True)
 t=p.context.browser.new_page();t.context.set_offline(True);t.set_content('<p>Only a synthetic attachment</p>')
 formats=[('png',t.screenshot(type='png')),('jpeg',t.screenshot(type='jpeg')),('pdf',t.pdf())]
 t.close()
 for ext,data in formats:
  f=dict(name='test.'+ext,mimeType='application/pdf' if ext=='pdf' else 'image/'+ext,buffer=data)
  p.set_input_files('#paperAttach',f)
  p.wait_for_selector('#reading[open]')
  if ext!='pdf':p.wait_for_function('document.querySelector("#pagebody img").naturalWidth>0')
  else:assert p.locator('#pagebody object').count()==1
  if ext=='jpeg':key('c')
  else:p.click('#readingChat')
  p.wait_for_selector('#reading #conversation')
  p.fill('#sayText','我该做什么？');key('Enter')
  assert p.is_visible('#reading #pet') or p.wait_for_selector('#reading #pet')
  key('Escape')
  assert p.is_visible('#reading') and not p.is_visible('#conversation') and p.locator('#pet').count()==1
  key('Escape');phase('read')
  p.wait_for_selector('#reading',state='hidden')
  assert p.inner_text('mark')=='文字文字'
 p.set_input_files('#paperAttach',dict(name='wrong.html',mimeType='text/html',buffer=b'Test'))
 assert '25 MB' in text('#toast')
 print('PASS JPEG/PNG decoded, local PDF container + return, invalid type, excerpt remains unchanged')
 p.reload();start(p);phase('cover')
 assert p.evaluate('LESSON.id')=='LD-01'
 p.click('#skip');accept_offer(p,'material');phase('brief');go('begin')
 assert not p.locator('mark').count()
 print('PASS refresh reset')
if __name__=='__main__':
 with desktop(reduced=True) as (p,base):
  try:run(p,base)
  except Exception:
   snap(p,'.qa-local','failure-extra')
   raise
