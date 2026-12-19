"""Desktop acceptance matrix. Serial subprocesses; preserve stdout, stderr and every result."""
import argparse, datetime, hashlib, json, os, sys, subprocess, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
W=((1280,720),(1440,900),(1920,1080))
def py(name,*args):return ['python','-B','-u','qa/'+name+'.py',*map(str,args)]
groups={
 'core':{k:py(k,*a) for k,a in (('stage',['play']),('world',[1440,'src']),('regress',[]),
   ('motion',[]),('solids',[]),('models',[]),('route',[1440,1280,1920]))},
 'desktop':{k+str(w):py(k,w) for w,h in W for k in ('world','stroll','gestures','navigation')},
 'journey':{
    'internship':py('offer','internship','--standalone','--first','person'),
    'day':py('shift','day','--entry','index.html'),
    'narrow-mail':py('offer','tryMailFinal','--first','material','--width',1024,'--height',810,'--standalone'),
    'narrow-day':py('shift','tryDayFinal','--width',1024,'--height',810,'--auto-return'),
    'resume':py('journey_test','session'),'doors':py('journey_test','doors'),
    'loading':py('loading'),'handoff':py('handoff'),
    'edges':py('edges','verified'),'scaling':py('desktop_scale','scaling'),
    'interruptions':py('interruptions','verified'),'continuity':py('continuity','verified'),
    'windows':py('window_fit','verified'),'targets':py('targets','verified')},
 'gallery':{
    'stills':py('artcheck','final','--width',1672),
    'budget':py('budget','final'),
    'opening':py('opening','opening',1.2,7,9,10.6,12.8,15.7,17.1,18.1,22.7,25.75,27.5,
                  29.55,31,34,36.8,38.14,39.2,41,'--width',1280,'--entry','index.html')},
 'package':{'persistence':['node','qa/persistence.cjs'],'cold':py('startup','ready','--driver'),'clock':py('record','--clock-only'),
            'arrival':py('arrival','checked','--entry','index.html'),
            'replay':py('replay'),
            'visibility':py('visibility','bundle'),
            'greet-input':py('record','--verify-only'),
            'traverse-input':py('record','walk','--verify-only')},
 'playback':{'fallback':py('film_test','fallback'),
             'decoder':py('film_test','fixtures','short','backup','charts')},
 'artperf':{'source-1080':py('artcheck','native','--performance',2),
            'standalone-1080':py('artcheck','bundle','--entry','index.html','--performance',2)},
 'performance':{k+str(w):py(k,'audit',*([w] if k=='walkperf' else ['chrome',w,h]))
    for w,h in W for k in ('walkperf','perf')},
}
def load_sample():
 # Whole-host utilization, not the game's process usage. Read cumulative
 # counters outside each test so observation itself doesn't compete for frames.
 if sys.platform!='win32':return None
 import ctypes
 v=[ctypes.c_ulonglong() for _ in range(3)]
 if not ctypes.windll.kernel32.GetSystemTimes(*(ctypes.byref(n) for n in v)):return None
 return [n.value for n in v]

if __name__=='__main__':
 ap=argparse.ArgumentParser()
 ap.add_argument('label')
 ap.add_argument('part',nargs='+')
 ap.add_argument('--timing-name',default='audit')
 opts=ap.parse_args()
 if not opts.label.replace('-','').isalnum():ap.error('label must be alphanumeric or hyphen')
 if not opts.timing_name.replace('-','').isalnum():ap.error('invalid timing name')
 for cmd in groups['performance'].values():cmd[4]=opts.timing_name
 everything={k:q for r in groups.values() for k,q in r.items()}
 tasks={}
 for name in opts.part:
  if name=='all':tasks.update(everything)
  elif name in groups:tasks.update(groups[name])
  elif name in everything:tasks[name]=everything[name]
  else:ap.error('unknown test '+name)
 logfile=ROOT/'qa/metrics/runs'/(opts.label+'.jsonl')
 logfile.parent.mkdir(exist_ok=True,parents=True)
 failures=[]
 env={**os.environ,'PYTHONUTF8':'1','PYTHONDONTWRITEBYTECODE':'1'}
 for test,cmd in tasks.items():
  # New reports have their own filenames; don't redirect their gallery images.
  isolate='0' if any(test in groups[g] for g in ('journey','gallery','playback','package','artperf')) else '1'
  env['ORBI_QA_ISOLATE']=isolate
  print(test,' '.join(cmd),flush=True)
  entry_sha=hashlib.sha256((ROOT/'index.html').read_bytes()).hexdigest()
  sample=load_sample()
  started=time.monotonic()
  try:
   proc=subprocess.run(cmd,capture_output=True,env=env,cwd=ROOT,timeout=1200)
   out,err,rc=proc.stdout,proc.stderr,proc.returncode
  except subprocess.TimeoutExpired as e:
   out,err,rc=e.stdout or b'',(e.stderr or b'')+b'\nTimeout 1200s',124
  sec=round(time.monotonic()-started,3)
  info=dict(test=test,cwd=str(ROOT),utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
   env={'ORBI_QA_ISOLATE':isolate},play_sha256=entry_sha,command=cmd,seconds=sec,exit=rc,
   stdout=out.decode('utf8','replace'),stderr=err.decode('utf8','replace'))
  last=load_sample()
  if sample and last:
   idle,kernel,user=[b-a for a,b in zip(sample,last)]
   if kernel+user:info['wholeHostCPUPercent']=round(100*(1-idle/(kernel+user)),2)
  if entry_sha!=hashlib.sha256((ROOT/'index.html').read_bytes()).hexdigest():
   rc=125;info['exit']=rc;info['stderr']+='\nindex.html changed during this test'
  row=json.dumps(info,ensure_ascii=False).encode('utf8')+b'\n'
  with logfile.open('ab') as f:f.write(row)
  data=logfile.read_bytes()
  assert data.endswith(row)
  first=json.loads(data.splitlines()[0])['test']
  print('readback',logfile.relative_to(ROOT),len(data),hashlib.sha256(data).hexdigest(),'first test',first,flush=True)
  print('exit',rc,sec,'s |',info['stdout'].strip().split('\n')[-1][:320],flush=True)
  if rc!=0:
   print((info['stderr'] or info['stdout'])[-1750:],flush=True)
   failures.append(test)
 print('tests',len(tasks),'failed',len(failures),failures,flush=True)
 sys.exit(int(bool(failures)))
