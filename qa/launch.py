"""Run the actual launcher and MOSS bridge against a local WebSocket and fake mic.

From the repository root: python -B qa/launch.py [chrome|msedge]
Never reads a personal .env/database or uses a real microphone or MOSS account.
"""
import hashlib
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
from contextlib import contextmanager
from urllib.request import build_opener, ProxyHandler

from playwright.sync_api import sync_playwright
from websockets.sync.server import serve

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / ".qa-local" / "launch"
HTTP = build_opener(ProxyHandler({}))


def port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def digest(path):
    data = path.read_bytes()
    print(path, len(data), hashlib.sha256(data).hexdigest(), data[:16].hex(), flush=True)


def until(test, seconds=12):
    start = time.monotonic()
    while not test():
        if time.monotonic() - start > seconds:
            raise AssertionError("Timed out: " + str(test))
        time.sleep(0.05)


@contextmanager
def backend(work, key, ws):
    address = port()
    url = f"http://127.0.0.1:{address}/"
    env = {k: v for k, v in os.environ.items()
           if not k.upper().startswith(("MOSS_", "ORBI_", "DEEPSEEK_", "SKILL_DIR"))}
    env.update(MOSS_REALTIME_URL=f"ws://127.0.0.1:{ws}/test", MOSS_API_KEY=key,
               NO_PROXY="127.0.0.1,localhost", PYTHONUTF8="1", LOG_LEVEL="WARNING")
    cmd = [sys.executable, "-B", "start.py", "--port", str(address), "--no-browser"]
    print("launcher", cmd, "local stub" if key else "no key", flush=True)
    proc = subprocess.Popen(cmd, cwd=work, env=env, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, encoding="utf8")
    # Drain Uvicorn output while playing. A full Windows pipe otherwise
    # blocks the server during multi-scene runs, especially on reload.
    output = []
    pump = threading.Thread(target=lambda: output.extend(proc.stdout),daemon=True)
    pump.start()
    try:
        def ready():
            assert proc.poll() is None, "Launcher exited before serving HTTP"
            try:
                with HTTP.open(url+"api/health", timeout=2) as response:
                    health = json.load(response)
                assert health["service"] == "orbi-moss-live" and health["skill_loaded"]
                assert health["api_key_configured"] == bool(key)
                return True
            except OSError:
                return False
        until(ready, 24)
        with HTTP.open(url, timeout=16) as response:
            assert response.read() == (ROOT/"index.html").read_bytes()
        yield url
    finally:
        if proc.poll() is None:
            proc.terminate()
        proc.wait(timeout=9)
        pump.join(timeout=3)
        proc.stdout.close()
        print("test server stopped", proc.returncode, "".join(output)[-1200:])


def run(channel):
    SHOTS.mkdir(parents=True, exist_ok=True)
    actions, audio, issues = [], [], []

    def fake(ws):
        def send(action, **data):
            ws.send(json.dumps(dict(action=action, data=data)))
        for payload in ws:
            if isinstance(payload, bytes):
                audio.append(len(payload))
                continue
            msg = json.loads(payload)
            action = msg["action"]
            actions.append(action)
            if action == "attach_session":
                send("session_attached", session_id="test-session")
            elif action == "change_voice":
                send("voice_changed", name=msg["voice_name"])
            elif action == "session.update":
                assert msg["session"]["persona"]["name"] == "Orbi"
                send("session.updated")
            elif action == "response.create":
                assert msg["response"]["instructions"]
                turn = dict(run_id="local-welcome", turn_id="turn-one")
                send("response.created", **turn)
                send("response.audio.started", **turn)
                send("response.audio.context", chunk_id="first", duration_ms=50, **turn)
                ws.send(bytes(4800))
                send("response.audio.done", **turn)
                send("response.ended", status="completed", **turn)
            elif action == "session.close":
                send("session.closed")
                return

    with tempfile.TemporaryDirectory(prefix="Orbi-test-", dir=SHOTS) as tmp, serve(fake, "127.0.0.1", 0) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        ws_port = server.socket.getsockname()[1]
        work = Path(tmp)
        for name in ("backend", "socratic-career-midwife"):
            shutil.copytree(ROOT/name, work/name, ignore=shutil.ignore_patterns(
                "data", "*.db*", ".env*", "*.sqlite*", "__pycache__", ".venv", ".git"))
        for name in ("start.py", "index.html"):
            shutil.copyfile(ROOT/name, work/name)
        # No static folders in the test copy: every game dependency is in index.
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=channel, headless=True,
                args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
            print("browser", channel, browser.version)
            def game(url, case):
                page = browser.new_page(viewport={"width": 1440, "height": 900})
                page.on("pageerror", lambda e: issues.append(str(e)))
                page.on("console", lambda m: issues.append(m.text[:160]) if m.type == "error" else None)
                page.on("request", lambda r: issues.append(r.url[:80])
                        if r.url.startswith(("http:", "https:")) and not r.url.startswith(url) else None)
                page.set_default_timeout(35000)
                page.add_init_script("""{
                    window.receivedStreams = []; window.calls = 0;
                    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
                    navigator.mediaDevices.getUserMedia = async opts => {
                        calls++;
                        if (window.deny) throw new DOMException("Denied", "NotAllowedError");
                        if (window.hold) await new Promise(r=>window.releaseMic=r);
                        const s = await get(opts); receivedStreams.push(s); return s;
                    };
                }""")
                page.goto(url+"index.html", wait_until="domcontentloaded")
                page.wait_for_function("window.studio && window.entryGate && !document.body.classList.contains('unavailable')")
                assert page.evaluate("calls===0")
                assert page.is_visible("#voiceChoice") and page.is_checked("#voiceOpt")
                if case == "off":
                    page.uncheck("#voiceOpt")
                if case == "denied":
                    page.evaluate("window.deny=true")
                if case == "cancel":
                    page.evaluate("window.hold=true")
                if case == "call":
                    page.wait_for_function("document.querySelector('video.standby')?.currentTime>0.25")
                    assert not page.is_visible("#pet")
                    page.screenshot(path=str(SHOTS/"title.png")); digest(SHOTS/"title.png")
                    page.wait_for_function("()=>{const v=document.querySelector('video.standby');return v.currentTime>8.45 && v.currentTime<9.25}")
                    page.screenshot(path=str(SHOTS/"bus.png")); digest(SHOTS/"bus.png")
                    page.wait_for_function("document.querySelector('video.standby').currentTime<1.5")
                    assert page.evaluate("!calls && !document.querySelector('video.standby').paused")
                    print("PASS original walking / bus / loop; no microphone in lobby")
                page.click("#playNow")
                page.wait_for_function("document.body.dataset.stage==='morning'")
                if case=="off":
                    assert not page.is_visible("#conversation")
                else:
                    page.wait_for_selector("#conversation:visible")
                return page

            with backend(work, "", ws_port) as url:
                p = game(url, "empty")
                p.wait_for_function("document.getElementById('liveStatus').innerText.includes('未配置')")
                assert p.evaluate("!calls")
                p.wait_for_function("document.querySelector('#profileLabel').innerText === '我的档案'")
                assert p.is_visible("#voiceCallBtn") and p.is_visible("#consentBar")
                p.screenshot(path=str(SHOTS/"no-key.png")); digest(SHOTS/"no-key.png")
                p.click("#profile")
                p.wait_for_selector(".pdim")
                assert p.locator(".pdim").count() >= 8
                p.screenshot(path=str(SHOTS/"profile.png")); digest(SHOTS/"profile.png")
                p.click("[data-ptab=privacy]")
                assert not p.is_checked("#chkConsentGame")
                p.click("#profileBackBtn")
                p.click("#consentDeclineBtn")
                p.wait_for_selector("#consentBar", state="hidden")
                p.click("#closeChat")
                assert not p.is_visible("#conversation")
                events=[]
                p.on("request",lambda r:events.append(r.post_data_json) if r.url.endswith("/game-events") else None)
                p.click("[data-action=phone]")
                p.click("[data-action=depart]")
                p.click("[data-action=jump]")
                p.click("[data-action='team:L']")
                p.wait_for_selector("[data-node=L01]")
                p.keyboard.press("c")
                p.click("#profile")
                p.click("[data-ptab=memories]")
                p.wait_for_timeout(250)
                assert not events and "加急费" not in p.locator("#profileBody").inner_text()
                print("PASS no key: no mic, eight dimensions, consent declined, no game event")
                p.close()

            with backend(work, "local-test-only", ws_port) as url:
                for case in ("off", "denied", "cancel", "call"):
                    p = game(url, case)
                    try:
                        if case == "off":
                            p.wait_for_timeout(1400)
                            assert p.evaluate("!calls") and not actions
                        elif case == "denied":
                            p.wait_for_function("document.getElementById('liveStatus').innerText.includes('未获')")
                            assert p.evaluate("calls===1") and not actions
                        elif case == "cancel":
                            p.wait_for_function("!!window.releaseMic")
                            p.click("#voiceCallBtn")
                            p.evaluate("releaseMic()")
                            p.wait_for_function("receivedStreams.length===1 && !receivedStreams[0].active")
                            assert not actions
                        else:
                            p.wait_for_selector("#minimizeCall:visible")
                            until(lambda: "playback.chunk.completed" in actions and audio)
                            p.click("#voiceMuteBtn")
                            assert p.evaluate("!receivedStreams[0].getAudioTracks()[0].enabled")
                            p.click("#voiceMuteBtn")
                            assert p.evaluate("receivedStreams[0].getAudioTracks()[0].enabled")
                            p.screenshot(path=str(SHOTS/"voice.png")); digest(SHOTS/"voice.png")
                            p.click("#minimizeCall")
                            p.wait_for_selector("#liveMic")
                            assert p.evaluate("receivedStreams[0].active")
                            p.screenshot(path=str(SHOTS/"dock.png")); digest(SHOTS/"dock.png")
                            p.keyboard.press("c")
                            p.click("#voiceCfgBtn")
                            assert all(p.is_visible("#"+name) for name in ("speedSelect","voiceSelect","scenarioSelect"))
                            p.click("#voiceCfgBtn")
                            p.click("#voiceCallBtn")
                            until(lambda: "session.close" in actions)
                            p.wait_for_function("!receivedStreams[0].active")
                            assert actions.count("response.create") == actions.count("attach_session") == 1
                            assert p.evaluate("calls===1")
                            print("bridge", actions, "PCM packets", len(audio))
                        print("PASS", case, flush=True)
                    except BaseException:
                        print("FAIL", case, actions, issues, p.locator("body").inner_text()[:260])
                        p.screenshot(path=str(SHOTS/"failure.png")); digest(SHOTS/"failure.png")
                        raise
                    finally:
                        p.close()
            browser.close()
            assert not issues, issues
            print("PASS local launcher / mock MOSS / browser capture lifecycle", flush=True)


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else "chrome")
