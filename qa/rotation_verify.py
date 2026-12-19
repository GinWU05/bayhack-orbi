"""Repeatable local acceptance run. Captures each subprocess and reopens every output."""
from pathlib import Path
from datetime import datetime
import argparse
import json
import re
import subprocess
import sys

import hashlib

BASE=Path(__file__).resolve().parents[1]
ROOT=BASE
LOCAL=BASE/'.qa-local'/'rotation'
L=BASE/'content/scripts/loan.md'
M=BASE/'content/scripts/ma.md'
PY=[sys.executable,'-B','-X','utf8']
SOURCE=[L,M,BASE/'index.html',BASE/'PLAY.html']
SHOTS=['title','morning','desk','intro-L','L01','L03','L05','L06','L07','L08','report-E3',
       'intro-M','M01','M03','M04','M05','M06','M07','M08','night-M','journal-M']
ROUTES=['E1','E2','E3','E1-C','E2-C','M','M+','M-A']


def inspect(file):
    b=file.read_bytes()
    first=b[:16].hex() if file.suffix in {'.png','.mp4','.webp'} else b.split(b'\n',1)[0].decode('utf8','replace').rstrip('\r')
    return dict(name=file.name,relative=file.relative_to(ROOT).as_posix(),bytes=len(b),first=first,
                sha256=hashlib.sha256(b).hexdigest())


def load(f):
    return json.loads(f.read_text(encoding='utf8'))


def verify(full):
    stamp=datetime.now().strftime('rotation_%Y%m%d_%H%M%S_%f')
    dest=LOCAL/stamp
    dest.mkdir(exist_ok=False,parents=True)
    book=dest/'commands.jsonl'
    result=dest/'result.json'
    print('RUN',stamp,flush=True)
    def log(event):
        with book.open('a',encoding='utf8',newline='\n') as out:
            out.write(json.dumps(event,ensure_ascii=False)+'\n')
        with book.open(encoding='utf8') as q:
            assert json.loads(q.readline())['id']==stamp
    log({'source':[inspect(L),inspect(M)],'full':full,'id':stamp,
         'method':'local PowerShell / Python / Node.js / Playwright desktop, isolated profile'})
    def run(cmd,cwd=BASE):
        cmd=[str(x) for x in cmd]
        print(subprocess.list2cmdline(cmd),flush=True)
        out=subprocess.run(cmd,cwd=cwd,capture_output=True)
        stdout=out.stdout.decode('utf-8','replace')
        stderr=out.stderr.decode('utf-8','replace')
        log(dict(cmd=cmd,cwd=str(cwd),stdout=stdout,stderr=stderr,exit=out.returncode))
        if out.returncode:
            print(stdout[-1500:],stderr[-2000:],flush=True)
        elif stdout.strip():
            print(stdout.strip().splitlines()[-1][:450],flush=True)
        out.check_returncode()
        return stdout
    def readfiles(files):
        rows=[inspect(f) for f in files]
        for row in rows:
            assert row['bytes']>0 and row['first'],row
            log({'readback':row})
        return rows
    def folder(label):
        return LOCAL/(stamp+'_'+label)
    inputs=readfiles(SOURCE)
    run(PY+['tools/prepare_rotation.py','--check'])
    for src in re.findall(r'<script src="([^"]+)"',(BASE/'src/index.template').read_text(encoding='utf8')):
        assert (BASE/src).is_file()
        run(['node','--check',src])
    for name in ['check','port','rig','notebook','persistence','rotation','letters']:
        run(['node','qa/'+name+'.cjs'])
    test=dest/'rebuilt.html'
    run(PY+['tools/standalone.py',test],ROOT)
    data=test.read_bytes()
    assert data==(BASE/'PLAY.html').read_bytes()==(ROOT/'PLAY.html').read_bytes()
    assert data==(BASE/'index.html').read_bytes()
    html=data.decode()
    # Only the unchanged teammate API has this legacy default; it is not an active case.
    assert html.count('LD-01')==1 and "packId = 'LD-01'" in html
    html=html.replace("packId = 'LD-01'",'')
    import base64
    movie=re.search(r'<script id="standbyBytes"[^>]*>([^<]+)</script>',html)
    assert movie and base64.b64decode(movie[1],validate=True)==(BASE/'art/orbi/cinema/standby.mp4').read_bytes()
    lead=(BASE/'art/orbi/cinema/prelude.webp').read_bytes()
    assert base64.b64encode(lead) in data and 'id="standbyLead"' in html
    assert b'WEBP' in lead[:16] and 'steps(7,end)' in html
    finale=re.search(r'<script id="finaleBytes"[^>]*>([^<]+)</script>',html)
    assert finale and base64.b64decode(finale[1],validate=True)==(BASE/'art/orbi/cinema/finale.mp4').read_bytes()
    assert html.count('<video')==1 and '<video id="finale" preload="none"' in html
    for image in (BASE/'art/orbi/pair').glob('*.webp'):
        assert base64.b64encode(image.read_bytes()) in data,image.name
    for old in ['加急费','制衣厂','"M20"','"L19"','orbi-skin.js','切换街景','切换待机视频','LD-01','顾律师','差额两千','周予宁','选择岗位','窗边书屋','<script src=','<link rel="stylesheet"']:
        assert old not in html,old
    assert all(t in html for t in ('那笔十万块','今天，我是一名并购律师','和小饼聊聊 · 更新报告','我的报告','小饼形象','语音输入','开始体验','接受，去上班','操作提示','问小饼','时间线','片尾'))
    log({'rebuilt':inspect(test),'sameBytes':True,'oldContentAbsent':True})
    summary={'run':stamp,'inputs':inputs,'rebuilt':inspect(test),'suites':{}}
    if full:
        def exercise(label,args,script='rotation_play.py'):
            out=folder(label)
            run(PY+['qa/'+script,'--name',out.name]+args)
            artifacts=readfiles(sorted(f for f in out.rglob('*') if f.is_file()))
            facts=load(out/('play.json' if script=='rotation_play.py' else 'interactive.json'))
            s={'engine':facts['engine'],'folder':out.relative_to(BASE).as_posix(),'outputs':artifacts}
            if 'paths' in facts:
                s.update(routes=facts['paths'],states=len(facts['frames']),events=len(facts['events']))
                assert all(not f['overflow'] and not f['invalid'] and not f['clashes'] for f in facts['frames'])
            else:
                s.update(checks=facts['checks'],layouts=len(facts['layout']),context=facts['context'],
                         timing={k:{n:x for n,x in v.items() if n!='intervals'} for k,v in facts['timing'].items()})
            summary['suites'][label]=s
            return facts
        all_paths=exercise('solo',['--entry','PLAY.html','--isolated','--paths',*ROUTES,'--shots',*SHOTS])
        assert [r['path'] for r in all_paths['paths']]==ROUTES
        assert set().union(*(set(r['steps']) for r in all_paths['paths'])) == (
            {'L%02d'%n for n in range(1,9)} | {'M%02d'%n for n in range(1,9)})
        # The three possible L endings depend on L05 and L07 only.
        for r in all_paths['paths']:
            a=r['answers']
            if 'L05' not in a:continue
            expected='E1' if a['L07']=='A' else 'E2' if a['L05']!='B' else 'E3' if a['L07']=='B' else 'E1'
            assert r['outcome']['code']==expected
        log({'verifiedAgainstScript':[str(L),str(M)],'paths':ROUTES,'nodes':16})
        exercise('edge',['--entry','index.html','--channel','msedge','--size','1920x1080',
            '--paths','E2','M','--shots','desk','M03','M08','journal-E2'])
        exercise('http',['--http','--size','1024x768','--extra','--paths','E3','M',
            '--shots','morning','desk','L01','L03','M03','M06','journal-M'])
        exercise('laptop',['--entry','PLAY.html','--size','1093x600','--scale','1.25','--extra','--paths','E1','M+',
            '--shots','morning','desk','L02-compare','L06','L08','M05','M06','journal-M+'])
        exercise('motion',['--entry','PLAY.html','--paths','E2-C','M+','--size','1280x720','--motion','--extra',
            '--shots','outbound','desk','L02-compare','L06','homebound-E2-C','night-E2-C','quote-L','M04','M08','homebound-M+'])
        exercise('inputs',['--entry','PLAY.html'],'rotation_interaction.py')
    assert readfiles(SOURCE)==inputs,'Live source or delivered file changed while testing'
    summary['complete']=True
    result.write_bytes((json.dumps(summary,ensure_ascii=False,indent=2)+'\n').encode())
    log({'summary':inspect(result),'pass':True})
    print(json.dumps(inspect(result),ensure_ascii=False))
    print(json.dumps(inspect(book),ensure_ascii=False)[:310])
    print('PASS',stamp,','.join(summary['suites']) or 'deterministic')


if __name__=='__main__':
    opts=argparse.ArgumentParser(description=__doc__)
    opts.add_argument('--full',action='store_true',help='also test isolated desktop entries, controls, layouts and context recovery')
    verify(opts.parse_args().full)
