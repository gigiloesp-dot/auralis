import {openSync,writeSync,closeSync,fsyncSync} from 'node:fs';
import {resolve,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function makeLocalShadow({host,port,dataDir}){
 if(process.env.AURALIS_HTTP_SHADOW_TEST!=='1')return null;
 const file=resolve(process.env.AURALIS_LOCAL_SHADOW_PATH??'.');
 if(host!=='127.0.0.1'||port!==0||dirname(file)!==resolve(dataDir)||basename(file)!=='shadow.jsonl'||!process.send)
  throw Error('local shadow fixture requires literal loopback, ephemeral port, fixture IPC and fixture file under dataDir');
 const fd=openSync(file,'wx',0o600),dir=openSync(dataDir,'r');
 try{fsyncSync(dir);}finally{closeSync(dir);}
 const keys=new Map();let seq=0,bytes=0,chain='',disabled=false;
 return context=>{
  if(disabled)return;
  try{
   const {account,slot,pose,cmd,skillEligible,strikeEligible}=context;
   if(!/^test-authored-[01]$/.test(account?.username)||slot!==1||!pose||pose.privateArea||pose.area!=='forest')return;
   const commands=[];
   if(skillEligible&&cmd.skill&&Number.isSafeInteger(cmd.skill.seq)&&typeof cmd.skill.id==='string'&&/^assassin_(9|12)$/.test(cmd.skill.id)&&typeof cmd.skill.targetId==='string')
    commands.push(['skill',cmd.skill.seq,{id:cmd.skill.id,target:cmd.skill.targetId}]);
   if(strikeEligible&&cmd.strike&&Number.isSafeInteger(cmd.strike.id)&&Number.isSafeInteger(cmd.strike.life)&&typeof cmd.strike.target==='string')
    commands.push(['basic',cmd.strike.id,{target:cmd.strike.target,life:cmd.strike.life}]);
   for(const [type,serial,fields] of commands){
    const row={n:seq+1,actor:account.username,slot,visit:pose.visit,area:pose.area,pose:{x:pose.x,y:pose.y},at:Date.now(),type,serial,fields};
    const key=JSON.stringify([row.actor,row.slot,row.visit,row.type]),prior=keys.get(key);
    if(prior&&serial<=prior.serial)continue;
    const next=hash([chain,row]),frame=Buffer.from(JSON.stringify({row,chain:next})+'\n');
    if(seq>=64||bytes+frame.length>32768)throw Error('bounded shadow journal full');
    for(let i=0;i<frame.length;){const n=writeSync(fd,frame,i,frame.length-i);if(n<=0)throw Error('append stopped');i+=n;}
    fsyncSync(fd);
    keys.set(key,{serial});bytes+=frame.length;seq++;chain=next;
   }
  }catch(e){disabled=true;try{closeSync(fd);}catch{} console.error('Local shadow disabled:',e.code||e.message);}
 };
}
