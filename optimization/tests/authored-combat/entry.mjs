import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,writeFileSync,openSync,fsyncSync,closeSync,cpSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';import assert from 'node:assert/strict';
if(process.env.AURALIS_WORKER_AUTHORED_TEST!=='1'||process.env.AURALIS_WORKER_ACCOUNTSTORE_TEST!=='1')throw Error('disabled unless both test flags are enabled');
const {simulation,actions}=await import('./runtime.mjs');
const {createAccounts}=await import('../worker-accountstore/runtime/server/accounts.mjs');
const {applyFieldProgress}=await import('../combined-long/game/js/systems/fieldProgress.js');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hash=b=>digest([b.seq,b.hash,b.outbox]);const nextChain=(chain,b)=>digest([chain,hash(b)]);
const PASS=process.env.AURALIS_AUTHORED_FIXTURE_ID||randomBytes(24).toString('hex');
const readLog=(dir)=>{
 const v=JSON.parse(readFileSync(join(dir,'inputs.json'),'utf8'));
 assert.equal(v.rows.length,60);assert.equal(v.digest,digest(v.rows));
 for(const [i,row] of v.rows.entries()){assert.equal(row.seq,i+1);assert.deepEqual(row,actions[i]);}
 return v.rows;
};
function runner({dir,seq,epoch,chain}){
 const timeline=readLog(dir),sim=simulation();let pending,replay='';
 for(let i=1;i<=seq;i++)replay=nextChain(replay,{seq:i,...sim.step(timeline[i-1])});
 assert.equal(replay,chain,'combat replay chain mismatch');
 return m=>{
  if(m.kind==='next'&&!pending&&m.seq===seq+1&&seq<timeline.length){
   pending={seq:m.seq,epoch,...sim.step(timeline[m.seq-1])};
   assert(pending.outbox.length<=16&&Buffer.byteLength(JSON.stringify(pending))<32768);
   return pending;
  }
  if(m.kind==='ack'&&pending&&m.epoch===epoch&&pending.seq===m.seq&&m.hash===hash(pending)){pending=null;seq=m.seq;return true;}
  throw Error('worker protocol mismatch');
 };
}
if(!isMainThread){
 const step=runner(workerData);parentPort.on('message',m=>parentPort.postMessage(step(m)));
}else{
 function connect(dir,cursor){
  const w=new Worker(new URL(import.meta.url),{workerData:{...cursor,dir}});let p,failed;
  const fail=e=>{failed=e;p?.reject(e);p=null;};w.on('error',fail);w.on('exit',c=>fail(Error('worker exited '+c)));
  w.on('message',m=>{const current=p;p=null;current?.resolve(m);});
  return {send(m){assert(!p);if(failed)return Promise.reject(failed);return new Promise((resolve,reject)=>{p={resolve,reject};w.postMessage(m);});},stop:()=>w.terminate()};
 }
 const roster=simulation().roster;
 async function open(dataDir,seed=false){
  const a=createAccounts({dataDir,workerCommitPilot:{}}),handles=new Map();
  for(const hero of roster){const data={username:hero.name,password:PASS}, {token}=await (seed?a.register(data):a.login(data));const h=a.authenticate(token);if(seed)a.putSlot(h,1,hero);handles.set(hero.name,h);}
  return {a,handles,view:()=>roster.map(hero=>{const h=handles.get(hero.name);return {hero:a.slots(h)[0],receipts:a.fieldRewards(h,1)};})};
 }
 async function child(dir,mode){
  const {a,handles}=await open(dir); let cursor=a.workerFence(), w=connect(dir,cursor);
  try{
   for(let seq=cursor.seq+1;seq<=60;seq++){
    let b=await w.send({kind:'next',seq});
    if(mode==='worker'&&[4,9,20].includes(seq)){
     await w.stop();cursor=a.workerFence();w=connect(dir,cursor);
     assert.throws(()=>a.workerCommit(b,u=>handles.get(u),applyFieldProgress),/fenced/);
     const retry=await w.send({kind:'next',seq});assert.equal(hash(retry),hash(b));b=retry;
    }
    cursor=a.workerCommit(b,u=>handles.get(u),applyFieldProgress);
    if(mode==='coordinator'&&seq===19)process.kill(process.pid,'SIGKILL');
    assert.deepEqual(a.workerCommit(b,u=>handles.get(u),applyFieldProgress),cursor);
    assert.equal(await w.send({kind:'ack',seq,epoch:cursor.epoch,hash:hash(b)}),true);
   }
  }finally{await w.stop();}
 }
 if(process.argv[2]==='child')await child(process.argv[3],process.argv[4]);
 else{
  const root=mkdtempSync(join(tmpdir(),'auralis-authored-test-')),incidents=[];
  const launch=(dir,mode)=>{
   const p=spawnSync(process.execPath,[new URL(import.meta.url).pathname,'child',dir,mode],{encoding:'utf8',timeout:85000,env:{...process.env,AURALIS_AUTHORED_FIXTURE_ID:PASS}});
   if(mode==='coordinator')assert.equal(p.signal,'SIGKILL',p.stderr||String(p.error));else assert.equal(p.status,0,p.stderr||String(p.error));
  };
  try{
   const seed=join(root,'seed');mkdirSync(seed);await open(seed,true);
   const v={rows:actions,digest:digest(actions)};writeFileSync(join(seed,'inputs.json'),JSON.stringify(v),{flag:'wx',flush:true,mode:0o600});
   const fd=openSync(seed,'r');try{fsyncSync(fd);}finally{closeSync(fd);}
   const controlDir=join(root,'control');cpSync(seed,controlDir,{recursive:true});
   const c=await open(controlDir),sim=simulation(),records=[];let cursor=c.a.workerFence(),mid;
   for(const action of readLog(controlDir)){
    const b={seq:action.seq,epoch:cursor.epoch,...sim.step(action)};records.push(b.trace);
    cursor=c.a.workerCommit(b,u=>c.handles.get(u),applyFieldProgress);
    if(action.seq===19)mid=c.view().map(x=>x.hero);
   }
   const expect=c.view(),chain=cursor.chain;
   const hitAt=(i,s)=>records[s-1].state[i].hits.filter(x=>x.at===100000+s*100).map(x=>x.amount);
   const projectile={accepted:records[2].cmds[0].result.queued===true,seen:[3,4].map(s=>records[s-1].state[1].shots.length),impactTick:5,damage:hitAt(1,5)[0]};
   assert(projectile.accepted&&projectile.damage>0);assert.deepEqual(projectile.seen,[1,1]);
   assert.equal(records[3].state[1].targetHp,records[2].state[1].targetHp);
   const slash=[8,10,12].map(s=>({tick:s,damage:hitAt(0,s)[0]}));assert(slash.every(x=>x.damage>0));
   assert.deepEqual([9,11].map(s=>hitAt(0,s).length),[0,0]);
   const poison=[27,37,47].map(s=>({tick:s,damage:hitAt(0,s)[0]})); assert(poison.every(p=>p.damage>0));
   assert(records[18].state[0].poison?.owns);assert.equal(records[56].state[0].poison,null);assert.equal(hitAt(0,57).length,0);
   assert.equal(records[23].cmds[0].result.reason,'cooldown');
   assert.equal(expect[0].hero.combatCooldowns.assassin_12,records[16].cmds[0].result.cooldownUntil);
   // Cold AccountStore snapshot has MP/cooldown, but cannot restore active
   // monster poison or delayed closures without the bounded command replay.
   const cold=simulation(mid,19);let coldTrace;
   for(const action of actions.slice(19,27))coldTrace=cold.step(action).trace;
   assert.equal(coldTrace.state[0].poison,null);
   assert.equal(coldTrace.state[0].hits.filter(x=>x.at===102700).length,0);
   for(const mode of ['uninterrupted','worker','coordinator']){
    const dir=join(root,mode);cpSync(seed,dir,{recursive:true});launch(dir,mode);
    const pre=await open(dir),observed=pre.a.workerCursor().seq;
    assert.equal(observed,mode==='coordinator'?19:60);
    if(mode==='coordinator')launch(dir,'uninterrupted');
    const final=await open(dir),done=final.a.workerCursor();
    assert.equal(done.chain,chain);assert.deepEqual(final.view(),expect);
    assert.equal(done.ids.length,new Set(done.ids).size);
    incidents.push({mode,observed,finalSeq:done.seq,epochs:done.epoch,uniqueReceipts:done.ids.length,exactState:true});
   }
   console.log(JSON.stringify({ticks:60,stepMs:100,projectile,slash,poison,expiryTick:57,cooldownRetryTick:24,coldSnapshotMissesPoison:true,incidents,parity:true},null,2));
  }finally{rmSync(root,{recursive:true,force:true});}
 }
}
