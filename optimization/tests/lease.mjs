import {mkdirSync,readFileSync,openSync,writeFileSync,renameSync,closeSync,fsyncSync,rmSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {randomUUID} from 'node:crypto';
const zones=new Set(['forest','north','ancient','desert']);
const identifier=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(s);
const digest=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const number=n=>Number.isSafeInteger(n)&&n>=0;
const reject=error=>({ok:false,error});
const own=(rows,id)=>Object.hasOwn(rows,id)?rows[id]:null;
// Single test coordinator. The file is not AccountStore and does not carry
// a character body. In the actual handoff this record and the canonical
// checkpoint must be written by the same durable coordinator.
export function openTransferCoordinator(file,{onDurable=()=>{},onBeforePublish=()=>{}}={}){
 file=resolve(file);const where=dirname(file);mkdirSync(where,{recursive:true});
 let state;
 try{state=JSON.parse(readFileSync(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;state={version:1,actors:Object.create(null)};}
 if(state.version!==1||!state.actors||Array.isArray(state.actors))throw Error('Unsupported ownership checkpoint');
 function write(proposed,label){
  const tmp=join(where,'.handoff-'+randomUUID()+'.tmp');
  let fileFd=null;
  try{
   fileFd=openSync(tmp,'wx',0o600);writeFileSync(fileFd,JSON.stringify(proposed));fsyncSync(fileFd);closeSync(fileFd);fileFd=null;
   onBeforePublish(label);
   renameSync(tmp,file);
   const dir=openSync(where,'r');try{fsyncSync(dir);}finally{closeSync(dir);}
   state=proposed;
   onDurable(label);
  }finally{if(fileFd!==null)closeSync(fileFd);rmSync(tmp,{force:true});}
 }
 const publicRow=row=>row?structuredClone(row):null;
 function set(id,row,label){const next={...state,actors:{...state.actors,[id]:row}};write(next,label);return {ok:true,row:publicRow(row)};}
 function move(id,tx){const r=own(state.actors,id);return r?.move?.tx===tx?r:null;}
 return {
  admit(id,region,revision=0){
   if(!identifier(id)||!zones.has(region)||!number(revision)||own(state.actors,id)||Object.keys(state.actors).length>=256)return reject('invalid-admission');
   return set(id,{region,epoch:1,revision,move:null,last:null},'admit');
  },
  row:id=>publicRow(own(state.actors,id)),
  canApply(id,region,epoch){
   const r=own(state.actors,id);return Boolean(r&&!r.move&&r.region===region&&r.epoch===epoch);
  },
  begin(id,tx,destination,epoch){
   const r=own(state.actors,id);
   if(!r||!identifier(tx)||!zones.has(destination)||!number(epoch))return reject('invalid-transfer');
   if(r.move?.tx===tx&&r.move.to===destination&&r.epoch===epoch)return {ok:true,replayed:true,row:publicRow(r)};
   if(r.last?.tx===tx&&r.last.to===destination&&r.last.fromEpoch===epoch)return {ok:true,replayed:true,row:publicRow(r)};
   if(r.move||r.epoch!==epoch||r.region===destination)return reject('owner-conflict');
   return set(id,{...r,move:{tx,to:destination,sealed:null,ready:false}},'freeze');
  },
  seal(id,tx,source,epoch,snapshotHash,revision){
   const r=move(id,tx);
   if(!r||r.region!==source||r.epoch!==epoch||!digest(snapshotHash)||!number(revision)||revision<r.revision)return reject('not-source');
   if(r.move.sealed)return r.move.sealed.hash===snapshotHash&&r.move.sealed.revision===revision?{ok:true,replayed:true,row:publicRow(r)}:reject('snapshot-conflict');
   return set(id,{...r,move:{...r.move,sealed:{hash:snapshotHash,revision}}},'seal');
  },
  stage(id,tx,destination,snapshotHash){
   const r=move(id,tx);
   if(!r||r.move.to!==destination||r.move.sealed?.hash!==snapshotHash||!digest(snapshotHash))return reject('snapshot-conflict');
   if(r.move.ready)return {ok:true,replayed:true,row:publicRow(r)};
   return set(id,{...r,move:{...r.move,ready:true}},'stage');
  },
  commit(id,tx){
   const current=own(state.actors,id);
   if(current?.last?.tx===tx&&!current.move)return current.last.outcome==='committed'?{ok:true,replayed:true,row:publicRow(current)}:reject('already-aborted');
   const r=move(id,tx);
   if(!r?.move.ready||r.epoch>=Number.MAX_SAFE_INTEGER)return reject('not-staged');
   return set(id,{region:r.move.to,epoch:r.epoch+1,revision:r.move.sealed.revision,move:null,last:{tx,to:r.move.to,fromEpoch:r.epoch,hash:r.move.sealed.hash,outcome:'committed'}},'commit');
  },
  abort(id,tx){
   const r=move(id,tx);
   if(!r||r.epoch>=Number.MAX_SAFE_INTEGER)return reject('not-frozen');
   return set(id,{region:r.region,epoch:r.epoch+1,revision:r.move.sealed?.revision??r.revision,move:null,last:{tx,to:r.move.to,fromEpoch:r.epoch,hash:r.move.sealed?.hash??null,outcome:'aborted'}},'abort');
  }
 };
}
