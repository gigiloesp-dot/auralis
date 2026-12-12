import {openSync,closeSync,readFileSync,writeFileSync,renameSync,fsyncSync,constants,fstatSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';

const digest=fields=>createHash('sha256').update(JSON.stringify(fields)).digest('hex');
const isKey=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]+$/.test(x);
const number=x=>Number.isSafeInteger(x)&&x>=0;
const reject=reason=>({ok:false,reason});
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),'utf8'));
// Only executed by the lab harness under one Linux flock held by the worker
// itself. The isolated fixture has no external writers or LAN57 data.
// One fixed slot per known target file; transaction/boundary is in the content.
const stageName=name=>'.'+name+'.stage';
const MAX_STAGE_BYTES=1024*1024;
class UnprovenStage extends Error {}
class UnconfirmedDirectory extends Error {}
function syncPublicationDirectory(dir){
 let fd;
 try {fd=openSync(dir,'r');fsyncSync(fd);}
 catch(e){throw new UnconfirmedDirectory('directory durability not acknowledged',{cause:e});}
 finally{if(fd!==undefined)closeSync(fd);}
}
function durableReplace(dir,name,state,boundary,stop) {
 const temp=join(dir,stageName(name));
 const bytes=Buffer.from(JSON.stringify(state),'utf8');
 if(bytes.length>MAX_STAGE_BYTES)throw new UnprovenStage();
 let fd,created=false;
 try{
  try{fd=openSync(temp,'wx',0o600);created=true;}
  catch(e){
   if(e.code!=='EEXIST')throw e;
   try{fd=openSync(temp,constants.O_RDWR|constants.O_NOFOLLOW|constants.O_NONBLOCK);}
   catch{throw new UnprovenStage();}
  }
  if(created)writeFileSync(fd,bytes);
  else {
   const stat=fstatSync(fd);
   if(!stat.isFile()||stat.nlink!==1||stat.size!==bytes.length||!readFileSync(fd).equals(bytes))
    throw new UnprovenStage();
  }
  fsyncSync(fd);
  stop('staged-'+boundary);
 }finally{if(fd!==undefined)closeSync(fd);}
 // Only consume the exact stage we just verified under the cooperative lock.
 // Rename removes its temporary name; never unlink or overwrite any unknown file.
 renameSync(temp,join(dir,name));
 stop('renamed-'+boundary);
 syncPublicationDirectory(dir);
}
export function runUnderLease(dir,ticket,stop=()=>{}){
 const {tx,channel,previousOwner,candidateOwner,epoch,nextEpoch,receipt,amount,account,accountRevision}=ticket??{};
 if(![tx,channel,previousOwner,candidateOwner,receipt,account].every(isKey)||
    previousOwner===candidateOwner||!number(epoch)||epoch===0||!number(nextEpoch)||nextEpoch!==epoch+1||
    !number(amount)||amount===0||!number(accountRevision)||!number(accountRevision+1))return reject('invalid-ticket');
 const tag=digest([channel,previousOwner,candidateOwner,epoch,nextEpoch,tx,account,receipt,amount,accountRevision]);
 const world=read(dir,'world.lab.json');
 if(world?.format!=='synthetic-recovery-world-v1'||world.channel!==channel||world.epoch!==epoch||
    world.owner!==previousOwner||world.confirmedExitedOwner!==previousOwner||world.serving!==false||
    world.phase!=='quarantined')return reject('fence');
 const prior=world.recovery;
 if(prior&&(!['intent','prepared'].includes(prior.stage)||prior.tx!==tx||prior.digest!==tag||
   prior.candidateOwner!==candidateOwner||prior.nextEpoch!==nextEpoch))return reject('recovery-owned');
 const ledger=read(dir,'account.lab.json');
 if(ledger?.format!=='synthetic-recovery-account-v1'||ledger.account!==account||!number(ledger.gold)||
    !Array.isArray(ledger.receipts))return reject('untrusted-ledger');
 const matching=ledger.receipts.filter(r=>r?.id===receipt);
 const committed={id:receipt,amount,tx,digest:tag};
 if(matching.length>1||matching.length===1&&!isDeepStrictEqual(matching[0],committed)||
    prior?.stage==='prepared'&&!matching.length||!prior&&matching.length)
    return reject('receipt-conflict');
 if(ledger.revision!==accountRevision+matching.length)return reject('account-revision-drift');
 const saved={tx,digest:tag,candidateOwner,nextEpoch};
 try{
 // A preceding process can die between rename and directory fsync. After
 // validating the canonical records under the same lease, re-establish that
 // acknowledgement boundary before acting on or returning observed progress.
 if(prior){
  stop('reconciling-publication');
  syncPublicationDirectory(dir);
  stop('reconciled-publication');
 }
 if(prior?.stage==='prepared')return {ok:true,status:'prepared',repeat:true};
 if(!prior){
  durableReplace(dir,'world.lab.json',{...world,recovery:{...saved,stage:'intent'}},'intent',stop);
  stop('after-intent');
 }
 if(!matching.length){
  if(!number(ledger.gold+amount))return reject('invalid-balance');
  durableReplace(dir,'account.lab.json',{...ledger,revision:accountRevision+1,gold:ledger.gold+amount,receipts:[...ledger.receipts,committed]},'award',stop);
  stop('after-award');
 }
 durableReplace(dir,'world.lab.json',{...world,recovery:{...saved,stage:'prepared'}},'prepared',stop);
 stop('after-prepared');
 return {ok:true,status:'prepared',repeat:false};
 }catch(e){if(e instanceof UnprovenStage)return reject('unproven-stage');if(e instanceof UnconfirmedDirectory)return reject('directory-durability-unconfirmed');throw e;}
}
