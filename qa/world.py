"""第一人称路线、开场对话与桌面恢复。直接使用键鼠，不写入游戏状态。"""
from desktop import *
width=int(sys.argv[1]) if len(sys.argv)>1 else 1440
height={1280:720,1440:900,1920:1080}[width]
source='src' in sys.argv
dest=Path('.qa-local/roam') if source else Path('qa/shots/bay-'+str(width))
with desktop(size=(width,height)) as (p,base):
    p.goto(base+('index.html' if source else 'PLAY.html'))
    p.wait_for_function("!!window.cinema")
    print('first',p.locator('body').get_attribute('data-phase'),p.locator('button:visible').all_text_contents())
    assert set(p.locator('button:visible').evaluate_all('els=>els.map(e=>e.id)'))=={'playNow','jobsStart','freeStart','mute','still'}
    assert not p.is_visible('#continueStart') and p.is_enabled('#playNow')
    print(device(p),stats(p))
    snap(p,dest,'00-title',430)
    p.click('#playNow')
    p.wait_for_function('cinema.status.time>.23')
    p.click('#skipFilm')
    assert p.evaluate('walker.active && !walker.guiding && cinema.status.transfers===1')
    p.click('#companion')
    snap(p,dest,'01-orbi',1040)
    def choose(name):p.get_by_role('button',name=name,exact=True).click()
    def say(value):
        p.fill('#sayText',value)
        p.press('#sayText','Enter')
    choose('我的信息');choose('填写称呼');say('小周')
    choose('我的信息');choose('填写年级/阶段');say('在校学习')
    assert '小周' in p.inner_text('#history') and '在校学习' in p.inner_text('#history')
    choose('帮我带路')
    assert p.get_by_role('button',name='湾畔律所',exact=True).is_visible()
    snap(p,dest,'02-plan',690)
    choose('返回');choose('直接探索')
    snap(p,dest,'03-street',850)
    guide(p,4)
    snap(p,dest,'04-pier',620)
    guide(p,3)
    snap(p,dest,'05-lobby',920)
    guide(p,1)
    snap(p,dest,'06-study',280)
    p.keyboard.press('e')
    snap(p,dest,'07-window',1150)
    print('PASS free roam and indoor path')
