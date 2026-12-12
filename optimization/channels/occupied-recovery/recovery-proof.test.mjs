import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eventHash,hash,receiptSetHash,validateRecovery} from './recovery-proof.mjs';

function fixture(){
 const expected={channel:'CH-2',epoch:7,schema:1,build:hash('fixture')};
 const snapshot={...expected,seq:4,bytes:'hp=12;tick=4',pendingReceipts:[]};
 const anchor={...expected,seq:4,head:hash('chain through 4'),worldHash:hash(snapshot.bytes),pendingReceiptsHash:receiptSetHash(snapshot.pendingReceipts)};
 const entries=[];
 for(const raw of [
  {kind:'tick',payload:'wolf hit: hp=9'},
  {kind:'receipt',account:'fixture-1',id:'award-a',payload:'5 gold'},
  {kind:'receipt',account:'fixture-1',id:'award-b',payload:'9 xp'},
 ]){
  const entry={...expected,seq:5+entries.length,previous:entries.at(-1)?.digest??anchor.head,...raw};
  entries.push({...entry,digest:eventHash(entry)});
 }
 const end={...expected,seq:7,head:entries.at(-1).digest};
 const lookupReceipt=(_account,id)=>id==='award-a'?{state:'committed',payloadHash:hash('5 gold')}:{state:'absent'};
 return {expected,snapshot,anchor,entries,end,lookupReceipt};
}
test('plans only missing reward; never repeats the committed reward',()=>{
 assert.deepEqual(validateRecovery(fixture()),{ok:true,through:7,pending:[{account:'fixture-1',id:'award-b',payloadHash:hash('9 xp')}]});
});
test('refuses missing prefix, interior record, and otherwise valid shorter suffix',()=>{
 for(const index of [0,1,2]){const f=fixture();f.entries.splice(index,1);assert.equal(validateRecovery(f).reason,'incomplete');}
});
test('rejects altered snapshot bytes, journal bytes and terminal hash',()=>{
 let f=fixture();f.snapshot.bytes+='bad';assert.equal(validateRecovery(f).reason,'incomplete');
 f=fixture();f.entries[0].payload='bad';assert.equal(validateRecovery(f).reason,'journal');
 f=fixture();f.end.head=hash('bad');assert.equal(validateRecovery(f).reason,'terminal-head');
});
test('rejects stale epoch, cross-channel substitution or version mismatch',()=>{
 for(const [key,value] of [['epoch',6],['channel','CH-1'],['schema',2],['build',hash('wrong build')]]){
  const f=fixture();f.end[key]=value;assert.equal(validateRecovery(f).reason,'identity');
 }
});
test('rejects unknown ledger state or conflicting committed payload',()=>{
 for(const result of [undefined,{state:'committed',payloadHash:hash('wrong amount')}]){
  const f=fixture();f.lookupReceipt=()=>result;assert.equal(validateRecovery(f).reason,'receipt-conflict');
 }
 const f=fixture();f.lookupReceipt=()=>{throw Error('offline');};assert.equal(validateRecovery(f).reason,'receipt-store');
});
test('refuses a duplicate ID even when the channel chain itself is correct',()=>{
 const f=fixture();f.entries[2].id='award-a';f.entries[2].digest=eventHash(f.entries[2]);f.end.head=f.entries[2].digest;
 assert.equal(validateRecovery(f).reason,'duplicate-journal-receipt');
});

test('retains unsettled pre-anchor receipts, and does not apply settled ones again',()=>{
 const f=fixture();
 f.snapshot.pendingReceipts=[{account:'fixture-1',id:'award-a-older',payload:'5 gold'},{account:'fixture-1',id:'award-h',payload:'2 xp'}];
 f.anchor.pendingReceiptsHash=receiptSetHash(f.snapshot.pendingReceipts);
 const lookup=f.lookupReceipt;
 f.lookupReceipt=(account,id)=>id==='award-a-older'?{state:'committed',payloadHash:hash('5 gold')}:lookup(account,id);
 assert.deepEqual(validateRecovery(f),{ok:true,through:7,pending:[{account:'fixture-1',id:'award-h',payloadHash:hash('2 xp')},{account:'fixture-1',id:'award-b',payloadHash:hash('9 xp')}]});
});
test('refuses truncated, altered or omitted snapshot receipt coverage',()=>{
 const f=fixture();
 f.snapshot.pendingReceipts=[{account:'fixture-1',id:'prior',payload:'5 gold'}];
 f.anchor.pendingReceiptsHash=receiptSetHash(f.snapshot.pendingReceipts);
 f.snapshot.pendingReceipts[0].payload='6 gold';
 assert.equal(validateRecovery(f).reason,'snapshot-receipts');
 f.snapshot.pendingReceipts=[];
 assert.equal(validateRecovery(f).reason,'snapshot-receipts');
 delete f.snapshot.pendingReceipts;
 assert.equal(validateRecovery(f).reason,'incomplete');
});
test('refuses the same logical receipt on both sides of the anchor',()=>{
 const f=fixture();
 f.snapshot.pendingReceipts=[{account:'fixture-1',id:'award-a',payload:'5 gold'}];
 f.anchor.pendingReceiptsHash=receiptSetHash(f.snapshot.pendingReceipts);
 assert.equal(validateRecovery(f).reason,'duplicate-journal-receipt');
});
