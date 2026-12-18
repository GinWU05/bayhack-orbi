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
    first=b[:16].hex() if f.suffix in ('.png','.glb','.mp4','.zip') else b.split(b'\n',1)[0][:100].decode('utf8','replace')
    print('readback',str(f),len(b),hashlib.sha256(b).hexdigest(),first,flush=True)
def save(file,data):
    f=Path(file)
    f.parent.mkdir(exist_ok=True,parents=True)
    f.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    readback(f)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path.startswith(('/.','/qa/','/art/')) and self.path!='/art/orbi/orbi-idle.svg':
            return self.send_error(404)
        super().do_GET()
@contextmanager
def desktop(channel='chrome',http=False,size=(1440,900),reduced=False):
    failed=[]
    server=None
    if http:
        server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            br=pw.chromium.launch(headless=True,channel=channel)
            p=br.new_page(viewport=dict(width=size[0],height=size[1]),accept_downloads=True,
                          reduced_motion='reduce' if reduced else 'no-preference')
            p.set_default_timeout(18000)
            p.on('pageerror',lambda e: (failed.append(str(e)),print('PAGE ERROR',str(e),flush=True)))
            p.on('console',lambda m: print(m.type,m.text[:200]) if m.type=='error' else None)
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
    path=Path(dest)/(name+'.png')
    path.parent.mkdir(parents=True,exist_ok=True)
    p.screenshot(path=str(path),timeout=40000)
    readback(path)
def act(p,name):
    p.locator('[data-a="'+name+'"]:visible').first.click()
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
    p.wait_for_function("window.studio && document.body.dataset.phase==='launch'")
    p.click('#playNow')
    p.get_by_role('button',name='直接探索',exact=True).click()
    if book:
        p.keyboard.press('1')
        p.wait_for_function("!walker.guiding && walker.nearby==='home'",timeout=14000)
        p.keyboard.press('e')
        p.wait_for_function("document.body.dataset.phase==='cover'")

def guide(p,n,timeout=16500):
    p.keyboard.press(str(n))
    p.wait_for_function('!walker.guiding',timeout=timeout)
    key={1:'home',2:'',3:'sit',4:'pier'}[n]
    assert p.evaluate("walker.nearby")==key, p.evaluate('({area:walker.area,pose:walker.pose})')
