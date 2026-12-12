import {createHash} from 'node:crypto';

// Lab only. No disk or account writes, and no authority to open quarantine.
// The caller must obtain anchor/end from the durable fenced store; accepting
// a terminal cursor supplied by the WAL itself cannot detect a lost suffix.
export function hash(bytes){return createHash('sha256').update(bytes).digest('hex');}
export function eventHash(entry){
 return hash(JSON.stringify([entry.channel,entry.epoch,entry.seq,entry.previous,entry.kind,entry.account??null,entry.id??null,entry.payload]));
}
// Bind every pending payout compacted into the snapshot, in commit order.
export function receiptSetHash(receipts){
 return hash(JSON.stringify(receipts.map(({account,id,payload})=>[account,id,payload])));
}
const hex=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
const positive=value=>Number.isSafeInteger(value)&&value>=0;
const reject=reason=>({ok:false,reason});
const same=(value,expected)=>value?.channel===expected.channel&&value?.epoch===expected.epoch&&value?.schema===expected.schema&&value?.build===expected.build;
export function validateRecovery({expected,snapshot,anchor,entries,end,lookupReceipt}={}){
 if(!expected||!/^CH-[1-9][0-9]{0,3}$/.test(expected.channel)||!positive(expected.epoch)||expected.epoch===0||!positive(expected.schema)||!hex(expected.build)||
   !same(snapshot,expected)||!same(anchor,expected)||!same(end,expected)) return reject('identity');
 if(!positive(anchor.seq)||snapshot.seq!==anchor.seq||!positive(end.seq)||end.seq<anchor.seq||
   !hex(anchor.worldHash)||typeof snapshot.bytes!=='string'||hash(snapshot.bytes)!==anchor.worldHash||
   !Array.isArray(snapshot.pendingReceipts)||!hex(anchor.pendingReceiptsHash)||
   !hex(anchor.head)||!hex(end.head)||!Array.isArray(entries)||entries.length!==end.seq-anchor.seq) return reject('incomplete');
 if(typeof lookupReceipt!=='function')return reject('receipt-store');
 let seq=anchor.seq,head=anchor.head;
 const seen=new Set(),pending=[],intents=[];
 const collect=entry=>{
  if(typeof entry?.account!=='string'||!entry.account||typeof entry.id!=='string'||!entry.id||typeof entry.payload!=='string')return 'receipt';
  const key=JSON.stringify([entry.account,entry.id]);
  if(seen.has(key))return 'duplicate-journal-receipt';
  seen.add(key);intents.push(entry);
 };
 for(const entry of snapshot.pendingReceipts){const failed=collect(entry);if(failed)return reject(failed);}
 if(receiptSetHash(snapshot.pendingReceipts)!==anchor.pendingReceiptsHash)return reject('snapshot-receipts');
 // First verify the complete persisted chain without consulting the ledger.
 for(const entry of entries){
  if(!entry||entry.channel!==expected.channel||entry.epoch!==expected.epoch||entry.seq!==++seq||entry.previous!==head||
    typeof entry.payload!=='string'||(entry.kind!=='tick'&&entry.kind!=='receipt')||!hex(entry.digest)||entry.digest!==eventHash(entry))return reject('journal');
  head=entry.digest;
  if(entry.kind==='receipt'){
   const failed=collect(entry);if(failed)return reject(failed);
  }else if(entry.account!=null||entry.id!=null)return reject('journal');
 }
 if(head!==end.head)return reject('terminal-head');
 for(const entry of intents){
  const payloadHash=hash(entry.payload);
  let current;
  try {current=lookupReceipt(entry.account,entry.id);}catch{return reject('receipt-store');}
  // A read failure/unknown response is not evidence that the effect is absent.
  // A writer must recheck idempotency atomically while committing the effect.
  if(current?.state==='committed'&&current.payloadHash===payloadHash)continue;
  if(current?.state!=='absent')return reject('receipt-conflict');
  pending.push({account:entry.account,id:entry.id,payloadHash});
 }
 return {ok:true,through:seq,pending};
}
