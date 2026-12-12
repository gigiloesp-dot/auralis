import {createHash} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {atomicSyntheticAnchor,anchorName} from '../recovery-journal-stage.lab.mjs';

// Lab only. Run persistent state replacement under the recovery coordinator's
// verified sole-writer epoch/OS lease. No serving API, account writer or janitor.
export const ISSUER_MAX_PENDING=32,ISSUER_MAX_BODY=12*1024,ISSUER_MAX_ANCHOR=128*1024;
const hash=s=>createHash('sha256').update(s).digest('hex');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const int=n=>Number.isSafeInteger(n)&&n>=0;
const channel=s=>typeof s==='string'&&/^CH-[1-9][0-9]{0,3}$/.test(s);
const no=reason=>({ok:false,reason});
const size=s=>Buffer.byteLength(s);
export const issuerId=(scope,epoch,ordinal)=>'recovery-'+scope+'-'+epoch+'-'+ordinal;
export const originId=(scope,epoch,seq)=>scope+':'+epoch+':'+seq;
export const sourceDigest=f=>hash(JSON.stringify([f?.channel,f?.epoch,f?.seq,f?.sourceId,f?.previous,f?.kind,f?.body]));
const frameKeys=['channel','epoch','seq','sourceId','previous','kind','body','digest'];
const exactly=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function frameOK(f){
 if(!exactly(f,frameKeys)||!channel(f.channel)||!int(f.epoch)||!f.epoch||!int(f.seq)||!f.seq||
  f.sourceId!==originId(f.channel,f.epoch,f.seq)||!hex(f.previous)||!hex(f.digest))return false;
 if(f.kind==='barrier'){if(f.body!==null)return false;}
 else if(f.kind==='reward'){
  if(typeof f.body!=='string'||size(f.body)>ISSUER_MAX_BODY)return false;
  try{
   const b=JSON.parse(f.body);
   if(!Array.isArray(b)||b.length<1||b.length>4)return false;
   const people=new Set();
   for(const row of b){
    if(!exactly(row,['canonical','slot','character','reward'])||typeof row.canonical!=='string'||!row.canonical||row.canonical.length>128||
      people.has(row.canonical)||!int(row.slot)||row.slot<1||row.slot>3||typeof row.character!=='string'||!row.character||row.character.length>128)return false;
    const r=row.reward;
    if(!r||typeof r!=='object'||Array.isArray(r)||Object.hasOwn(r,'id')||r.nativeDungeonKill!==true||r.encounter!=='dungeon'||
      r.channelId!==f.channel||typeof r.region!=='string'||!r.region||typeof r.instanceVisit!=='string'||!r.instanceVisit||
      typeof r.monster!=='string'||!r.monster||!int(r.at)||!int(r.xp)||!int(r.gold)||!Array.isArray(r.drops))return false;
    people.add(row.canonical);
   }
  }catch{return false;}
 }else return false;
 return f.digest===sourceDigest(f);
}
function issuerOK(s){
 if(!exactly(s,['schema','channel','epoch','sourceThrough','head','issued','acked','pending'])||
  s.schema!==1||!channel(s.channel)||!int(s.epoch)||!s.epoch||!int(s.sourceThrough)||!hex(s.head)||!int(s.issued)||!int(s.acked)||
  s.acked>s.issued||s.issued>s.sourceThrough||!Array.isArray(s.pending)||
  s.pending.length>ISSUER_MAX_PENDING||s.pending.length!==s.issued-s.acked)return false;
 let predecessor=0;
 for(const [i,p] of s.pending.entries()){
  if(!exactly(p,['ordinal','id','source'])||p.ordinal!==s.acked+i+1||p.id!==issuerId(s.channel,s.epoch,p.ordinal)||
   !frameOK(p.source)||p.source.channel!==s.channel||p.source.epoch!==s.epoch||p.source.kind!=='reward'||
   p.source.seq<=predecessor||p.source.seq>s.sourceThrough)return false;
  predecessor=p.source.seq;
 }
 return size(JSON.stringify(s))<=ISSUER_MAX_ANCHOR;
}
export function initialIssuer({channel:scope,epoch,head}){
 const s={schema:1,channel:scope,epoch,sourceThrough:0,head,issued:0,acked:0,pending:[]};
 if(!issuerOK(s))throw Error('invalid initial issuer');
 return s;
}
export function planIssue(s,f,verifyFrozenSource){
 if(!issuerOK(s)||!frameOK(f)||f.channel!==s.channel||f.epoch!==s.epoch)return no('source-identity');
 if(f.seq<=s.sourceThrough)return no('retired-origin'); // deliberately no duplicate success evidence
 if(f.seq!==s.sourceThrough+1||f.previous!==s.head)return no('source-gap');
 let trusted=false;
 try{trusted=verifyFrozenSource?.(Object.freeze({...f}))===true;}catch{}
 if(!trusted)return no('unverified-source');
 let next={...s,sourceThrough:f.seq,head:f.digest};
 if(f.kind==='reward'){
  if(s.pending.length===ISSUER_MAX_PENDING)return no('backpressure');
  const ordinal=s.issued+1;
  next={...next,issued:ordinal,pending:[...s.pending,{ordinal,id:issuerId(s.channel,s.epoch,ordinal),source:{...f}}]};
 }
 if(!issuerOK(next))return no('issuer-cap-or-shape');
 return {ok:true,next,event:next.pending.length>s.pending.length?structuredClone(next.pending.at(-1)):null};
}
export function planAck(s,proof,verifyAccountWitness){
 if(!issuerOK(s)||!s.pending.length)return no('no-pending');
 const p=s.pending[0],source=p.source;
 if(!proof||proof.channel!==s.channel||proof.epoch!==s.epoch||proof.ordinal!==p.ordinal||proof.id!==p.id||
    proof.sourceDigest!==source.digest||!hex(proof.accountHash))return no('ack-mismatch');
 let trusted=false;
 try{trusted=verifyAccountWitness?.(structuredClone(p),{...proof})===true;}catch{}
 if(!trusted)return no('unverified-account-witness');
 return {ok:true,next:{...s,acked:p.ordinal,pending:s.pending.slice(1)}};
}
export function loadIssuer(dir){
 const file=join(dir,anchorName),st=lstatSync(file);
 if(!st.isFile()||st.size>ISSUER_MAX_ANCHOR)throw Error('invalid issuer anchor');
 const raw=readFileSync(file,'utf8'),state=JSON.parse(raw);
 if(!issuerOK(state))throw Error('invalid issuer state');
 return {state,token:hash(raw)};
}
function commitPlan(dir,token,transition,hook){
 // The external OS lease ties read/guard/replace. Re-reading the token alone is
 // not a cross-process lock. Never reinitialize a missing anchor.
 const {state,token:actual}=loadIssuer(dir);
 if(actual!==token)return no('stale-issuer');
 const result=transition(state);
 if(!result?.ok)return result;
 if(!issuerOK(result.next))return no('invalid-transition');
 // Plan functions above are trusted; this writer is private to the lab.
 atomicSyntheticAnchor(dir,Buffer.from(JSON.stringify(result.next)),hook);
 return result;
}

export function persistIssuedFrame(dir,token,frame,verifyFrozenSource,hook){
 return commitPlan(dir,token,state=>planIssue(state,frame,verifyFrozenSource),hook);
}
export function persistRewardAck(dir,token,proof,verifyAccountWitness,hook){
 return commitPlan(dir,token,state=>planAck(state,proof,verifyAccountWitness),hook);
}
