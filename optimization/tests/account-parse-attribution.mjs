import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const src=resolve(process.argv[2]??'.');
const {identifyParseCaller,parseAttribution}=await import(pathToFileURL(resolve(src,'server/accountParseAttribution.mjs')));
const make=(method,caller)=>[
 'Error: private test vector', ' at read (/test-root/server/accounts.mjs:90:1)',
 ' at resolve (/test-root/server/accounts.mjs:200:4)',
 ' at Object.'+method+' (/test-root/server/accounts.mjs:249:2)',
 caller,
].join('\n');
assert.equal(identifyParseCaller(make('slots',' at lookup (/test-root/server/partyCaravanDesk.mjs:22:9)')),'slots.caravanDesk');
assert.equal(identifyParseCaller(make('presenceSlot',' at handleRequest (/test-root/server/start.mjs:722:1)')),'presenceSlot.http');
assert.equal(identifyParseCaller(make('presenceSlot',' at simulationFrame (/test-root/server/start.mjs:230:1)')),'presenceSlot.startOther');
assert.equal(identifyParseCaller(make('secret_private_identifier',' at diagnostic_user_specific_name (/private/unknown.js:5:4)')),'direct.other');
const a=parseAttribution(),b=parseAttribution(),buckets=Array(8).fill(0);
for(let i=0;i<65536;i++){
 const hit=a.take();assert.equal(hit,b.take());
 if(hit)buckets[i%8]++;
}
assert.ok(buckets.every(n=>n>80&&n<180));
console.log(JSON.stringify({callerLabels:true,allowlistOnly:true,estimatedSampleRate:buckets.reduce((a,b)=>a+b)/65536}));
