import assert from 'node:assert/strict';
import test from 'node:test';

// Model only: the production POST would own record transitions. Reads never
// create a ticket, extend its expiry, or initiate/advance a transfer.
const unknown=()=>({state:'unknown'});
function query({owner,request,now,binding,records}){
 const r=owner&&records.get(owner);
 if(!r||!request||now>=r.until||request.token!==r.epoch||
    request.epoch!==r.epoch||request.ticket!==r.ticket||request.visit!==r.visit||
    request.channel!==r.channel||request.slot!==r.slot) return unknown();
 if(r.state==='completed'){
  if(!binding||binding.token!==r.output.token||binding.channel!==r.channel||binding.slot!==r.slot)
   return unknown();
  return {state:'completed',binding:{token:binding.token,channel:binding.channel,slot:binding.slot}};
 }
 if(r.state==='pending') return {state:'pending'};
 if(r.state==='rejected') return {state:'rejected',reason:r.reason};
 return unknown();
}
function advance(r,state,details){
 if(r.state!=='pending'||!['completed','rejected'].includes(state))return r;
 return Object.freeze({...r,...details,state});
}

const owner={}, nobody={}, binding=Object.freeze({token:'new',channel:'CH-2',slot:1});
const original=Object.freeze({epoch:'old',ticket:'ticket1',visit:'visit1',channel:'CH-2',slot:1});
const pending=Object.freeze({...original,state:'pending',until:45_000});
const completed=advance(pending,'completed',{output:binding});
const rejected=advance(pending,'rejected',{reason:'maintenance'});
function read(r,{identity=owner,request={...original,token:'old'},now=1000,current=binding}={}){
 const row=new Map([[owner,r]]), before=JSON.stringify(r);
 const result=query({owner:identity,request,now,binding:current,records:row});
 assert.equal(row.size,1);assert.equal(row.get(owner),r);assert.equal(JSON.stringify(r),before);
 return result;
}
test('exact authenticated operation reads pending then the committed binding without another write',()=>{
 assert.deepEqual(read(pending),{state:'pending'});
 assert.deepEqual(read(completed),{state:'completed',binding});
 assert.equal(advance(completed,'rejected',{reason:'new lie'}),completed);
 assert.equal(advance(rejected,'completed',{output:binding}),rejected);
 assert.deepEqual(read(rejected),{state:'rejected',reason:'maintenance'});
});
test('foreign account, wrong epoch/token/visit and stale tickets cannot read a binding',()=>{
 assert.deepEqual(read(completed,{identity:nobody}),unknown());
 for(const key of ['epoch','token','ticket','visit','channel','slot']){
  const request={...original,token:'old',[key]:'wrong'};
  assert.deepEqual(read(completed,{request}),unknown(),key);
 }
 assert.deepEqual(read(completed,{now:pending.until}),unknown());
 assert.deepEqual(read(completed,{current:{...binding,token:'next-switch'}}),unknown());
 assert.deepEqual(read(completed,{current:null}),unknown());
});
test('query during a lost response never adopts a different channel or edits state',()=>{
 assert.deepEqual(read(pending,{current:{channel:'CH-1',token:'old',slot:1}}),{state:'pending'});
 assert.deepEqual(read(completed,{current:{...binding,channel:'CH-3'}}),unknown());
 assert.deepEqual(read(undefined),unknown());
});
