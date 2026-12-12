import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planActivation} from './activation-proof.mjs';

function fixture(){
 const channel='CH-2',worldHash='42'.repeat(32);
 const expected={channel,worldHash,oldEpoch:7,candidateEpoch:8,previousOwner:'worker-a',candidateOwner:'worker-b',through:12,revisions:new Map([['fixture',2]])};
 const observed={channel,epoch:7,owner:'worker-a',confirmedExitedOwner:'worker-a',phase:'quarantined',revision:5,activeTransfers:0,unsettledReceipts:0,revisions:new Map([['fixture',2]])};
 const shadow={channel,worldHash,epoch:8,owner:'worker-b',through:12,phase:'isolated'};
 return {expected,observed,shadow};
}
const plan=({expected,observed,shadow})=>planActivation(expected,observed,shadow);
test('produces a conditional handoff and leaves current owner and quarantine untouched',()=>{
 const f=fixture(),p=plan(f);
 assert.equal(p.ok,true);
 assert.deepEqual(p.request.ifMatch,{...f.observed,revisions:[['fixture',2]]});
 assert.deepEqual(p.request.next,{epoch:8,owner:'worker-b',through:12,worldHash:f.expected.worldHash});
 assert.equal(f.observed.phase,'quarantined');
 assert.equal(f.observed.owner,'worker-a');
});
test('refuses unconfirmed exit, changed ownership, or a stale epoch',()=>{
 for(const delta of [{confirmedExitedOwner:null},{owner:'replacement'},{epoch:8},{phase:'ready'}]){
  const f=fixture();Object.assign(f.observed,delta);assert.equal(plan(f).reason,'old-owner-not-fenced');
 }
});
test('refuses unproven replay state and a candidate already exposed to writes',()=>{
 for(const delta of [{worldHash:'00'.repeat(32)},{through:11},{phase:'serving'},{channel:'CH-1'}]){
  const f=fixture();Object.assign(f.shadow,delta);assert.equal(plan(f).reason,'shadow-mismatch');
 }
});
test('refuses account revision drift, unknown receipt/transfer counts and pending operations',()=>{
 for(const delta of [{revisions:new Map()},{revisions:new Map([['fixture',3]])},{unsettledReceipts:1},{activeTransfers:1},{unsettledReceipts:null}]){
  const f=fixture();Object.assign(f.observed,delta);assert.equal(plan(f).ok,false);
 }
});
test('a later revision cannot satisfy the prior compare-and-publish precondition',()=>{
 const f=fixture(),p=plan(f);assert.equal(p.ok,true);
 // Store adapters must enforce this comparison atomically; this is only an
 // in-memory stand-in for the revision check, never a storage implementation.
 const compare=(request,latest)=>request.ifMatch.revision===latest.revision;
 assert.equal(compare(p.request,f.observed),true);
 assert.equal(compare(p.request,{...f.observed,revision:6}),false);
});
