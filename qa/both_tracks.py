"""Exercise an actual desktop run for each track, from the phone through the journal."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
from entry_smoke import ROOT, shot


def journey(browser, team):
    errors = []
    p = browser.new_page(viewport=dict(width=1440, height=900), reduced_motion="reduce")
    p.set_default_timeout(10000)
    p.context.set_offline(True)
    p.on("pageerror", lambda e: errors.append(e.stack[:430]))
    p.on("console", lambda m: errors.append(m.text[:180]) if m.type == "error" else None)

    def act(key):
        p.locator('[data-action="' + key + '"]:visible').first.click()

    def wait(stage):
        p.wait_for_function("stage=>document.body.dataset.stage===stage && !studio.moving", arg=stage, timeout=32000)

    def state():
        return p.evaluate("()=>{const {stage,node,mode}=document.body.dataset;return [stage,node,mode]}")

    try:
        p.goto((ROOT/"index.html").as_uri(), timeout=60000)
        p.wait_for_function("!!window.walker", timeout=40000)
        p.click("#playNow")
        wait("morning")
        act("phone"); wait("mail")
        act("depart"); wait("desk")
        act("team:"+team); wait("play")
        visited = []
        for _ in range(115):
            stage, node, mode = state()
            if errors:
                raise AssertionError(errors[:2])
            if stage == "journal":
                break
            if stage == "play":
                if node not in visited:
                    visited.append(node)
                if mode == "write":
                    act("skipNote")
                elif mode == "echo":
                    act("next")
                elif node == "M13":
                    for i in range(4):
                        act(f"row:{i}:0")
                    act("submit")
                elif node == "M15":
                    for i in range(4):
                        p.locator(f'select[name="rows:{i}"]').select_option(index=i+1)
                    act("submit")
                elif p.locator('#drawer [data-action^="toggle:"]:visible').count():
                    p.locator('#drawer [data-action^="toggle:"]:visible').first.click()
                    act("submit")
                else:
                    p.locator('#drawer [data-action^="pick:"]:visible').first.click()
            elif stage == "leave":
                act("return"); wait("night")
            elif stage == "night":
                shot(p, "night-"+team)
                act("phone")
            elif stage == "call":
                act("later")
            elif stage == "reflect":
                act("journal")
            else:
                raise AssertionError((stage, node, mode))
            p.wait_for_function("old=>{const d=document.body.dataset;return old!==[d.stage,d.node,d.mode].join(':')}",
                                arg=":".join([stage,node,mode]))
        assert state()[0] == "journal" and len(visited)>=12, (state(), visited)
        wait("journal")
        p.click("#movieSkip")
        p.wait_for_selector('#post[data-view="letter"]')
        assert p.locator("#postSheet .pathGrid article").count()==3
        act("post-close")
        shot(p, "journal-"+team)
        with p.expect_download() as dl:
            act("save")
        assert dl.value.suggested_filename.endswith(".txt")
        assert not errors, errors[:2]
        print("PASS",team,visited, dl.value.suggested_filename, flush=True)
    except BaseException:
        print("FAILED", team, state(), errors[:2], p.locator("body").inner_text()[:320], flush=True)
        shot(p,"journey-failure-"+team)
        raise
    finally:
        p.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for team in sys.argv[1:] or ("L", "M"):
            journey(browser, team)
        browser.close()
