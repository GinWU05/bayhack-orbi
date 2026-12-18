const assert=require('node:assert/strict');
const bus=new EventTarget();global.window=bus;global.LESSON={id:'LD-01'};
let game=[],view=[];
window.addEventListener('trial:game',e=>game.push(e.detail));
window.addEventListener('trial:view',e=>view.push(e.detail));
require('../src/bridge.js');
const fire=(type,session,payload={})=>window.dispatchEvent(new CustomEvent('trial:voice',{detail:{type,session,payload,version:1}}));
const f=window.futurePort;f.start();const id=game.at(-1).session;
fire('call.ready','expired');assert.equal(view.length,0);
fire('call.ready',id);assert.equal(view.at(-1).type,'live');
fire('call.caption',id,{text:'早上好。'});assert.equal(view.at(-1).payload.text,'早上好。');
fire('context.ready',id,{summary:'先看材料',startAt:'material'});assert.equal(view.at(-1).type,'review');
fire('call.caption',id,{text:'迟到'});assert.equal(view.at(-1).type,'review');
f.enter('material');fire('context.ready',id,{startAt:'person'});assert.equal(view.length,3);
assert.deepEqual(game.map(x=>x.type),['call.request','call.stop','scene.enter']);
f.start();fire('call.error',game.at(-1).session);assert.equal(view.at(-1).type,'fallback');
console.log('Context, session isolation, handoff, and fallback OK.')


f.start('orbi');
const live=game.at(-1).session;
const arrive=f.deferEntry('material');
assert.equal(game.at(-1).type,'call.stop');
assert.equal(arrive(),true);
assert.deepEqual(game.at(-1),{type:'scene.enter',payload:{packId:'LD-01',startAt:'material'},session:live,version:1});
assert.equal(arrive(),false);
const old=f.deferEntry('person'),n=game.length;
global.LESSON={id:'OTHER'};
assert.equal(old(),false);assert.equal(game.length,n);
console.log('PASS explicit arrival, session retained, duplicate and stale package ignored');
