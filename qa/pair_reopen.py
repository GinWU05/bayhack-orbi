"""Close the whole desktop browser and reopen the same local file in the same temporary profile."""
import argparse
import hashlib
import json
import tempfile
from datetime import datetime, timezone
from types import SimpleNamespace
from desktop import Path, snap, save, sync_playwright
from pair_play import launch, work, go

# These are page clocks, not system clock or OS profile changes.
MONTHS = ['2026-11-19', '2026-12-19', '2027-01-19', '2027-02-19']
WORDS = '在学校做了一个志愿服务项目，我想试试调解。'
NEXT = '下月去观摩一次模拟调解，记下两个好问题。'
SECOND = '我完成了模拟调解的练习，也想试试法律科技。'
ACTION = '周五做一个练习用的缺件提醒工具。'


def rows(p):
    return p.evaluate("JSON.parse(localStorage.getItem(PairVisit.key)||'[]')")


def signature(s):
    return hashlib.sha256(json.dumps(s, sort_keys=True, ensure_ascii=False).encode('utf8')).hexdigest()


def run(pw, dest, profile, url, channel):
    trail, failures, external = [], [], []
    original = None
    for step, date in enumerate(MONTHS):
        ctx = pw.chromium.launch_persistent_context(
            user_data_dir=str(profile), headless=True, channel=channel, reduced_motion='reduce',
            viewport={'width':1440, 'height':900}, timezone_id='Asia/Shanghai',
            args=['--disable-background-networking', '--no-first-run'])
        def deny(route):
            external.append(route.request.resource_type)
            route.abort()
        ctx.route('http://**/*', deny)
        ctx.route('https://**/*', deny)
        p = ctx.pages[0] if ctx.pages else ctx.new_page()
        p.on('pageerror', lambda e: failures.append(str(e)))
        p.set_default_timeout(15000)
        p.clock.set_fixed_time(datetime.fromisoformat(date+'T04:30:00').replace(tzinfo=timezone.utc))
        try:
            if step == 0:
                a = SimpleNamespace(shots=False, track='L', entry=url, path=None)
                shot = launch(p, '', a, dest)
                work(p, a, shot)
                go(p,'journal')
                p.wait_for_function('document.querySelector("#finale").currentTime>.2')
                p.click('[data-post=skip]')
                p.wait_for_selector('#post[open][data-view=letter] .atlasPanel:visible')
                assert rows(p)==[]
                go(p,'post-visit')
                assert not p.is_checked('#pairKeep')
                p.fill('#pairWords',WORDS)
                p.click('#pairSend')
                p.fill('#pairAction',NEXT)
                p.check('#pairKeep')
                p.click('#pairCommit')
                assert '第 2 版' in p.inner_text('#postSheet')
                original=signature(rows(p)[0]['s']['path'])
            else:
                p.goto(url, wait_until='domcontentloaded')
                p.wait_for_function('!!window.PairVisit && !!window.OrbiLooks')
                assert p.evaluate('OrbiLooks.id==="lawyer" && !window.studio')
                assert not p.evaluate('sessionStorage.getItem(RotationSave.key)')
                if step in (1,2):
                    p.click('#archiveButton')
                    assert f'第 {step+1} 版' in p.inner_text('#postSheet')
                    go(p,'post-visit')
                    assert p.is_checked('#pairKeep')
                    assert MONTHS[step-1] in p.inner_text('#pairLog')
                    assert (NEXT if step==1 else ACTION) in p.inner_text('#pairLog')
                    assert p.locator('.pairTrail summary').count()>=step
                    p.locator('.pairTrail summary').first.click()
                    assert (WORDS if step==1 else SECOND) in p.inner_text('#pairPrevious')
                    assert not p.evaluate('!!window.studio')
                    snap(p, dest, 'recall'+str(step+1), 240)
                    if step==1:
                        p.fill('#pairWords',SECOND)
                        p.click('#pairSend')
                        p.fill('#pairAction',ACTION)
                        p.click('#pairCommit')
                        assert '第 3 版' in p.inner_text('#postSheet')
                        p.click('[data-sheet="1"]')
                        assert '法律科技' in p.inner_text('#postSheet')
                    else:
                        p.keyboard.press('Escape')
                        p.click('[data-store-letter]')
                        p.click('[data-pair=drop]')
                        go(p,'post-close')
                else:
                    assert not p.is_visible('#archiveButton')
                    assert not p.evaluate('localStorage.getItem(PairVisit.key)')
            now=rows(p)
            if step<2:
                assert len(now)==1 and now[0]['date']==date
                state=now[0]['s']
                assert signature(state['path'])==original and len(state['path'])==8
                assert [v['date'] for v in state['visits']]==MONTHS[:step+1]
                assert '纸面摘录' not in str(now) and 'blob:' not in str(now)
            else:assert now==[]
            assert not external and not failures,(external,failures)
            trail.append({'start':step+1,'clock':date,'reportsAfter':len(now),
                          'versionAfter':step+2 if now else None,'historySHA256':original,
                          'device':p.evaluate('navigator.userAgent')})
            print(date, 'saved letters',len(now),'version',trail[-1]['versionAfter'],flush=True)
        except BaseException:
            snap(p,dest,'error-'+str(step),140)
            print('step',step,'failures',failures,'external requests',external,p.inner_text('body')[:360])
            raise
        finally:
            ctx.close()
    save(dest/'reopen.json',dict(test='fresh processes, simulated calendar',runs=trail,errors=failures,external=external))
    print('PASS four browser starts; real file, confirmed decisions stable, versions 2/3, removal survives relaunch')


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('name');cli.add_argument('--entry',default='PLAY.html')
    cli.add_argument('--channel',choices=('chrome','msedge'),default='chrome')
    args=cli.parse_args()
    assert args.name.isidentifier()
    base=Path('.qa-local/pair-1219').resolve()
    dest=base/args.name
    dest.mkdir(exist_ok=True,parents=True)
    assert dest.resolve().parent==base and not dest.is_symlink()
    with tempfile.TemporaryDirectory(prefix='test-profile-',dir=dest,ignore_cleanup_errors=True) as f:
        profile=Path(f).resolve()
        assert profile.parent==dest and profile.name.startswith('test-profile-')
        with sync_playwright() as pw:
            run(pw,dest,profile,Path(args.entry).resolve().as_uri(),args.channel)
