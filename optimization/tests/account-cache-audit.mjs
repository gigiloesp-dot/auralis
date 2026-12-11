import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const src=resolve(process.argv[2]??'.');
const {createAccountReadScope}=await import(pathToFileURL(resolve(src,'server/accountReadScope.mjs')));
const scope=createAccountReadScope(),raw=new Map([['A','{"gold":11,"bag":[{"n":1}]}'],['B','{"gold":22}']]),reads={A:0,B:0};
const read=k=>scope.json(k,()=>{reads[k]++;return raw.get(k);});
const delta=()=>Promise.withResolvers();
const watcherReady=delta(),saved=delta();
const subscriber=scope.run(async()=>{
 const a=read('A');
 a.bag[0].n=99;
 assert.deepEqual(read('A'),{gold:11,bag:[{n:1}]});
 assert.equal(reads.A,1);
 watcherReady.resolve();
 await saved.promise;
 // A's data is identical but B's write evicted A from our still-open scope.
 assert.deepEqual(read('A'),{gold:11,bag:[{n:1}]});
 assert.equal(reads.A,2);
 raw.set('A','{"gold":12,"bag":[{"n":2}]}');
 scope.invalidate();
 assert.deepEqual(read('A'),{gold:12,bag:[{n:2}]});
 assert.equal(reads.A,3);
});
const writer=scope.run(async()=>{
 await watcherReady.promise;
 assert.equal(read('B').gold,22);
 raw.set('B','{"gold":23}');
 scope.invalidate();
 assert.equal(read('B').gold,23);
 assert.equal(reads.B,2);
 saved.resolve();
});
await Promise.all([subscriber,writer]);
console.log(JSON.stringify({mutationIsolated:true,unrelatedRereads:1,sameAccountFresh:true,reads}));
