"""Exercise companion, tutorials, time travel, re-entry and a second visitor."""
from desktop import desktop, device, snap, save, Path
import argparse


def controls(p, url, dest):
    errors, seen = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: errors.append("service request") if "/api/" in r.url else None)
    p.set_default_timeout(9500)

    def select(key):
        selector = key if key.startswith(('#', '[', '.')) else f'[data-action="{key}"]'
        return p.locator(selector).filter(visible=True).first

    def click(key):
        select(key).click()
        assert not errors, errors

    def state():
        return p.evaluate("JSON.parse(sessionStorage.getItem(RotationSave.key)).s")

    def node(where, mode=None):
        p.wait_for_function("s=>document.body.dataset.node===s||document.body.dataset.stage===s", arg=where)
        if mode:assert state()['mode'] == mode
        assert not errors
        seen.append((where, state()['mode']))
        print("arrived", seen[-1], flush=True)

    def seek(key, confirm=False):
        p.keyboard.press("t")
        click("timeline:"+key[0])
        click("seek:"+key)
        if confirm:click('confirm-time')
        assert not p.evaluate("logbook.open"), key

    def ask(question, reply):
        select("#sayText").fill(question)
        click("#saySendBtn")
        assert reply in select("#history").inner_text()

    def start(key):
        p.wait_for_function("!!window.walker", timeout=60000)
        select('#voiceOpt').uncheck()
        click(key)

    def skip_note():
        if select("skipNote").is_visible():click("skipNote")

    def image(label, ms=260):
        snap(p, dest, label, ms)
        assert p.evaluate(r'''!(/undefined|\[object Object\]|NaN|MOSS|Orbi/i.test(document.body.innerText))''')

    try:
        p.goto(url)
        start('#playNow')
        node("morning")
        p.keyboard.press("t")
        click("time-edge")
        assert p.evaluate("document.querySelector('.timeList').scrollTop>0")
        click("time-edge")
        assert p.evaluate("document.querySelector('.timeList').scrollTop===0")
        p.keyboard.press("Escape")
        click("#bubbleClose")
        assert not p.is_visible("#petBalloon") and p.is_visible("#companion")
        click("#companion")
        ask("什么是尽调？", "买公司前")
        ask("我叫小星，我是大三法学生，我喜欢写代码。","核对小记")
        click("#introChat")
        select('[data-intro=name]').fill("<i>小星</i>")
        click('use-intro')
        click('#deskHint')
        node("mail")
        assert p.is_visible("#petBalloon")
        p.keyboard.press("F1")
        select('#tutorial').uncheck()
        click('#logbook [data-action=close].primary')
        assert not p.is_visible("#petBalloon") and not p.is_visible("#coachArrow")
        assert p.is_visible("#companion")
        seek("M:M02")
        assert not p.is_visible(".pencil") and p.is_visible("#pet")
        p.keyboard.press("F1")
        select("#tutorial").check()
        click('#logbook [data-action=close].primary')
        assert p.is_visible(".pencil") and p.is_visible("#petHint")
        click("#petHint")
        assert "尽调" in p.inner_text("#history")
        p.get_by_role("button",name="看带教示范").click()
        node("M02","task")
        assert state()["draft"]["demo"] and state()["draft"]["keys"]
        image("assisted")
        click("submit")
        node("M02","echo")
        seek("M:M05")
        assert [a["id"] for a in state()["path"]] == ["M02"]
        assert state()["gaps"] == ["M01","M03","M04"]
        click(".pencil summary")
        click("demo")
        assert p.is_visible(".pick.sample") and state()["draft"]["keys"]==[]
        click(".pick.sample")
        click("next")
        skip_note()
        seek("M:M13")
        skip_note()
        click(".pencil summary")
        click("demo")
        assert len(state()["draft"]["rows"])==4
        click("submit")
        click("next")
        node("M14")
        seek("L:L11",True)
        node("L11")
        assert not state()["path"]
        p.keyboard.press("t")
        click('undo-time')
        node("M14")
        assert [a["id"] for a in state()["path"]]==["M02","M05","M13"]
        seek("L:L11",True)
        skip_note()
        click("pick:C")
        seek("L:L15")
        node("L15")
        assert state()["court"] and state()["path"][-1]["id"]=="L11"
        seek("L:L12",True)
        node("L12")
        assert not state()["path"] and not state()["court"]
        p.keyboard.press("t")
        click("undo-time")
        node("L15")
        seek("L:night")
        node("night")
        click("#deskHint")
        node("L18")
        skip_note()
        click("#petHint")
        ask("什么是质证？","看对方拿出")
        click("#closeChat")
        click("pick:B")
        click("next")
        node("L19")
        skip_note()
        click("pick:A")
        click("next")
        node("reflect")
        image("callback")
        click("journal")
        p.wait_for_function("finale.currentTime>0")
        p.reload()
        start("#continueStart")
        p.wait_for_selector('#post[data-view=movie]')
        p.keyboard.press("Escape")
        p.wait_for_selector('#post[data-view=letter]')
        p.reload()
        start("#continueStart")
        p.wait_for_selector('#post[data-view=letter]')
        assert p.inner_text("#post .dear")=="致<i>小星</i>：" and not p.locator("#post .dear i").count()
        assert "明早" in p.inner_text("#postSheet")
        image("litigation")
        click("#postSheet .leaf:nth-of-type(2)>summary")
        select(".pathGrid").scroll_into_view_if_needed()
        top=p.evaluate("document.querySelector('.sheetScroll').scrollTop")
        assert top>0
        click("post-talk")
        assert p.is_visible("#conversation") and "我的建议" in p.inner_text("#history")
        ask("这封信有什么建议？","我的建议")
        click("#closeChat")
        p.wait_for_selector('#post[data-view=letter]')
        assert abs(p.evaluate("document.querySelector('.sheetScroll').scrollTop")-top)<2
        assert p.locator("#postSheet .leaf:nth-of-type(2)[open]").count()==1
        p.keyboard.press("c")
        p.wait_for_selector('#conversation')
        click("#closeChat")
        click("post-close")
        p.keyboard.press("F1")
        click("#logbook [data-action=intro]")
        click("forget-intro")
        assert not p.evaluate("sessionStorage.getItem('orbi.intro.v3')")
        seek("Q:reflect",True)
        assert not state()["path"]
        # Simulate a blocked playback once, then retry via a real gesture.
        p.evaluate("""() => {
          const normal=finale.play;
          finale.play=()=>{finale.play=normal;return Promise.reject(new DOMException('gesture','NotAllowedError'))}
        }""")
        click("journal")
        p.wait_for_selector('#filmMessage:visible')
        assert "播放" in p.inner_text("#filmMessage")
        click("#moviePlay")
        p.wait_for_function("!finale.paused&&finale.currentTime>0")
        click("#movieSkip")
        p.wait_for_selector('#post[data-view=letter]')
        assert "小星" not in p.inner_text("#postSheet")
        assert "还没走过的路" in p.inner_text("#postSheet")
        click("post-close")
        click("restart")
        click("new")
        node("morning")
        click("#companion")
        assert "我的建议" not in p.inner_text("#history")
        assert not errors, errors
        save(dest/"controls.json",dict(device=device(p),states=seen,errors=errors))
        print("PASS companion switches, novice aids, 3 timelines, undo, litigation, reload, report, playback retry, second visitor")
    except BaseException:
        print(p.locator("body").inner_text()[:560], errors, flush=True)
        snap(p,dest,"failure")
        raise


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--entry",default="index.html")
    parser.add_argument("--channel",default="chrome")
    parser.add_argument("--name",default="controls")
    args=parser.parse_args()
    with desktop(channel=args.channel,size=(1280,720),reduced=True) as (page,base):
        controls(page,base+args.entry,Path(".qa-local/letters")/args.name)
