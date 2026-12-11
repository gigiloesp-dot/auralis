import {mkdtempSync,mkdirSync,rmSync,cpSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';import {createHash,randomBytes} from 'node:crypto';
import {writer,init,recover,LIMITS} from './writer.mjs';
if(process.env.AURALIS_GROUP_INPUT_TEST!=='1'||process.env.AURALIS_WORKER_ACCOUNTSTORE_TEST!=='1')throw Error('disabled unless fixture flags are enabled');
const {simulation}=await import('./runtime.mjs');
const {createAccounts}=await import('../worker-accountstore/runtime/server/accounts.mjs');
const {applyFieldProgress}=await import('../combined-long/game/js/systems/fieldProgress.js');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hash=b=>digest([b.seq,b.hash,b.outbox]);
const password=process.env.AURALIS_GROUP_FIXTURE_ID||randomBytes(24).toString('hex');
const roster=simulation().roster,owners=['assassin','archer'];
const input=(owner,tick,action='idle')=>({owner,tick,key:'cmd-'+tick,action});
const seqAction=(rows,tick)=>({seq:tick,marks:rows.filter(x=>x.tick===tick&&x.action!=='idle').map(x=>x.action)});
async function open(dataDir,seed=false){
 const a=createAccounts({dataDir,workerCommitPilot:{}}),handles=new Map();
 for(const hero of roster){const data={username:hero.name,password}, {token}=await (seed?a.register(data):a.login(data));const h=a.authenticate(token);if(seed)a.putSlot(h,1,hero);handles.set(hero.name,h);}
 return {a,handles,view:()=>roster.map(hero=>{const h=handles.get(hero.name);return {hero:a.slots(h)[0],receipts:a.fieldRewards(h,1)};})};
}
function offer(tick,previous,known){
 let action=({2:'basic-assassin',8:'quick',24:'venom-retry'})[tick];
 if(tick>15&&tick<20&&!known.some(x=>x.action==='venom')&&previous?.state[0].targetMaxHp-previous?.state[0].targetHp>=350)action='venom';
 if(tick>28&&tick<31&&previous?.state[0].poison?.ticks===3&&!known.some(x=>x.tick>20&&x.action==='basic-assassin'))action='basic-assassin';
 return [input('assassin',tick,action),input('archer',tick,tick===3?'basic-archer':'idle')];
}
function stats(items){
 const a=[...items].sort((a,b)=>a-b),q=x=>a[Math.ceil(a.length*x)-1];
 return {n:a.length,p50:q(.5),p95:q(.95),max:q(1)};
}
async function run(dir,mode){
 const {a,handles}=await open(dir),sim=simulation();
 const w=await writer(dir,{batch:mode==='one'?1:2,fault:async(phase,n)=>{
  if(n===8&&mode===phase)process.kill(process.pid,'SIGKILL');
 }});
 let cursor=a.workerFence(),trace=null,prefix='';
 try{
  // Worker has no persisted closure state. Decode exactly the durable inputs
  // through the committed cursor first, with real outgoing receipt hashes.
  for(let i=1;i<=cursor.seq;i++){const b={seq:i,...sim.step(seqAction(w.state.rows,i))};prefix=digest([prefix,hash(b)]);trace=b.trace;}
  assert.equal(prefix,cursor.chain);
  for(let tick=cursor.seq+1;tick<=60;tick++){
   const [x,y]=offer(tick,trace,w.state.rows.filter(r=>r.tick<tick));
   await Promise.all([
    w.submit(x),w.submit(y),
    ...(tick===8?[w.submit(x).then(v=>assert.equal(v.duplicate,true)),assert.rejects(w.submit({...x,action:'venom'}),/conflicting/)]:[]),
   ]);
   assert.equal(w.state.rows.filter(r=>r.tick===tick).length,2);
   const b={seq:tick,epoch:cursor.epoch,...sim.step(seqAction(w.state.rows,tick))};
   cursor=a.workerCommit(b,u=>handles.get(u),applyFieldProgress);trace=b.trace;
  }
 }finally{await w.close();}
 const m=w.metrics;
 console.log(JSON.stringify({queue:stats(m.queue),write:stats(m.write),sync:stats(m.sync),ack:stats(m.ack),groups:stats(m.sizes),maxPending:m.maxPending}));
}
if(process.argv[2]==='child')await run(process.argv[3],process.argv[4]);
else{
 const root=mkdtempSync(join(tmpdir(),'auralis-async-group-input-')),incidents=[];
 function launch(dir,mode){
  const p=spawnSync(process.execPath,[new URL(import.meta.url).pathname,'child',dir,mode],{encoding:'utf8',timeout:85000,env:{...process.env,AURALIS_GROUP_FIXTURE_ID:password}});
  if(['before-sync','durable-before-ack'].includes(mode))assert.equal(p.signal,'SIGKILL',p.stderr||String(p.error));
  else assert.equal(p.status,0,p.stderr||String(p.error));
  return p.stdout.trim()?JSON.parse(p.stdout):null;
 }
 try{
  const pressure=join(root,'pressure');mkdirSync(pressure);await init(pressure);
  let hold,started;
  const barrier=new Promise(r=>{hold=r;}),writing=new Promise(r=>{started=r;});
  let acked=0;
  const p=await writer(pressure,{fault:async(phase,n)=>{if(phase==='before-sync'&&n===1){started();await barrier;}}});
  const pending=[input('assassin',1),input('archer',1)].map(cmd=>p.submit(cmd).then(()=>acked++));
  await writing;assert.equal(acked,0);
  pending.push(p.submit(input('assassin',2)).then(()=>acked++),p.submit(input('archer',2)).then(()=>acked++));
  await assert.rejects(p.submit(input('assassin',3)),/backpressure/);
  await assert.rejects(p.submit(input('archer',8)),/future/);
  await assert.rejects(p.submit({...input('assassin',1),action:'basic-archer'}),/invalid/);
  assert.equal(acked,0);hold();await Promise.all(pending);await p.close();assert.equal(acked,4);
  const proven=await recover(pressure);assert.equal(proven.groups.length,2);assert.equal(proven.rows.length,4);
  let releaseSeal,onSeal,opened=false;
  const sealWait=new Promise(r=>{releaseSeal=r;}),sealStarted=new Promise(r=>{onSeal=r;});
  const sealing=writer(pressure,{fault:async phase=>{if(phase==='recovery-before-sync'){onSeal();await sealWait;}}}).then(v=>{opened=true;return v;});
  await sealStarted;assert.equal(opened,false);releaseSeal();const reopened=await sealing;
  assert.equal((await reopened.submit(input('assassin',1))).duplicate,true);await reopened.close();

  const seed=join(root,'seed');mkdirSync(seed);await open(seed,true);await init(seed);
  let expected;
  for(const mode of ['batch','one','before-sync','durable-before-ack']){
   const dir=join(root,mode);cpSync(seed,dir,{recursive:true});let timings=launch(dir,mode);
   const row=await open(dir),observed=row.a.workerCursor().seq,read=await recover(dir,{repair:true});
   const accepted=read.rows.length,crash=mode.endsWith('sync')||mode.endsWith('ack');
   assert.equal(observed,crash?7:60);
   if(mode==='durable-before-ack')assert.equal(accepted,16);
   else if(mode==='before-sync')assert([14,16].includes(accepted),'unsynced batch outcome not assumed');
   else assert.equal(accepted,120);
   if(crash)timings=launch(dir,'batch');
   const final=await open(dir),now=final.a.workerCursor(),log=await recover(dir);
   assert.equal(now.seq,60);assert.equal(log.rows.length,120);assert.equal(log.keys.size,120);
   const snapshot={sim:now.chain,inputs:log.rows,accounts:final.view()};
   if(expected)assert.deepEqual(snapshot,expected);else expected=snapshot;
   incidents.push({mode,acceptedAtCut:accepted,committedTicksAtCut:observed,final:now.seq,uniqueCommands:log.keys.size,
      uniqueReceipts:now.ids.length,finalSyncGroups:log.groups.length,fileBytes:log.bytes,localMs:timings,exactState:true});
  }
  const sim=simulation(),records=Array.from({length:60},(_,i)=>sim.step(seqAction(expected.inputs,i+1)).trace);
  const got=(i,t)=>records[t-1].state[i].hits.filter(x=>x.at===100000+t*100).map(x=>x.amount);
  const slash=[8,10,12].map(t=>[t,got(0,t)[0]]),poison=[26,36,46].map(t=>[t,got(0,t)[0]]);
  assert(slash.every(x=>x[1]>0)&&poison.every(x=>x[1]>0));
  assert.equal(got(1,5)[0],169);assert.equal(records[55].state[0].poison,null);
  assert.equal(records[23].cmds[0].result.reason,'cooldown');
  console.log(JSON.stringify({limits:LIMITS,parity:true,owners:2,backpressure:{pendingMaximum:p.metrics.maxPending,ackedBeforeFirstSync:0,backpressureRefused:1,recoveryWriterUnavailableBeforeSeal:true},combat:{slash,poison,archerProjectile:{impactTick:5,damage:169}},incidents},null,2));
 }finally{rmSync(root,{recursive:true,force:true});}
}
