// Merge stationary opaque meshes per room section, retaining colour and metal response.
window.batchStatic=function(T,root){
 root.updateWorldMatrix(true,true);
 const basis=root.matrixWorld.clone().invert(),parts=new Map();
 root.traverse(o=>{
  if(!o.isMesh||!o.visible||Array.isArray(o.material))return;
  const m=o.material;
  if(m.map||m.transparent||m.side!==T.FrontSide||m.emissive?.getHex()||o.userData.pick)return;
  const k=[m.type,m.metalness,m.roughness,o.castShadow,o.receiveShadow].join('/');
  if(!parts.has(k))parts.set(k,[]);
  parts.get(k).push(o)
 });
 for(const list of parts.values()){
  if(list.length<3)continue;
  const v=[],norm=[],rgb=[],indices=[];
  for(const o of list){
   const g=o.geometry,a=g.attributes.position,n=g.attributes.normal;
   const m=new T.Matrix4().multiplyMatrices(basis,o.matrixWorld);
   const normal=new T.Matrix3().getNormalMatrix(m);
   const off=v.length/3,pt=new T.Vector3(),c=o.material.color;
   for(let i=0;i<a.count;i++){
    pt.fromBufferAttribute(a,i).applyMatrix4(m);v.push(pt.x,pt.y,pt.z);
    pt.fromBufferAttribute(n,i).applyNormalMatrix(normal);norm.push(pt.x,pt.y,pt.z);
    rgb.push(c.r,c.g,c.b)
   }
   if(g.index)for(const i of g.index.array)indices.push(off+i);
   else for(let i=0;i<a.count;i++)indices.push(off+i);
   o.removeFromParent();
  }
  const geo=new T.BufferGeometry(),material=list[0].material.clone();
  for(const [name,data] of [['position',v],['normal',norm],['color',rgb]])
   geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
  geo.setIndex(indices);material.vertexColors=true;material.color.set(0xffffff);
  const combined=new T.Mesh(geo,material);combined.name=root.name+'_ink';
  combined.castShadow=list[0].castShadow;combined.receiveShadow=list[0].receiveShadow;root.add(combined)
 }
};
