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

    def seek(key):
        p.keyboard.press("t")
        assert select("#dayLine").is_visible()
        click("seek:"+key)
        assert not p.is_visible("#dayLine") and not p.evaluate("logbook.open"), key

    def ask(question, reply):
        select("#sayText").fill(question)
        click("#saySendBtn")
        assert reply in select("#history").inner_text()

    def start(key):
        p.wait_for_function("!!window.PairVisit", timeout=30000)
        select('#voiceOpt').uncheck()
        click(key)


    def image(label, ms=260):
        snap(p, dest, label, ms)
        assert p.evaluate(r'''!(/undefined|\[object Object\]|NaN|MOSS|Orbi/i.test(document.body.innerText))''')

    try:
        p.goto(url)
        start('#quickStart')
        node("morning")
        p.keyboard.press("t")
        times=select("#dayLine").inner_text().split()
        assert len(times)==14 and all(len(t)==5 and t[2]==':' for t in times)
        assert times==sorted(times) and times[:3]==['07:12','08:50','09:00']
        assert not p.locator('.timeTabs,.fullTrack,[data-action^="timeline:"]').count()
        p.keyboard.press("Escape")
        click("#bubbleClose")
        assert not p.is_visible("#petBalloon") and p.is_visible("#companion")
        click("#companion")
        ask("什么是尽调？", "决定是否收购前")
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
        assert not p.is_visible("#petBalloon") and p.is_visible("#companion")
        p.keyboard.press("F1")
        select("#tutorial").check()
        click('#logbook [data-action=close].primary')
        assert p.is_visible("#petHint")
        click("#petHint")
        ask("看不懂，应该怎么选？","法务能补许可")
        ask("A 和 B 的差别是什么？","B：")
        click("#closeChat")
        node("M02","task")
        assert not state()["draft"]["keys"]
        image("assisted")
        click("pick:B")
        node("M02","echo")
        click("pulse:1:2")
        seek("M:M05")
        assert [a["id"] for a in state()["path"]] == ["M02"]
        assert state()["path"][0]["answer"]["feel"][1]==2
        assert state()["gaps"] == ["M01","M03","M04"]
        click("pick:C")
        click("next")
        node("M06")
        seek("M:desk")
        node("desk")
        assert not state()["path"]
        p.keyboard.press("t")
        assert p.evaluate("dayLine.matches(':modal') && dayLine.contains(document.activeElement)")
        p.keyboard.press("Escape")
        click('undo-time')
        node("M06")
        assert [a["id"] for a in state()["path"]]==["M02","M05"]
        seek("M:desk")
        click("team:L")
        seek("L:L05")
        node("L05")
        assert not state()["path"]
        click("pick:B")
        seek("L:L07")
        node("L07")
        assert state()["path"][-1]["id"]=="L05"
        assert "未找到" in p.inner_text("#drawer")
        seek("L:L03")
        node("L03")
        assert not state()["path"]
        p.keyboard.press("t")
        assert p.evaluate("dayLine.open && dayLine.querySelector('[aria-current]').getAttribute('aria-label').includes(homeTime.textContent)")
        p.keyboard.press("Escape")
        click("undo-time")
        node("L07")
        click("#petHint")
        ask("什么是调解？","当事人可以在庭审")
        click("#closeChat")
        click("pick:B")
        click("next")
        node("L08")
        assert "被驳回" in p.inner_text(".caseResult")
        click("pick:E")
        click("next")
        click("return")
        node("night")
        click("#deskHint")
        node("reflect")
        select("[name=self_note]").fill("我想明早再做决定。")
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
        click('[data-sheet="3"]')
        assert "明早" in p.inner_text("#postSheet")
        click('[data-sheet="0"]')
        image("litigation")
        click('[data-sheet="2"]')
        click('[data-power="risk"]')
        assert select(".powerNote:visible h3").inner_text()=='判断力'
        p.eval_on_selector('.sheetScroll','s=>s.scrollTop=s.scrollHeight')
        top=p.evaluate("document.querySelector('.sheetScroll').scrollTop")
        assert top>0 or p.evaluate("document.querySelector('.sheetScroll').scrollHeight<=document.querySelector('.sheetScroll').clientHeight")
        click("post-talk")
        assert p.is_visible("#conversation") and "一小时" in p.inner_text("#history")
        ask("这封信有什么建议？","一小时")
        ask("五边形是什么意思？","工作偏好")
        ask("如何提高领导力？","主动把大家约到一起")
        ask("关注重点对应什么？","判断力")
        click("#closeChat")
        p.wait_for_selector('#post[data-view=letter]')
        assert abs(p.evaluate("document.querySelector('.sheetScroll').scrollTop")-top)<2
        assert select(".powerNote:visible h3").inner_text()=='判断力'
        assert select('[data-sheet="2"]').get_attribute("aria-pressed")=="true"
        p.keyboard.press("c")
        p.wait_for_selector('#conversation')
        click("#closeChat")
        click("post-close")
        p.keyboard.press("F1")
        click("#logbook [data-action=intro]")
        click("forget-intro")
        assert not p.evaluate("sessionStorage.getItem('orbi.intro.v3')")
        seek("L:desk")
        click("team:M")
        seek("M:reflect")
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
        assert "今天来上班的你" in p.inner_text("#postSheet")
        click('[data-sheet="2"]')
        assert p.locator('.barList small').all_inner_texts()==['未观察']*5
        assert "任务依据" not in p.inner_text("#postSheet")
        click("post-close")
        click("restart")
        click("new")
        node("morning")
        click("#companion")
        assert "我的建议" not in p.inner_text("#history")
        assert not errors, errors
        save(dest/"controls.json",dict(device=device(p),states=seen,errors=errors))
        print("PASS companion switches, novice aids, single clock, undo, litigation, reload, report, playback retry, second visitor")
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
