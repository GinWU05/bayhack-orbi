"""Verify the actual FastAPI/SQLite agent via both playable tracks, with no external API keys."""
from pathlib import Path
import json
import shutil
import sys
import tempfile

from playwright.sync_api import sync_playwright

from launch import ROOT, backend
from rotation_play import play


def run(channel):
    out = ROOT / ".qa-local" / "pair-1219" / "agent-journey"
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as tmp, sync_playwright() as pw:
        work = Path(tmp)
        for name in ("backend", "socratic-career-midwife"):
            shutil.copytree(ROOT/name, work/name, ignore=shutil.ignore_patterns(
                "data", "*.db*", ".env*", "*.sqlite*", "__pycache__", ".venv", ".git"))
        for name in ("start.py", "index.html"):
            shutil.copyfile(ROOT/name, work/name)
        with backend(work, "", 0) as url:
            browser = pw.chromium.launch(channel=channel)
            p = browser.new_page(viewport={"width":1440, "height":900}, reduced_motion="reduce")
            p.set_default_timeout(25000)
            requests = []
            p.on("request", lambda r: requests.append(r.post_data_json)
                 if r.url.endswith("/game-events") else None)
            try:
                play(p, url, out, ["E3","M"], [], True, True, agent=True)
                kinds = {r["event_type"] for r in requests}
                assert kinds == {"scene.enter","scene.question","scene.compare","scene.handoff","scene.reflect"}, kinds
                assert all(set(r["payload"]) <= {"packId","packTitle","startAt","pair","index","evidenceCount","pref"}
                           for r in requests)
                assert "只进本局手记" not in json.dumps(requests,ensure_ascii=False)
                for pack in ("ORBIT-L","ORBIT-M"):
                    rows=[r for r in requests if r["payload"]["packId"]==pack]
                    assert [r["payload"]["index"] for r in rows if r["event_type"]=="scene.question"]==list(range(8))
                    assert sum(r["event_type"]=="scene.handoff" for r in rows)==8
                print("PASS",len(requests),"consented events; no journal text or attachment")
            except BaseException:
                try:
                    print(p.locator("body").inner_text(timeout=2000)[:400])
                    p.screenshot(path=str(out/"failure.png"),timeout=4000)
                except Exception as capture:
                    print("Could not capture interrupted navigation:",capture)
                raise
            finally:
                browser.close()


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv)>1 else "chrome")
