import {openSync,closeSync,readFileSync,writeFileSync,renameSync,fsyncSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';

const digest=fields=>createHash('sha256').update(JSON.stringify(fields)).digest('hex');
const isKey=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]+$/.test(x);
const number=x=>Number.isSafeInteger(x)&&x>=0;
const reject=reason=>({ok:false,reason});
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),'utf8'));
// Only executed by the lab harness under one Linux flock held by the worker
// itself. The isolated fixture has no external writers or LAN57 data.
function durableReplace(dir,name,state) {
 const temp=join(dir,'.'+name+'.'+randomUUID()+'.tmp');
 const fd=openSync(temp,'wx',0o600);
 try {writeFileSync(fd,JSON.stringify(state));fsyncSync(fd);}finally{closeSync(fd);}
 renameSync(temp,join(dir,name));
 const parent=openSync(dir,'r');try{fsyncSync(parent);}finally{closeSync(parent);}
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
 if(prior?.stage==='prepared')return {ok:true,status:'prepared',repeat:true};
 const saved={tx,digest:tag,candidateOwner,nextEpoch};
 if(!prior){
  durableReplace(dir,'world.lab.json',{...world,recovery:{...saved,stage:'intent'}});
  stop('after-intent');
 }
 if(!matching.length){
  if(!number(ledger.gold+amount))return reject('invalid-balance');
  durableReplace(dir,'account.lab.json',{...ledger,revision:accountRevision+1,gold:ledger.gold+amount,receipts:[...ledger.receipts,committed]});
  stop('after-award');
 }
 durableReplace(dir,'world.lab.json',{...world,recovery:{...saved,stage:'prepared'}});
 stop('after-prepared');
 return {ok:true,status:'prepared',repeat:false};
}
