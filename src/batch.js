// Room-local static batching. Keep UVs, authored per-vertex occlusion and shader hooks.
window.batchStatic=function(T,root,shoreAxis){
 root.updateWorldMatrix(true,true);
 const basis=root.matrixWorld.clone().invert(),parts=new Map();
 root.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||!o.visible||Array.isArray(o.material)||
     o.userData.pick||o.userData.live||o.userData.combined||o.name==='Printing')return;
  const m=o.material,g=o.geometry;
  // Only fixed, one-sided planes in front of an opaque backing (or ground).
  const sheet=o.name==='Soft_join'||o.name==='Salt_glass';
  if(!m.color||!g.attributes.normal||m.transparent&&!sheet||m.alphaTest||m.emissive?.getHex()||
     m.map&&!g.attributes.uv||m.isShaderMaterial||m.side===T.BackSide)return;
  const k=[m.type,m.metalness,m.roughness,m.side,m.map?.uuid,m.bumpMap?.uuid,m.envMap?.uuid,
           m.envMapIntensity,m.transparent,m.depthWrite,m.blending,m.userData.recipe||'',o.castShadow,o.receiveShadow,o.renderOrder].join('/');
  if(!parts.has(k))parts.set(k,[]);
  parts.get(k).push(o)
 });
 for(const list of parts.values()){
  if(list.length<2)continue;
  const base=list[0],source=base.material,material=source.clone();
  // Material.clone does not preserve onBeforeCompile.
  material.onBeforeCompile=source.onBeforeCompile;
  material.customProgramCacheKey=source.customProgramCacheKey;
  let count=0,tris=0;
  for(const {geometry:g} of list){
   count+=g.attributes.position.count;tris+=g.index?.count||g.attributes.position.count
  }
  const stride=source.transparent?4:3;
  const xyz=new Float32Array(count*3),norm=new Float32Array(count*3),rgb=new Float32Array(count*stride);
  const uv=(source.map||source.bumpMap)?new Float32Array(count*2):null;
  const indices=count>65535?new Uint32Array(tris):new Uint16Array(tris);
  const m=new T.Matrix4(),n=new T.Matrix3(),pt=new T.Vector3();
  // The two tree rows, quay and opposite shore span many fields of view.
  // Keep their static indices contiguous in spatial order so either end can
  // be skipped without uploading anything when the camera moves.
  const trim=shoreAxis&&!source.transparent&&tris>4500;
  const bins=[],lanes=new Map(),bounds=new T.Box3();
  let bin;
  if(trim){
   const step=base.castShadow?1.75:4;
   for(const o of list){
    const g=o.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    // Branch vertices are already in world space; their object position is 0.
    lanes.set(o,Math.floor((bounds.min[shoreAxis]+bounds.max[shoreAxis])/(2*step)))
   }
   list.sort((a,b)=>lanes.get(a)-lanes.get(b))
  }
  let off=0,ix=0;
  for(const o of list){
   const g=o.geometry,a=g.attributes.position,b=g.attributes.normal,tx=g.attributes.uv,c=o.material.color;
   const col=o.material.vertexColors?g.attributes.color:null;
   if(trim){
    const lane=lanes.get(o);
    if(bin?.lane!==lane){
     bin={lane,from:ix,to:ix,box:new T.Box3()};bins.push(bin)
    }
    bin.box.union(bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld))
   }
   m.multiplyMatrices(basis,o.matrixWorld);n.getNormalMatrix(m);
   for(let i=0;i<a.count;i++){
    const j=(off+i)*3;
    pt.fromBufferAttribute(a,i).applyMatrix4(m).toArray(xyz,j);
    pt.fromBufferAttribute(b,i).applyNormalMatrix(n).toArray(norm,j);
    const v=(off+i)*stride;
    rgb[v]=c.r*(col?col.getX(i):1);rgb[v+1]=c.g*(col?col.getY(i):1);rgb[v+2]=c.b*(col?col.getZ(i):1);
    if(stride===4)rgb[v+3]=o.material.opacity;
    if(uv&&tx){uv[(off+i)*2]=tx.getX(i);uv[(off+i)*2+1]=tx.getY(i)}
   }
   const flipped=m.determinant()<0,index=g.index?.array;
   for(let i=0,l=index?.length||a.count;i<l;i+=3){
    indices[ix++]=off+(index?index[i]:i);
    const x=flipped?2:1,y=3-x;
    indices[ix++]=off+(index?index[i+x]:i+x);indices[ix++]=off+(index?index[i+y]:i+y)
   }
   if(bin)bin.to=ix;
   off+=a.count;o.removeFromParent()
  }
  const geo=new T.BufferGeometry();
  for(const [key,attr] of [['position',xyz],['normal',norm],['color',rgb]])geo.setAttribute(key,new T.BufferAttribute(attr,key==='color'?stride:3));
  if(uv)geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  geo.setIndex(new T.BufferAttribute(indices,1));geo.computeBoundingSphere();
  material.vertexColors=true;material.opacity=1;material.color.set(0xffffff);
  const combined=new T.Mesh(geo,material);combined.name=root.name+'_ink';combined.userData.combined=true;
  combined.renderOrder=base.renderOrder;combined.castShadow=base.castShadow;combined.receiveShadow=base.receiveShadow;
  if(bins.length>1){
   combined.shoreBins=bins;
   // These hooks apply to the colour pass only. Leave the full geometry
   // available to the initial sun map and a later WebGL context restore.
   combined.firstIndex=0;combined.indexCount=ix;
   combined.onBeforeRender=function(){geo.setDrawRange(this.firstIndex,this.indexCount)};
   combined.onAfterRender=function(){geo.setDrawRange(0,Infinity)}
  }
  root.add(combined)
 }
};
