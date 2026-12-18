"""打包单 HTML。只读本地静态资源，不内联用户外部附件。 Python 3.9+"""
from pathlib import Path
import re, sys, base64, hashlib
root=Path(__file__).resolve().parent.parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'PLAY.html'
page=(root/'index.html').read_text(encoding='utf8')
icon='art/orbi/orbi-idle.svg'
page=page.replace(icon,'data:image/svg+xml;base64,'+base64.b64encode((root/icon).read_bytes()).decode())
def replace_js(m):
    code=(root/m[1]).read_text(encoding='utf8').replace('</script','<\\/script')
    return '<script>\n'+code+'\n</script>'
page=re.sub(r'<script src="([^"]+)"></script>',replace_js,page)
page=page.replace('<link rel="stylesheet" href="src/app.css">','<style>\n'+(root/'src/app.css').read_text(encoding='utf8')+'\n</style>')
page+='\n<!-- Three.js r160.1 and GLTFExporter (classic script conversion).\n'+(root/'vendor/THREE-LICENSE.txt').read_text(encoding='utf8')+' -->'
out.write_bytes(page.encode('utf8'))
b=out.read_bytes()
assert b==page.encode('utf8')
print(out.resolve(),len(b),hashlib.sha256(b).hexdigest(),b.splitlines()[0].decode('utf8'))
