"""打包单 HTML。只读本地静态资源，不内联用户外部附件。 Python 3.9+"""
from pathlib import Path
import re, sys, base64, hashlib
from cinema import LIST, catalog
root=Path(__file__).resolve().parent.parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'index.html'
# Redirect the old root output argument so an earlier local shortcut cannot
# recreate a second public entry. QA may still build into a separate folder.
if out.parent.resolve() == root and out.suffix.lower() == '.html':
    out=root/'index.html'
# Never use the compiled page as a template: two builds must be byte-identical.
page=(root/'src/index.template').read_text(encoding='utf8')
if out.resolve() == (root/'src/index.template').resolve():
    raise ValueError('Refusing to overwrite the template')
def baked(name,mime):
    global page
    data=base64.b64encode((root/name).read_bytes()).decode('ascii')
    if name not in page:raise ValueError('Missing reference: '+name)
    page=page.replace(name,'data:'+mime+';base64,'+data)
baked('art/orbi/orbi-idle.svg','image/svg+xml')
baked('art/orbi/cinema/V01-cover.jpg','image/jpeg')
baked('art/orbi/title/wordmark.png','image/png')
baked('art/orbi/title/start.png','image/png')
# Only the approved standby clip travels in the offline HTML. Future story
# shots still use the relative catalog, never a path in the user's videos folder.
loop=root/'art/orbi/cinema/V01.mp4'
def replace_js(m):
    code=(catalog() if m[1]==LIST else (root/m[1]).read_text(encoding='utf8')).replace('</script','<\\/script')
    prefix=''
    if m[1]==LIST and loop.is_file() and loop.stat().st_size:
        encoded=base64.b64encode(loop.read_bytes()).decode('ascii')
        prefix='<script id="standbyBytes" type="application/octet-stream">'+encoded+'</script>\n'
    return prefix+'<script>\n'+code+'\n</script>'
page=re.sub(r'<script src="([^"]+)"></script>',replace_js,page)
page=page.replace('<link rel="stylesheet" href="src/app.css">','<style>\n'+(root/'src/app.css').read_text(encoding='utf8')+'\n</style>')
page+='\n<!-- Three.js r160.1 and GLTFExporter (classic script conversion).\n'+(root/'vendor/THREE-LICENSE.txt').read_text(encoding='utf8')+' -->'
if re.search(r'<script\s+src=|<link rel="stylesheet" href=',page):
    raise ValueError('Unpacked dependencies left in page')
out.write_bytes(page.encode('utf8'))
b=out.read_bytes()
assert b==page.encode('utf8')
print(out.resolve(),len(b),hashlib.sha256(b).hexdigest(),b.splitlines()[0].decode('utf8'))
