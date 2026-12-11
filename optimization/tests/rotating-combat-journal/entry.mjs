import {mkdtempSync,mkdirSync,rmSync,cpSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {openRotation,initialize,scan,SEG_TICKS,MAX_SEGMENTS} from './rotate.mjs';
if(process.env.AURALIS_GROUP_ROTATION_TEST!=='1'||process.env.AURALIS_WORKER_ACCOUNTSTORE_TEST!=='1')throw Error('disabled unless fixture flags are enabled');
const {simulation}=await import('./runtime.mjs');
const {createAccounts}=await import('../worker-accountstore/runtime/server/accounts.mjs');
const {applyFieldProgress}=await import('../combined-long/game/js/systems/fieldProgress.js');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hash=b=>digest([b.seq,b.hash,b.outbox]);
const password=process.env.AURALIS_ROTATION_FIXTURE_ID||randomBytes(24).toString('hex');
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
async function run(dir,mode){
 const {a,handles}=await open(dir),sim=simulation();
 let rot;
 const fault=async(phase,id)=>{
  if(phase==='old-closed')await assert.rejects(rot.submit(input('assassin',id*SEG_TICKS+1)),/rotation backpressure/);
  if(id===1&&phase===mode)process.kill(process.pid,'SIGKILL');
 };
 rot=await openRotation(dir,{fault});
 let cursor=a.workerFence(),trace=null,prefix='';
 try{
  for(let i=1;i<=cursor.seq;i++){const b={seq:i,...sim.step(seqAction(rot.rows,i))};prefix=digest([prefix,hash(b)]);trace=b.trace;}
  assert.equal(prefix,cursor.chain);
  for(let tick=cursor.seq+1;tick<=60;tick++){
   const j=await scan(dir);
   if(tick>j.m.active.tick+SEG_TICKS)await rot.rotate();
   if(tick===21){
    assert.equal((await rot.submit(input('assassin',16,'venom'))).duplicate,true);
    await assert.rejects(rot.submit(input('assassin',16,'quick')),/conflicting archived/);
    assert(trace.state[0].poison?.owns,'first archive retention should cover live poison');
   }
   const [x,y]=offer(tick,trace,rot.rows.filter(r=>r.tick<tick));
   await Promise.all([rot.submit(x),rot.submit(y)]);
   const b={seq:tick,epoch:cursor.epoch,...sim.step(seqAction(rot.rows,tick))};
   cursor=a.workerCommit(b,u=>handles.get(u),applyFieldProgress);trace=b.trace;
  }
  await assert.rejects(rot.rotate(),/boundary/);
 }finally{await rot.close();}
}
if(process.argv[2]==='child')await run(process.argv[3],process.argv[4]);
else{
 const root=mkdtempSync(join(tmpdir(),'auralis-rotate-input-')),incidents=[];
 function launch(dir,mode){
  const p=spawnSync(process.execPath,[new URL(import.meta.url).pathname,'child',dir,mode],{encoding:'utf8',timeout:85000,env:{...process.env,AURALIS_ROTATION_FIXTURE_ID:password}});
  if(['old-closed','manifest-temp','manifest-durable'].includes(mode))assert.equal(p.signal,'SIGKILL',p.stderr||String(p.error));
  else assert.equal(p.status,0,p.stderr||String(p.error));
 }
 try{
  const seed=join(root,'seed');mkdirSync(seed);await open(seed,true);await initialize(seed);
  let expected;
  for(const mode of ['uninterrupted','old-closed','manifest-temp','manifest-durable']){
   const dir=join(root,mode);cpSync(seed,dir,{recursive:true});launch(dir,mode);
   const phase=await scan(dir),pre=(await open(dir)).a.workerCursor().seq;
   if(mode==='uninterrupted'){assert.equal(pre,60);assert.equal(phase.m.active.id,2);}
   else{
    assert.equal(pre,20);assert.equal(phase.rows.length,40);
    assert.equal(phase.m.active.id,mode==='manifest-durable'?1:0);
    launch(dir,'uninterrupted');
   }
   const final=await open(dir),now=final.a.workerCursor(),j=await scan(dir);
   assert.equal(now.seq,60);assert.equal(j.rows.length,120);assert(j.raw.every(s=>s.groups.length===20));
   const snapshot={sim:now.chain,inputs:j.rows,manifest:j.m,journal:j.chain,accounts:final.view()};
   if(expected)assert.deepEqual(snapshot,expected);else expected=snapshot;
   incidents.push({mode,activeAtCrash:phase.m.active.id,acceptedAtCrash:phase.rows.length,committedTicksAtCrash:pre,final:now.seq,
      uniqueReceipts:now.ids.length,segments:j.raw.map(x=>({groups:x.groups.length,bytes:x.bytes,head:x.base.chain,tail:x.chain})),exactState:true});
  }
  const sim=simulation(),records=Array.from({length:60},(_,i)=>sim.step(seqAction(expected.inputs,i+1)).trace);
  const mid=records[19].state[0].poison;assert(mid.owns&&mid.ticks===4);
  const poison=[26,36,46].map(t=>[t,records[t-1].state[0].hits.filter(x=>x.at===100000+t*100).map(x=>x.amount)]);
  assert.deepEqual(poison,[[26,[27]],[36,[27]],[46,[27]]]);
  assert.equal(records[55].state[0].poison,null);
  const missing=join(root,'missing-old');cpSync(join(root,'uninterrupted'),missing,{recursive:true});
  rmSync(join(missing,'segment-0'),{recursive:true});await assert.rejects(scan(missing),/ENOENT/);
  console.log(JSON.stringify({retainedSegments:MAX_SEGMENTS,ticksPerSegment:SEG_TICKS,parity:true,
   crossEdge:{castTick:16,segmentEndTick:20,poisonTicks:poison,expiredAt:56,missingOldSegment:'fails closed'},incidents},null,2));
 }finally{rmSync(root,{recursive:true,force:true});}
}
