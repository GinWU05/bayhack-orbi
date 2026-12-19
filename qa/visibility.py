"""Exercise the actual game draw path. Compare cropped batches to an untrimmed GPU replay.
There is no image input to gameplay. No clock advances between the two gl.readPixels calls.
"""
import argparse
from artcheck import VIEWS
from desktop import desktop, device, save

# Capture the pristine instance streams once, before the director visits the first camera.
CAPTURE="""Object.defineProperty(window,'directStudio',{
 configurable:true,set(factory){
  Object.defineProperty(window,'directStudio',{value:J=>{
   const items=[];
   J.scene.traverse(o=>{
    if(o.isInstancedMesh&&o.parent.name==='Orchard')items.push({
      o,ink:o.instanceColor.array.slice(),mat:o.instanceMatrix.array.slice(),total:o.count
    });
    else if(o.shoreBins)items.push({o});
   });
   window.budgetControls=items;
   return factory(J)
  }})
 }
})"""
CHECK="""pose=>{
 const [eye,aim,f]=pose,{scene,renderer:r,camera}=studio,gl=r.getContext();
 const local=a=>new THREE.Vector3(...a).sub(studio.room.position).toArray();
 studio.presets.photo=[local(eye),local(aim),f,0];studio.go('photo',true);studio.render();
 function sample(){
  r.render(scene,camera);
  const buf=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
  gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,buf);
  const {triangles,calls}=r.info.render;
  return {triangles,calls,buf}
 }
 const reduced=sample(),undo=[];
 let complete;
 try{
  for(const {o,ink,mat,total} of budgetControls){
   const old=o.visible;
   undo.push(()=>o.visible=old);o.visible=true;
   if(mat){
    const n=o.count,src=o.instanceMatrix.array.slice(),cols=o.instanceColor.array.slice();
    function upload(x,c,k){
      o.instanceMatrix.array.set(x);o.instanceColor.array.set(c);o.count=k;
      o.instanceColor.needsUpdate=o.instanceMatrix.needsUpdate=true
    }
    undo.push(()=>upload(src,cols,n));upload(mat,ink,total)
   }else{
    const fn=o.onBeforeRender;
    if(o.geometry.drawRange.count!==Infinity)throw Error('Clipped a shadow or export mesh: '+o.name);
    undo.push(()=>o.onBeforeRender=fn);o.onBeforeRender=()=>{};
   }
  }
  complete=sample()
 }finally{for(const fn of undo)fn()}
 const restored=sample();
 function different(buf){
  let pixels=0,max=0,left=Infinity,top=Infinity,right=0,bottom=0;
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  for(let i=0;i<buf.length;i+=4){
   let d=Math.max(Math.abs(reduced.buf[i]-buf[i]),Math.abs(reduced.buf[i+1]-buf[i+1]),Math.abs(reduced.buf[i+2]-buf[i+2]));
   if(d>2){
    pixels++;max=Math.max(max,d);const x=i/4%w,y=h-1-Math.floor(i/4/w);
    left=Math.min(x,left);top=Math.min(y,top);right=Math.max(x,right);bottom=Math.max(y,bottom)
   }
  }
  return {pixels,max,area:pixels?[left,top,right,bottom]:null}
 }
 return {tested:budgetControls.length,trim:reduced.triangles,all:complete.triangles,
  extraCalls:complete.calls-reduced.calls,changed:different(complete.buf),restored:different(restored.buf),
  error:gl.getError()}
}"""

if __name__=='__main__':
 ap=argparse.ArgumentParser()
 ap.add_argument('label')
 ap.add_argument('--entry',choices=('index.html','PLAY.html'),default='PLAY.html')
 args=ap.parse_args()
 assert args.label.isalnum()
 errors=[]
 with desktop(reduced=True,size=(1440,900)) as (p,base):
  p.add_init_script(CAPTURE)
  p.on('console',lambda m:errors.append(m.text[:360]) if m.type=='error' else None)
  p.goto(base+args.entry)
  p.wait_for_function("window.studio && window.budgetControls",timeout=90000)
  report=dict(method="Live GPU buffers, cropped / full / restored, same pose and lighting, RGB tolerance 2/255. Full toggles street index spans and planted instance lists only.",entry=args.entry,device=device(p),runs={})
  for w,h in ((1440,900),(1920,1080),(1024,810)):
   p.set_viewport_size({'width':w,'height':h})
   p.wait_for_function("w=>studio.renderer.domElement.width===w",arg=w)
   for name,pose in VIEWS.items():
    if w!=1440 and name not in ('F_Bay','turn','G_Office','seated','study','under-tree','reverse','door','porch-turn','walkway'):continue
    key=str(w)+'-'+name
    q=report['runs'][key]=p.evaluate(CHECK,pose)
    print(key,'triangles',q['all'],'->',q['trim'],'changed',q['changed'],flush=True)
    if not(q['tested']>10 and q['all']>=q['trim'] and not q['error'] and not q['restored']['pixels'] and not q['changed']['pixels']):
     errors.append(key)
  report['errors']=errors
  save('qa/metrics/visibility-'+args.label+'.json',report)
  assert not errors,errors
  print('PASS',len(report['runs']),'fixed and reverse views: no visible loss in clipped geometry, exact draw restoration within 2/255')
