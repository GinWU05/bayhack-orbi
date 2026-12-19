// Run from project root: node qa/check.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));global.window=global;require('../content/case.js');
for(let p of ['content/example.json','content/template.json']){
 const q=JSON.parse(fs.readFileSync(p));assert.ok(validateCase(q));
 if(p.includes('example'))assert.deepStrictEqual(q,LESSON);
 const bad=structuredClone(q);bad.evidence[0].quote=999;assert.throws(()=>validateCase(bad))
}
const tags=fs.readFileSync('src/index.template','utf8').matchAll(/(?:src|href)="([^"]+)"/g);
for(const [,f] of tags)assert(fs.existsSync(f),f);
for(let p of ['art/dawn.glb','art/meeting.glb']){
 const b=fs.readFileSync(p);assert.equal(b.toString('utf8',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);
 assert.equal(b.readUInt32LE(8),b.length);
 const obj=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
 const names=obj.nodes.map(n=>n.name||'');const keys=p.includes('dawn')?['FuturePhone','South_Window']:['Interact_chat','Interact_contract','Interact_bank','Interact_client','Interact_report','Anchor_clientEye','Anchor_mentorEye'];
 for(let n of keys)assert(names.includes(n),'missing '+n);
 assert(obj.images.length>0&&obj.images.every(i=>Number.isInteger(i.bufferView)));
 assert(obj.meshes.length>10);
 console.log(p, obj.nodes.length,'nodes,',obj.meshes.length,'meshes,',obj.images.length,'embedded images')
}
console.log('Scene files and both training packages OK.')

