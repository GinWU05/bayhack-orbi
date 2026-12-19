"""本地实机检查。仅测试需要 Python Playwright；游戏无此依赖。"""
import hashlib, json, os, sys, time, threading, http.server, statistics, math, platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer
from contextlib import contextmanager
ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
sys.stdout.reconfigure(encoding='utf-8')
def readback(file):
    f=Path(file)
    b=f.read_bytes()
    first=b[:16].hex() if f.suffix in ('.png','.jpg','.glb','.mp4','.zip') else b.split(b'\n',1)[0][:100].decode('utf8','replace')
    print('readback',str(f),len(b),hashlib.sha256(b).hexdigest(),first,flush=True)
def audit_path(file):
    # When running the matrix, keep the supplied reference screenshots and reports intact.
    p=Path(file)
    if os.getenv('ORBI_TITLE_QA')=='1':
        rel=p.relative_to(ROOT) if p.is_relative_to(ROOT) else p
        if rel.parts[:2]==('qa','metrics'):return Path('qa/title/metrics',*rel.parts[2:])
        if rel.parts[:2]==('qa','shots'):return Path('.qa-local/start-screen/regression',*rel.parts[2:])
    if os.getenv('ORBI_QA_ISOLATE')!='1' or p.is_absolute():return p
    if p.parts[:2]==('qa','metrics'):return Path('qa/metrics/audit',*p.parts[2:])
    if p.parts and p.parts[0]=='qa':return Path('.qa-local/audit')/p
    return p
def save(file,data):
    f=audit_path(file)
    f.parent.mkdir(exist_ok=True,parents=True)
    f.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    readback(f)
class LocalPreview(ThreadingHTTPServer):
    # The preloader can issue a burst of same-host script requests before
    # a held script resumes. Avoid the default backlog of just five sockets.
    request_queue_size=96
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path=='/source-preview':
            # Tests can hold individual scripts; the real game only serves the compiled index.
            page=(ROOT/'src/index.template').read_bytes()
            self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8')
            self.send_header('Content-Length',str(len(page)))
            self.end_headers(); self.wfile.write(page); return
        if self.path=='/lifecycle-away':
            page=b'<!doctype html><meta charset=utf-8><link rel=icon href="data:,"><title>History cache check</title>'
            self.send_response(200);self.send_header('Content-Type','text/html')
            self.send_header('Content-Length',str(len(page)))
            self.end_headers();self.wfile.write(page);return
        public={'/art/orbi/orbi-idle.svg','/art/orbi/cinema/bay-entry.jpg',
                '/art/orbi/cinema/V01-cover.jpg','/art/orbi/title/start.png','/art/orbi/title/wordmark.png'}
        public.update('/art/orbi/cinema/'+k+'.mp4' for k in ('V01','V02','V03','V04a','V04b','V04','V05'))
        if self.path.startswith(('/.','/qa/','/art/')) and self.path not in public:
            return self.send_error(404)
        # Match a normal static server for single-range desktop MP4 requests.
        # Metadata can be at the end; the browser may close a prior read at seek.
        if self.path in public and self.path.endswith('.mp4'):
            file=ROOT/self.path[1:]
            if not file.is_file():return self.send_error(404)
            total=file.stat().st_size
            first,last=0,total-1
            target=self.headers.get('Range','')
            if target.startswith('bytes='):
                try:
                    start,end=target[6:].split('-')
                    first=int(start) if start else max(0,total-int(end))
                    if start and end:last=min(last,int(end))
                    if not 0<=first<=last:raise ValueError()
                except ValueError:
                    self.send_response(416)
                    self.send_header('Content-Range','bytes */%d'%total)
                    self.end_headers();return
                self.send_response(206)
                self.send_header('Content-Range','bytes %d-%d/%d'%(first,last,total))
            else:self.send_response(200)
            count=last-first+1
            self.send_header('Content-Type','video/mp4')
            self.send_header('Accept-Ranges','bytes')
            self.send_header('Content-Length',str(count))
            self.end_headers()
            try:
                with file.open('rb') as stream:
                    stream.seek(first)
                    while count:
                        block=stream.read(min(count,131072))
                        if not block:break
                        self.wfile.write(block)
                        count-=len(block)
            except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):pass
            return
        super().do_GET()
@contextmanager
def desktop(channel='chrome',http=False,size=(1440,900),reduced=False,history_cache=False,scale=1):
    failed=[]
    server=None
    if http:
        server=LocalPreview(('127.0.0.1',0),Handler)
        threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            startup=({'ignore_default_args':['--disable-back-forward-cache'],
                      'args':['--enable-features=BackForwardCache']} if history_cache else {})
            br=pw.chromium.launch(headless=True,channel=channel,**startup)
            p=br.new_page(viewport=dict(width=size[0],height=size[1]),accept_downloads=True,device_scale_factor=scale,
                          reduced_motion='reduce' if reduced else 'no-preference')
            p.set_default_timeout(18000)
            p.set_default_navigation_timeout(90000)
            p.on('pageerror',lambda e: (failed.append(str(e)),print('PAGE ERROR',str(e),flush=True)))
            p.on('console',lambda m: print(m.type,m.text[:200],m.location.get("url","")[:130]) if m.type=='error' else None)
            p.on('request',lambda r: failed.append('external request: '+r.url[:90]) if r.url.startswith(('https:','http:')) and not (http and r.url.startswith(base)) else None)
            base=('http://127.0.0.1:%s/'%server.server_port) if http else ROOT.as_uri()+'/'
            if not http:p.context.set_offline(True)
            print('browser',channel,br.version,base,flush=True)
            try:
                yield p,base
                assert not failed,failed
            finally:br.close()
    finally:
        if server:server.shutdown();server.server_close()
def snap(p,dest,name,delay=100):
    p.wait_for_timeout(delay)
    path=audit_path(Path(dest)/(name+'.png'))
    path.parent.mkdir(parents=True,exist_ok=True)
    p.screenshot(path=str(path),timeout=40000)
    readback(path)
def act(p,name):
    p.locator('[data-a="'+name+'"]:visible').first.click()
def accept_offer(p,first):
    assert first in ('person','material')
    assert p.get_attribute('body','data-phase')=='jobs'
    assert p.evaluate('studio.offer.index===0')
    act(p,'priority-'+first)
    assert p.get_attribute('[data-a=priority-'+first+']','aria-pressed')=='true'
    act(p,'accept')
    assert p.evaluate('studio.offer.accepted')
def device(p):
    return p.evaluate("""()=>{const gl=studio.renderer.getContext(),ex=gl.getExtension('WEBGL_debug_renderer_info');
        return {browser:navigator.userAgent,device:ex?gl.getParameter(ex.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),cores:navigator.hardwareConcurrency,screen:[innerWidth,innerHeight],dpr:devicePixelRatio}}""")
def stats(p):
    return p.evaluate("""()=>{let r=studio.renderer, tex=new Set(), bytes=0,mat=new Set();
        studio.scene.traverse(o=>{if(o.material)for(const m of [].concat(o.material))mat.add(m)});
        for(const m of mat)for(const t of Object.values(m)){
            if(!t?.isTexture||tex.has(t))continue;
            tex.add(t);const im=t.image||{};bytes+=(im.width||0)*(im.height||0)*4*(t.generateMipmaps?4/3:1);
        }
        return {calls:r.info.render.calls,triangles:r.info.render.triangles,gpuTextures:r.info.memory.textures,
          sceneTextures:tex.size,estimatedRGBA8MiB:+(bytes/1048576).toFixed(2),pixelRatio:r.getPixelRatio()}
    }""")

def start(p,book=True):
    p.wait_for_function("window.studio && window.cinema && document.body.dataset.phase==='launch'")
    p.click('#freeStart')
    p.wait_for_function("walker.active && !walker.guiding && cinema.status.transfers===1")
    if book:
        p.keyboard.press('1')
        p.wait_for_function("!walker.guiding && walker.nearby==='home'",timeout=32000)
        p.keyboard.press('e')
        p.wait_for_function("document.body.dataset.phase==='cover'")

def guide(p,n,timeout=32000):
    p.keyboard.press(str(n))
    p.wait_for_function('!walker.guiding',timeout=timeout)
    key={1:'home',2:'',3:'sit',4:'pier'}[n]
    assert p.evaluate("walker.nearby")==key, p.evaluate('({area:walker.area,pose:walker.pose})')
