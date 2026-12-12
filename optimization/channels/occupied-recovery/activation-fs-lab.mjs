import {openSync,closeSync,readFileSync,writeFileSync,renameSync,fsyncSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {planActivation} from './activation-proof.mjs';

export const fixtureName='activation-state.lab.json';
const reject=reason=>({ok:false,reason});
// Synthetic Linux lab only. All readers/writers of this state file must
// cooperate with this lock; not a LAN57 AccountStore or serving API.
// The trusted test directory must be private and on a local filesystem.
export function compareAndPrepare(directory,expected,shadow,hook=()=>{}){
 if(process.platform!=='linux')return reject('unverified-platform');
 const statePath=join(directory,fixtureName),lockPath=statePath+'.lock',temp=statePath+'.next';
 let lock;
 try {lock=openSync(lockPath,'wx',0o600);}catch(e){if(e.code==='EEXIST')return reject('locked');throw e;}
 let staged=false,renamed=false;
 try{
  let state;
  try {state=JSON.parse(readFileSync(statePath,'utf8'));}catch(e){if(e instanceof SyntaxError||e.code==='ENOENT')return reject('unreadable-state');throw e;}
  if(state?.format!=='auralis-activation-lab-v1'||!Array.isArray(state.revisions))return reject('lab-state-format');
  const revisions=new Map(state.revisions);
  if(revisions.size!==state.revisions.length)return reject('duplicate-account-revision');
  const {revision}=state;
  // Ticket is issued under a specific coordinator revision, not at publish
  // time. Any subsequent write invalidates it even if values return to old.
  if(expected.coordinatorRevision!==revision||!Number.isSafeInteger(revision+1))return reject('stale-ticket');
  const proof=planActivation(expected,{...state,revisions},shadow);
  if(!proof.ok)return proof;
  let fd;
  try {
   fd=openSync(temp,'wx',0o600);staged=true;
   // Publish a prepared record only. Do not mark the previous epoch clean,
   // enable traffic, grant write authority, or update any LAN57 files.
   writeFileSync(fd,JSON.stringify({...state,revision:revision+1,prepared:proof.request.next,phase:'prepared'}));
   fsyncSync(fd);
  }finally{if(fd!==undefined)closeSync(fd);}
  hook('before-replace');
  renameSync(temp,statePath);staged=false;renamed=true;
  hook('after-replace');
  const parent=openSync(directory,'r');
  try{fsyncSync(parent);}finally{closeSync(parent);}
  return {ok:true,status:'prepared',revision:revision+1};
 }catch(e){
  if(renamed)return reject('indeterminate-check-durable-state');
  throw e;
 }finally{
  try{if(staged)unlinkSync(temp);}
  finally{try{closeSync(lock);}finally{unlinkSync(lockPath);}}
 }
}
