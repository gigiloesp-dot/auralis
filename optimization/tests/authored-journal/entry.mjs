import {randomBytes} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {mkdtempSync,mkdirSync,rmSync,cpSync,appendFileSync,statSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {journal,init,digest,LIMITS} from './journal.mjs';
if(process.env.AURALIS_WORKER_DYNAMIC_AUTHORED_TEST!=='1'||process.env.AURALIS_WORKER_ACCOUNTSTORE_TEST!=='1')throw Error('disabled unless both test flags are enabled');
const {simulation}=await import('./runtime.mjs');
const {createAccounts}=await import('../worker-accountstore/runtime/server/accounts.mjs');
const {applyFieldProgress}=await import('../combined-long/game/js/systems/fieldProgress.js');
const hash=b=>digest([b.seq,b.hash,b.outbox]);const nextChain=(chain,b)=>digest([chain,hash(b)]);
const PASS=process.env.AURALIS_DYNAMIC_FIXTURE_ID||randomBytes(24).toString('hex');
const TICKS=60;
function runner({dir,seq,epoch,chain}){
 const sim=simulation();let pending,replay='';
 const accepted=journal(dir);
 for(let i=1;i<=seq;i++){const r=accepted.get(i);assert(r,'ack cursor must never outrun input log');replay=nextChain(replay,{seq:i,...sim.step(r)});}
 assert.equal(replay,chain,'durable combat replay chain mismatch');
 return m=>{
  if(m.kind==='next'&&!pending&&m.seq===seq+1&&seq<TICKS){
   const r=journal(dir).get(m.seq);assert(r,'no input accepted for this tick');
   pending={seq:m.seq,epoch,...sim.step(r)};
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
 function connect(dir,cursor,mode){
  if(mode==='sync'){const run=runner({...cursor,dir});return {send:async m=>run(m),stop:async()=>{}};}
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
 function offer(seq,previous,known){
  // The client chooses after observing the previous simulated frame; the
  // next command is never prewritten by the benchmark or guessed by worker.
  const scheduled={2:'basic-assassin',3:'basic-archer',8:'quick',24:'venom-retry'};
  let action=scheduled[seq];
  if(seq>15&&seq<20&&!known.some(x=>x.marks.includes('venom'))&&
    previous?.state[0].targetMaxHp-previous?.state[0].targetHp>=350)action='venom';
  if(seq>28&&seq<31&&previous?.state[0].poison?.ticks===3&&!known.some(x=>x.seq>20&&x.marks.includes('basic-assassin')))action='basic-assassin';
  return {seq,key:'fixture-driver:tick:'+seq,marks:action?[action]:[]};
 }
 async function child(dir,mode){
  const {a,handles}=await open(dir); let cursor=a.workerFence(), w=connect(dir,cursor,mode),previous=null;
  const log=journal(dir,{repair:true});assert(log.rows.length===cursor.seq||log.rows.length===cursor.seq+1);
  // Used to regenerate only the test client's display; never supplies
  // authority nor prewrites the next command. Runtime checks its own digest.
  if(cursor.seq){const view=simulation();for(const row of log.rows.slice(0,cursor.seq))previous=view.step(row).trace;}
  let queue=Promise.resolve();
  function submit(row){
   const task=queue.then(()=>log.append(row,cursor.seq));
   queue=task.catch(()=>{});return task;
  }
  try{
   await assert.rejects(submit({seq:60,key:'gap',marks:[]}),/sequence/);
   for(let seq=cursor.seq+1;seq<=TICKS;seq++){
    const existing=log.get(seq),r=offer(seq,previous,log.rows.filter(x=>x.seq<seq));
    if(existing)assert.deepEqual(existing,r);
    if(seq===8&&!existing){
     const requests=[submit(r),submit(r),submit({...r,marks:['venom']})];
     const [a,b,c]=await Promise.allSettled(requests);
     assert(a.status==='fulfilled'&&!a.value.duplicate);assert(b.status==='fulfilled'&&b.value.duplicate);assert(c.status==='rejected'&&/conflicting/.test(c.reason.message));
    }else{
     const accepted=await submit(r);assert.equal(accepted.duplicate,!!existing);
    }
    if(mode==='append-cut'&&seq===8)process.kill(process.pid,'SIGKILL');
    let b=await w.send({kind:'next',seq});
    if(mode==='worker-cut'&&seq===17){
     await w.stop();cursor=a.workerFence();w=connect(dir,cursor,mode);
     assert.throws(()=>a.workerCommit(b,u=>handles.get(u),applyFieldProgress),/fenced/);
     const retry=await w.send({kind:'next',seq});assert.equal(hash(retry),hash(b));b=retry;
    }
    cursor=a.workerCommit(b,u=>handles.get(u),applyFieldProgress);
    if(mode==='commit-cut'&&seq===19)process.kill(process.pid,'SIGKILL');
    assert.deepEqual(a.workerCommit(b,u=>handles.get(u),applyFieldProgress),cursor);
    assert.equal(await w.send({kind:'ack',seq,epoch:cursor.epoch,hash:hash(b)}),true);
    previous=b.trace;
   }
  }finally{await w.stop();}
 }
 if(process.argv[2]==='child')await child(process.argv[3],process.argv[4]);
 else{
  const root=mkdtempSync(join(tmpdir(),'auralis-authored-input-')),incidents=[];
  const launch=(dir,mode)=>{
   const p=spawnSync(process.execPath,[new URL(import.meta.url).pathname,'child',dir,mode],{encoding:'utf8',timeout:85000,env:{...process.env,AURALIS_DYNAMIC_FIXTURE_ID:PASS}});
   if(['append-cut','commit-cut'].includes(mode))assert.equal(p.signal,'SIGKILL',p.stderr||String(p.error));else assert.equal(p.status,0,p.stderr||String(p.error));
  };
  try{
   const seed=join(root,'seed');mkdirSync(seed);await open(seed,true);init(seed);assert.equal(statSync(join(seed,'inputs.log')).size,0);
   let expected;
   for(const failure of ['sync','worker-cut','append-cut','commit-cut']){
    const dir=join(root,failure);cpSync(seed,dir,{recursive:true});launch(dir,failure);
    const pre=await open(dir),observed=pre.a.workerCursor().seq,accepted=journal(dir).rows.length;
    assert.equal(observed,failure==='append-cut'?7:failure==='commit-cut'?19:60);
    assert.equal(accepted,failure==='append-cut'?8:observed);
    if(failure==='append-cut'){
     // Incomplete unacknowledged next frame is independent of the fully
     // acknowledged eighth command; recovery may truncate only that tail.
     appendFileSync(join(dir,'inputs.log'),'{"row":', {flush:true});
     assert.throws(()=>journal(dir),/incomplete/);
     assert.equal(journal(dir,{repair:true}).rows.length,8);
    }
    if(['append-cut','commit-cut'].includes(failure))launch(dir,'worker-normal');
    const final=await open(dir),done=final.a.workerCursor(),log=journal(dir);
    assert.equal(done.seq,60);assert.equal(log.rows.length,60);assert.equal(log.index.size,60);assert.equal(done.ids.length,new Set(done.ids).size);
    const snapshot={chain:done.chain,inputHash:log.chain,accounts:final.view()};
    if(expected)assert.deepEqual(snapshot,expected);else expected=snapshot;
    incidents.push({mode:failure,acceptedAtCut:accepted,committedAtCut:observed,final:done.seq,uniqueInputs:log.index.size,uniqueReceipts:done.ids.length,finalEpoch:done.epoch,exactState:true});
   }
   const final=journal(join(root,'sync')),sim=simulation(),records=final.rows.map(r=>sim.step(r).trace);
   const oneHit=(i,s)=>records[s-1].state[i].hits.filter(x=>x.at===100000+s*100).map(x=>x.amount);
   const venom=final.rows.find(r=>r.marks.includes('venom')).seq;assert.equal(venom,16);
   const poison=[venom+10,venom+20,venom+30].map(s=>({tick:s,damage:oneHit(0,s)[0]}));
   assert(poison.every(x=>x.damage>0));assert.equal(records[venom+39].state[0].poison,null);
   const slash=[8,10,12].map(s=>({tick:s,damage:oneHit(0,s)[0]}));assert(slash.every(x=>x.damage>0));
   assert(records[2].cmds[0].result.queued);assert.equal(oneHit(1,5)[0],169);
   assert.equal(records[23].cmds[0].result.reason,'cooldown');
   console.log(JSON.stringify({limits:LIMITS,journalBytes:statSync(join(root,'sync','inputs.log')).size,inputHash:final.chain,parity:true,archerProjectile:{impactTick:5,damage:169},slash,venomChosenFromPreviousFrame:venom,poison,expiry:venom+40,incidents},null,2));
  }finally{rmSync(root,{recursive:true,force:true});}
 }
}
