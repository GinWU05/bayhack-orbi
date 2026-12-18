// World-space navigation: lay a trail on the verified floor and offer a point ahead for Orbi.
window.createWayfinding=function({T,scene}){
 const {sin,cos,hypot,min,max,atan2}=Math;
 const n=96,shape=new T.BufferGeometry();
 const pos=new T.Float32BufferAttribute([-.168,.005,.085,0,.005,-.113,.168,.005,.085,0,.005,.006],3);
 shape.setAttribute('position',pos);shape.setIndex([0,1,3,1,2,3]);
 const ink=new T.MeshBasicMaterial({color:'#fdf3b4',side:T.DoubleSide,transparent:true,depthWrite:false});
 const strip=new T.InstancedMesh(shape,ink,n),object=new T.Object3D();
 strip.frustumCulled=false;strip.name='Footpath';strip.visible=false;strip.renderOrder=3;scene.add(strip);
 const east=new Float32Array(n),north=new Float32Array(n),head=new Float32Array(n);
 let count=0,path=null,amount=0;
 function set(route,start){
  path=route;count=0;
  if(!path)return;
  let x=start.x,z=start.z,offset=.53;
  for(const [px,pz] of route){
   const dx=px-x,dz=pz-z,len=hypot(dx,dz);
   if(len>.001)while(offset<len&&count<n){
    east[count]=x+offset*dx/len;north[count]=z+offset*dz/len;head[count]=atan2(-dx,-dz);
    offset+=.897;count++
   }
   offset-=len;x=px;z=pz
  }
  strip.count=count;strip.visible=true
 }
 function update(t,dt,x,z,still){
  if(!strip.visible)return;
  const target=path?1:0;
  amount=still?target:amount+(target-amount)*(1-Math.exp(-15*dt));
  if(!path&&amount<.015){strip.visible=false;return}
  ink.opacity=.887*amount;
  for(let i=0;i<count;i++){
   const dist=hypot(east[i]-x,north[i]-z);
   const a=still?1:.926+.20*sin(t*6.31-i*.95);
   const w=a*min(1,max(0,(dist-.62)/.91))*min(1,max(0,(7.8-dist)/2));
   object.position.set(east[i],.041,north[i]);object.rotation.y=head[i];
   object.scale.setScalar(w);object.updateMatrix();strip.setMatrixAt(i,object.matrix)
  }
  strip.instanceMatrix.needsUpdate=true
 }
 return {set,update}
};
