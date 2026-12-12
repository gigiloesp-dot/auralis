import {isDeepStrictEqual} from 'node:util';
import {hash} from './recovery-proof.mjs';

// Lab adapter, not wired to live LAN57. The caller must pin these trusted lanes
// to the same coordinator revision, account identity and character, and drain
// any durable AccountStore transaction before reading. This never writes.
// An absent row in LAN57 is no proof of non-payment: credited rows expire.
export function accountReceiptEvidence(lanes, readFrozenLane) {
 if(!(lanes instanceof Map)||typeof readFrozenLane!=='function')throw new TypeError('frozen lanes required');
 return (identity,id)=>{
  const lane=lanes.get(identity);
  if(!lane||typeof lane.account!=='string'||!lane.account||typeof lane.character!=='string'||!lane.character||
     !Number.isInteger(lane.slot)||lane.slot<1||lane.slot>3||!Number.isSafeInteger(lane.revision)||lane.revision<0||
     !/^CH-[1-9][0-9]{0,3}$/.test(lane.channel)||identity!==JSON.stringify([lane.account,lane.slot])||typeof id!=='string'||!id)return {state:'unknown'};
  const snapshot=readFrozenLane(lane);
  if(!snapshot||snapshot.account!==lane.account||snapshot.slot!==lane.slot||snapshot.character!==lane.character||
    snapshot.revision!==lane.revision||snapshot.journalSettled!==true||!Array.isArray(snapshot.receipts))return {state:'unknown'};
  const rows=snapshot.receipts.filter(r=>r?.id===id);
  if(rows.length===0)return {state:'unknown'}; // includes expired and consumed-and-pruned records
  if(rows.length!==1)return {state:'conflict'};
  const {credited,taken,...durable}=rows[0];
  if(durable.channelId!==lane.channel||!Array.isArray(durable.drops)||credited!==undefined&&typeof credited!=='boolean'||
    taken!==undefined&&(!Array.isArray(taken)||taken.some(n=>!Number.isInteger(n)||n<0||n>=durable.drops.length)||new Set(taken).size!==taken.length))return {state:'conflict'};
  // Durable queue insertion has already happened, even if hero credit is pending.
  // Taken indexes are bookkeeping; a reduced stack quantity changes the evidence
  // itself and therefore must fail closed until there is an immutable proof.
  return {state:'stored',verify(payload){
   let wanted;
   try{wanted=JSON.parse(payload);}catch{return {state:'conflict'};}
   if(!isDeepStrictEqual(wanted,durable))return {state:'conflict'};
   return {state:'committed',payloadHash:hash(payload)};
  }};
 };
}
export function lookupOnlyWithProof(evidence, payloads) {
 if(typeof evidence!=='function'||!(payloads instanceof Map))throw new TypeError('bound payloads required');
 return (lane,id)=>{
  const payload=payloads.get(JSON.stringify([lane,id]));
  if(typeof payload!=='string')return {state:'unknown'};
  const row=evidence(lane,id);
  if(row?.state==='stored'&&typeof row.verify==='function'){
   const check=row.verify(payload);
   return check?.state==='committed'&&check.payloadHash===hash(payload)?check:{state:'conflict'};
  }
  return {state:row?.state==='conflict'?'conflict':'unknown'};
 };
}
