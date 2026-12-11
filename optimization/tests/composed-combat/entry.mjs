import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {mkdtempSync,mkdirSync,rmSync,cpSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';import assert from 'node:assert/strict';
if(process.env.AURALIS_WORKER_COMPOSED_TEST!=='1'||process.env.AURALIS_WORKER_ACCOUNTSTORE_TEST!=='1')throw Error('disabled unless both test flags are enabled');
if(!isMainThread){
 if(workerData.kind==='public'){const f=await import('./public-fixture.mjs');parentPort.postMessage(f.simulate().event);}
 else {const f=await import('./private-fixture.mjs');parentPort.postMessage(f.calculate(workerData.heroes));}
}else{
 const publicF=await import('./public-fixture.mjs'),privateF=await import('./private-fixture.mjs');
 const {createAccounts}=await import('./runtime/server/accounts.mjs');
 const {applyFieldProgress}=privateF;
 const all=[...publicF.publicNames,...privateF.privateNames],password=process.env.AURALIS_SYNTHETIC_COMPOSED_ID||randomBytes(24).toString('hex');
 const sha=s=>createHash('sha256').update(s).digest('hex');
 function worker(kind,heroes){
  const w=new Worker(new URL(import.meta.url),{workerData:{kind,heroes}});
  return new Promise((resolve,reject)=>{w.once('message',resolve);w.once('error',reject);w.once('exit',c=>{if(c)reject(Error('worker exit '+c));});}).finally(()=>w.terminate());
 }
 async function open(dir,{fault,seed}={}){
  const accounts=createAccounts({dataDir:dir,clock:()=>100000,workerCommitPilot:{fault}}),handles=new Map();
  for(const [i,name] of all.entries()){
   const {token}=await (seed?accounts.register({username:name,password}):accounts.login({username:name,password}));
   const a=accounts.authenticate(token);handles.set(name,a);
   if(!seed)continue;
   if(i<4){
    const row=publicF.roster.find(x=>x.username===name),k=publicF.kill;
    const c={...structuredClone(row.hero),region:k.area.id,x:k.x+(i===2?600:0),y:k.y};
    if(i===0)assert(publicF.acceptQuest(c,'forest_supplies_0'));if(i===1)assert(publicF.acceptQuest(c,'forest_supplies_1'));accounts.putSlot(a,1,c);
   }else{
    accounts.putSlot(a,1,privateF.hero(name));
    if(i===4||i===5)assert.equal(accounts.travelFieldSlot(a,1,privateF.enter,applyFieldProgress,privateF.prepareFieldTravel,privateF.entrance,{now:100000}).ok,true);
   }
  }
  return {accounts,handles};
 }
 const getPrivate=({accounts,handles})=>privateF.privateNames.map(n=>accounts.slots(handles.get(n))[0]);
 const final=(store,world)=>{
  const pub=publicF.inspect(store,world);
  const own=privateF.privateNames.map(n=>{const h=store.handles.get(n);return {hero:store.accounts.slots(h)[0],rows:store.accounts.fieldRewards(h,1)};});
  return {pub,own};
 };
 function mixed(store,publicPlan,privateAccount,b){return store.accounts.workerMixedCommit(publicPlan.rows,publicPlan.world,privateAccount,1,b,applyFieldProgress);}
 async function child(dir,mode){
  const store=await open(dir,{fault:phase=>{if(phase===mode)process.kill(process.pid,'SIGKILL');}});
  // Both workers compute concurrently across real, disjoint authoritative scopes.
  const [event,inside]=await Promise.all([worker('public'),worker('private',getPrivate(store))]);
  const out=publicF.plan(store,false,event),b=inside.b;
  assert.equal(out.rows.length,2);
  writeFileSync(join(dir,'fixture-comparison.json'),JSON.stringify({rows:out.rows.map(({account,slot,receipt})=>({username:account.username,slot,receipt})),world:out.world,b}));
  assert.throws(()=>mixed(store,out,store.handles.get(privateF.privateNames[1]),b),/fenced/);
  assert.throws(()=>mixed(store,out,store.handles.get(publicF.publicNames[0]),b),/fenced/);
  const wrongPublic={...out,rows:[{...out.rows[0],account:store.handles.get(privateF.privateNames[1])},out.rows[1]]};
  assert.throws(()=>mixed(store,wrongPublic,store.handles.get(privateF.privateNames[0]),b),/public/);
  assert(mixed(store,out,store.handles.get(privateF.privateNames[0]),b));assert.equal(mixed(store,out,store.handles.get(privateF.privateNames[0]),b),false);
 }
 if(process.argv[2]==='child')await child(process.argv[3],process.argv[4]);
 else{
  const root=mkdtempSync(join(tmpdir(),'auralis-mixed-combat-')),incidents=[];
  const launch=(dir,mode)=>{
   const p=spawnSync(process.execPath,[new URL(import.meta.url).pathname,'child',dir,mode],{encoding:'utf8',timeout:85000,env:{...process.env,AURALIS_SYNTHETIC_COMPOSED_ID:password}});
   if(mode==='ok')assert.equal(p.status,0,p.stderr||String(p.error));else assert.equal(p.signal,'SIGKILL',p.stderr||String(p.error));
  };
  try{
   const seed=join(root,'seed');mkdirSync(seed);await open(seed,{seed:true});
   const reference=join(root,'ref');cpSync(seed,reference,{recursive:true});
   const store=await open(reference),b=privateF.calculate(getPrivate(store)).b,refWorld=publicF.plan(store,true).world;
   const owner=store.handles.get(privateF.privateNames[0]),hero=structuredClone(store.accounts.slots(owner)[0]);
   hero.x=b.pose.x;hero.y=b.pose.y;
   assert(store.accounts.queueFieldReward(owner,1,b.receipt));
   assert.equal(store.accounts.putFieldSlot(owner,1,{character:hero,revision:1,transaction:'native-private-control'},applyFieldProgress,b.pose,b.receipt.at).revision,2);
   const expected=final(store,refWorld);
   for(const failure of ['ok','before','journal','partial']){
    const dir=join(root,failure);cpSync(seed,dir,{recursive:true});launch(dir,failure);
    const redo=join(dir,'.pending-player-trade.json'),raw=existsSync(redo);
    assert.equal(raw,['journal','partial'].includes(failure));
    let rawMatching=null;
    if(failure==='partial'){
     const records=JSON.parse(readFileSync(redo)).records;
     rawMatching=records.filter(r=>JSON.stringify(r)===JSON.stringify(JSON.parse(readFileSync(join(dir,sha(r.canonical)+'.json'))))).length;
     assert.equal(records.length,3);assert.equal(rawMatching,1);
    }
    const reopened=await open(dir);
    const counts=all.map(n=>reopened.accounts.fieldRewards(reopened.handles.get(n),1).length);
    assert.deepEqual(counts,failure==='before'?[0,0,0,0,0,0,0]:[1,1,0,0,1,0,0]);
    if(failure==='before')launch(dir,'ok');
    const retried=await open(dir),planned=publicF.plan(retried);
    const sent=JSON.parse(readFileSync(join(dir,'fixture-comparison.json')));
    assert.deepEqual(JSON.parse(JSON.stringify({rows:planned.rows.map(({account,slot,receipt})=>({username:account.username,slot,receipt})),world:planned.world,b})),sent);
    assert.equal(mixed(retried,planned,retried.handles.get(privateF.privateNames[0]),b),false);
    assert.throws(()=>mixed(retried,planned,retried.handles.get(privateF.privateNames[0]),{...b,receipt:{...b.receipt,xp:5000}}),/conflicting/);
    assert.deepEqual(final(retried,retried.accounts.workerMixedState().world),expected);
    incidents.push({mode:failure,rawRedo:raw,rawMatching,receiptOwners:counts,parity:true});
   }
   console.log(JSON.stringify({accounts:all.length,concurrentWorkerScopes:2,transactionsPerScenario:1,publicReceipts:2,privateReceipts:1,sharedPublicDrops:refWorld.rows.length,privateXp:b.receipt.xp,privateGold:b.receipt.gold,incidents,parity:true},null,2));
  }finally{rmSync(root,{recursive:true,force:true});}
 }
}
