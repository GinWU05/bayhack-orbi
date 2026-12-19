"""Read back the two exported GLB copies, never overwrite art/ or export attached files."""
import struct
from desktop import *

def read_glb(path):
 b=path.read_bytes()
 assert struct.unpack_from('<4sII',b)==(b'glTF',2,len(b))
 length,kind=struct.unpack_from('<I4s',b,12)
 assert kind==b'JSON'
 data=json.loads(b[20:20+length])
 assert all('uri' not in i for k in ('images','buffers') for i in data[k])
 assert data.get('meshes') and data.get('images') and data['scenes']
 index=data['scenes'][0]['nodes'][0]
 a=data['nodes'][index]
 assert a.get('translation',[0,0,0])==[0,0,0]
 assert a.get('matrix',[0]*16)[12:15]==[0,0,0]
 return data
with desktop() as (p,base):
 p.goto(base+'index.html')
 p.wait_for_function('window.exportLegalModel && window.studio')
 files=Path('.qa-local/export-check')
 files.mkdir(parents=True,exist_ok=True)
 for stage,names in [('dawn',('Career_pass','Career_reverse','FuturePhone','Offer_screen','House_keys','Graduation_notes')),
                     ('meeting',('Anchor_clientEye','Anchor_clientHands','Anchor_listener','Client_01'))]:
  out=files/(stage+'.glb')
  with p.expect_download(timeout=55000) as result:
   p.evaluate('id=>exportLegalModel(id)',stage)
  result.value.save_as(out);readback(out)
  model=read_glb(out)
  assert all(any(n.get('name')==target for n in model['nodes']) for target in names)
  if stage=='dawn':
   assert all('mesh' not in n for n in model['nodes'] if n.get('name') in ('Career_pass','Career_reverse'))
  print('PASS',stage,'local origin and anchors, embedded images',len(model['images']),'meshes',len(model['meshes']),flush=True)
