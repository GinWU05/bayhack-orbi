// 开发辅助。导出的是干净的静态网格，重建灯光与场景交互请用 src/studio.js。
window.exportLegalModel=async function(which){
 if(!['dawn','meeting'].includes(which))throw new Error('Use dawn / meeting');
 const model=(which==='dawn'?studio.home:studio.room).clone();
 model.visible=true;model.position.set(0,0,0);
 const cut=[];model.traverse(o=>{if(o.isLight||o.isCamera||o.name==='Contact')cut.push(o)});
 cut.forEach(o=>o.removeFromParent());
 model.updateMatrixWorld(true);
 const ab=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:true,maxTextureSize:1536});
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ab],{type:'model/gltf-binary'}));a.download=which+'.glb';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
