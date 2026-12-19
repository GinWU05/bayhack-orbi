// Storage failures must not mix the previous submitted revision and the current unsent memo.
const assert=require('node:assert/strict');
global.window=global;let onStorage;global.addEventListener=(e,fn)=>{if(e==='storage')onStorage=fn};
global.document={getElementById(){return null},body:{dataset:{phase:'report'}},addEventListener(){}};
require('../content/case.js');require('../src/notebook.js');require('../src/journey.js');
const key='orbit.journey.v1',privateKey=key+'.notes',opt=key+'.retain';
class Storage{
 data=new Map();refuse='';
 getItem(k){return this.data.get(k)??null}
 removeItem(k){this.data.delete(k)}
 setItem(k,v){if(this.refuse===k)throw Error('test storage refusal');this.data.set(k,v)}
 read(k){return JSON.parse(this.getItem(k))}
}
for(const id of ['localStorage','sessionStorage'])Object.defineProperty(global,id,{configurable:true,writable:true,value:new Storage()});
const d=LESSON,book=createBook(d);
const state={book,phase:'report',pose:{x:6.84,z:-1.117,yaw:0,pitch:-.328},
 visited:true,focus:'material',which:'report',job:0,mailRead:true,accepted:true,checkedIn:true,story:true};
let alerts=0;
const start=()=>createJourney(d,()=>state,()=>alerts++);
const active=start();
book.update('chat',book.whole('chat',0));book.requests.add(1);book.requests.add(0);
book.note='已交';assert(book.deliver());
assert(active.keep(true));assert(active.retain);
const saved=localStorage.read(key),notes=localStorage.read(privateKey);
assert.equal(notes.stamp,saved.stamp);assert.equal(notes.text,'已交');
assert.equal(sessionStorage.getItem(key),null);
function checkpoint(){active.mark();active.stash()}
for(const refused of [privateKey,key]){
 localStorage.refuse=refused;book.note='改稿 '+refused;checkpoint();
 // The note may have been written successfully before the route write failed.
 assert.deepEqual(localStorage.read(privateKey),notes);assert.deepEqual(localStorage.read(key),saved);
 const tab=start().read();assert.equal(tab.notes.text,book.note);
 assert.equal(tab.route.stamp,tab.notes.stamp);
 const temp=sessionStorage;global.sessionStorage=new Storage();
 const outside=start().read();assert.equal(outside.notes.text,'已交');
 global.sessionStorage=temp;
}
assert.equal(alerts,1); // no repetitive warnings on each keystroke
localStorage.refuse='';book.note='修订';checkpoint();
assert.equal(sessionStorage.getItem(key),null);assert.equal(start().read().notes.text,'修订');
// Prior v1 saves recorded requests in click order.
const old=start().read();old.notes.drafts[0].missing.reverse();old.notes.text='已交';
const restored=createBook(d);start().restore(restored,old);
assert(!restored.changed);assert(!restored.deliver());
assert(active.keep(false));assert.equal(localStorage.getItem(privateKey),null);
assert(!localStorage.read(opt));assert.equal(start().read().notes.text,'修订');
for(const refused of [opt,privateKey,key]){
 localStorage.refuse=refused;assert(!active.keep(true));assert(!active.retain);
 assert(!localStorage.read(opt));assert(!localStorage.read(privateKey));
 assert.equal(start().read().notes.text,'修订');
}
localStorage.refuse='';const second=start();assert(second.keep(true));
localStorage.removeItem(opt);localStorage.removeItem(privateKey);
onStorage({key:opt,newValue:null});second.mark();second.stash();
assert(!second.retain);assert(!localStorage.read(privateKey));
active.clear();
assert(!start().read());assert(!sessionStorage.read(privateKey));
console.log('PASS v1 restore, checkbox order, denied preference, atomic pair fallback, session-only resume, retry, revoke and reset');
