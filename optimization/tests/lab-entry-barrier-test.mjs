import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {createLabEntryBarrier}=await import(pathToFileURL(resolve(process.argv[2]??'.','server/labEntryBarrier.mjs')));
let t=0;const api=createLabEntryBarrier({now:()=>t}),a={},b={},s={slot:1,version:4,area:'forest',x:10,y:15},visit='123-valid';
const ticket=api.prepare(a,s,visit);
const input=({epoch,seq})=>({epoch,visit,ack:seq,sceneReady:true});
assert.ok(ticket);
assert.equal(api.status(b,s,input(ticket)),null);
assert.equal(api.status(a,{...s,version:5},input(ticket)),null);
assert.equal(api.status(a,{...s,x:11},input(ticket)),null);
let f=api.status(a,s,input(ticket));
assert.ok(f&&!f.ready);
assert.deepEqual(api.status(a,s,input(f)),{wait:true});
assert.equal(api.status(a,s,input(ticket)),null);
t=1100;f=api.status(a,s,input(f)); // Large gap resets rather than awarding ready.
assert.ok(f&&!f.ready);
for(let i=0;i<5;i++){t+=230;f=api.status(a,s,input(f));}
assert.ok(f.ready&&api.usable(a,s,input(f)));
t+=551;assert.equal(api.usable(a,s,input(f)),false);
t=20001;assert.equal(api.status(a,s,input(f)),null);
const renewed=api.prepare(a,s,visit);assert.notEqual(renewed.epoch,ticket.epoch);
api.remove(a);assert.equal(api.status(a,s,input(renewed)),null);
console.log(JSON.stringify({versionAndPositionBound:true,replaysRejected:true,continuityRequired:true,expiredRejected:true,cancelledRejected:true}));
