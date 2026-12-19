"""打包单 HTML。只读本地静态资源，不内联用户外部附件。 Python 3.9+"""
from pathlib import Path
import re, sys, base64, hashlib
from cinema import LIST, catalog
root=Path(__file__).resolve().parent.parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'index.html'
# One template. Keep the local desktop's historical PLAY launchers byte-identical
# to index.html. A test build aimed at another directory writes only that copy.
outputs=[out]
if out.resolve() in {root/'index.html',root/'PLAY.html'}:
    outputs=[root/'index.html',root/'PLAY.html']
# Never use the compiled page as a template: two builds must be byte-identical.
page=(root/'src/index.template').read_text(encoding='utf8')
if out.resolve() == (root/'src/index.template').resolve():
    raise ValueError('Refusing to overwrite the template')
def baked(name,mime):
    global page
    data=base64.b64encode((root/name).read_bytes()).decode('ascii')
    if name not in page:raise ValueError('Missing reference: '+name)
    page=page.replace(name,'data:'+mime+';base64,'+data)
baked('art/orbi/cinema/V01-cover.jpg','image/jpeg')
# A bounded 8-frame lead-in from V01 moves while the browser opens the MP4.
baked('art/orbi/cinema/prelude.webp','image/webp')
baked('art/orbi/title/wordmark.webp','image/webp')
baked('art/orbi/title/start.webp','image/webp')
# The opening loop and the approved finale are separate inert byte blocks.
# The finale never joins the title reel and is decoded only after the shift.
loop=root/'art/orbi/cinema/standby.mp4'
finale=root/'art/orbi/cinema/finale.mp4'
def replace_js(m):
    code=(catalog() if m[1]==LIST else (root/m[1]).read_text(encoding='utf8')).replace('</script','<\\/script')
    prefix=''
    if m[1]==LIST and loop.is_file() and loop.stat().st_size:
        encoded=base64.b64encode(loop.read_bytes()).decode('ascii')
        prefix='<script id="standbyBytes" type="application/octet-stream">'+encoded+'</script>\n'
    if m[1]=='src/finale.js':
        encoded=base64.b64encode(finale.read_bytes()).decode('ascii')
        prefix='<script id="finaleBytes" type="application/octet-stream">'+encoded+'</script>\n'
    return prefix+'<script>\n'+code+'\n</script>'
page=re.sub(r'<script src="([^"]+)"></script>',replace_js,page)
for image in sorted(set(re.findall(r'art/orbi/pair/[a-z]+\.webp',page))):
    baked(image,'image/webp')
for clip in sorted(set(re.findall(r"art/orbi/hello/[a-z]+\.mp3",page))):
    baked(clip,'audio/mpeg')
for style in ('src/app.css','src/letters.css','src/opening-room.css','src/career-atlas.css','src/wardrobe.css','src/shift.css','src/pair.css'):
    page=page.replace(f'<link rel="stylesheet" href="{style}">','<style>\n'+(root/style).read_text(encoding='utf8')+'\n</style>')
page+='\n<!-- Three.js r160.1 and GLTFExporter (classic script conversion).\n'+(root/'vendor/THREE-LICENSE.txt').read_text(encoding='utf8')+' -->'
if re.search(r'<script\s+src=|<link rel="stylesheet" href=',page):
    raise ValueError('Unpacked dependencies left in page')
data=page.encode('utf8')
for target in outputs:
    target.write_bytes(data)
    b=target.read_bytes()
    assert b==data
    print(target.resolve(),len(b),hashlib.sha256(b).hexdigest(),b.split(b'\n',1)[0].decode('utf8'))
