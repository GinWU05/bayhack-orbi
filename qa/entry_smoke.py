"""Single-file desktop test. Copy only index.html, turn off networking, exercise both routes."""
from pathlib import Path
import hashlib
import sys
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / ".qa-local" / "entry-smoke"
OUT.mkdir(parents=True, exist_ok=True)


def shot(p, name):
    dest = OUT/(name+".png")
    p.screenshot(path=dest)
    b = dest.read_bytes()
    print(dest, len(b), hashlib.sha256(b).hexdigest(), b[:16].hex(), flush=True)


def test(br, url, team):
    p = br.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce" if team=="M" else "no-preference")
    p.context.set_offline(True)
    errors = []
    p.on("request", lambda r: errors.append(r.url[:110]) if r.url != url and not r.url.startswith(("blob:", "data:")) else None)
    p.on("console", lambda m: errors.append(m.text[:150]) if m.type=="error" else None)
    p.on("pageerror", lambda e: errors.append(e.stack[:540]))
    p.set_default_timeout(30000)
    if team=="M":
        p.add_init_script("""{
            const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(kind,opts){
              if(/webgl/.test(kind) && (opts?.antialias || opts?.powerPreference==='high-performance')) return null;
              return get.call(this,kind,opts)
            }
        }""")

    def action(a):
        p.locator('[data-action="'+a+'"]:visible').first.click()

    def stage(s):
        p.wait_for_function("s=>document.body.dataset.stage===s && !studio.moving", arg=s)

    try:
        p.goto(url, wait_until="domcontentloaded")
        p.wait_for_function("window.studio && window.walker && window.cinema")
        assert p.is_visible("#voiceChoice") and not p.is_checked("#voiceOpt")
        assert not p.is_visible("#startupError") and not p.locator("#backdrop").count()
        assert not p.is_visible("#stage") and p.is_visible("#entryPoster")
        if team=="L":
            p.wait_for_function("document.querySelector('video.standby')?.currentTime>.2")
            shot(p, "01-title")
            assert not p.is_visible("#pet")
            p.click("#still")
            p.wait_for_function("document.querySelector('video.standby').paused")
            assert not p.is_visible("#stage")
            p.click("#still")
            p.wait_for_function("!document.querySelector('video.standby').paused")
        p.click("#playNow")
        stage("morning")
        if team=="L":
            shot(p, "02-home")
            p.click("#companion")
            p.locator("#conversation").wait_for()
            p.click("#voiceCfgBtn")
            assert p.is_visible("#connectAgent")
            shot(p, "03-chat")
            p.keyboard.press("Escape")
            assert not p.is_visible("#conversation")
        action("phone")
        stage("mail")
        if team=="L":
            shot(p, "04-phone")
        action("depart")
        if team=="L":
            p.wait_for_function("document.body.dataset.stage==='outbound'")
            action("jump")
        stage("desk")
        if team=="L":
            shot(p, "05-firm")
        action("team:"+team)
        stage("play")
        shot(p, "06-"+team)
        assert p.locator("#drawer").is_visible()
        p.click("#returnBay")
        p.wait_for_function("document.body.dataset.phase==='launch'")
        assert not p.is_visible("#stage") and p.is_visible("#voiceChoice")
        assert not p.is_checked("#voiceOpt") and p.is_visible("#entryPoster")
        p.click("#continueStart")
        stage("play")
        assert not errors, errors
        print("PASS", team, "title / home / phone / firm / selection / resume")
    except BaseException:
        print(team, errors, p.locator("body").inner_text()[:310], flush=True)
        shot(p,"failure-"+team)
        raise
    finally:
        p.close()


if __name__ == "__main__":
    with TemporaryDirectory(prefix="解压 测试 ",dir=OUT) as d, sync_playwright() as pw:
        page = Path(d)/"index.html"
        page.write_bytes((ROOT/"index.html").read_bytes())
        print(page.name, page.stat().st_size, hashlib.sha256(page.read_bytes()).hexdigest(), page.open("rb").readline())
        browser = pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else "chrome")
        print(browser.version)
        for name in ("L", "M"):
            test(browser, page.as_uri(), name)
        browser.close()
