import {Worker,isMainThread,parentPort,workerData,MessageChannel,receiveMessageOnPort} from 'node:worker_threads';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
if(process.env.AURALIS_PVP_TWO_AREA_TEST!=='1')throw Error('disabled by default');
const source=process.env.AURALIS_FIXTURE_SOURCE;
if(!source)throw Error('Provide the isolated approved test source path');
const base=pathToFileURL(resolve(source)+sep),load=p=>import(new URL(p,base));
const [{createAccounts},{createFieldPvp},{createPresence},{createFieldCombat},{createCharacter},{getRegionContent},{fieldWalkable},{fieldSettlementSafe},{applyFieldProgress}]=await Promise.all([
 load('server/accounts.mjs'),load('server/fieldPvp.mjs'),load('server/presence.mjs'),load('server/fieldCombat.mjs'),load('game/js/characters/Character.js'),
 load('game/js/world/regionContent.js'),load('server/fieldNavigation.mjs'),load('server/fieldPkGuards.mjs'),load('game/js/systems/fieldProgress.js')
]);
const pw=randomBytes(24).toString('hex'),t0=1700000000000;
const regions=['forest','north'];
const players=region=>Array.from({length:2},(_,i)=>({username:'pvp'+region+i}));
const receipt=(region,seq,i)=>'dual-pvp:'+region+':'+seq+':'+i;
function current(accountApi,a){const h=structuredClone(accountApi.slots(a)[0]);applyFieldProgress(h,accountApi.pendingFieldRewards(a,1));return h;}
if(!isMainThread){
 const {region,port,signal}=workerData,flag=new Int32Array(signal),users=players(region);
 function call(kind,args){
  Atomics.store(flag,0,0);port.postMessage({kind,args});
  assert.notEqual(Atomics.wait(flag,0,0,12000),'timed-out','coordinator RPC timeout');
  const reply=receiveMessageOnPort(port)?.message;
  assert(reply);
  if(reply.error)throw Error(reply.error);
  return reply.result;
 }
 const accounts=Object.fromEntries(['slots','pendingFieldRewards','commitPvpReceipts'].map(k=>[k,(...args)=>call(k,args)]));
 let seq=1,id=0,t=t0;
 const world=createPresence({now:()=>t,authority:true}),field=createFieldCombat({now:()=>t,random:()=>.99,authoredBasics:true});
 const pvp=createFieldPvp({accounts,world,field,now:()=>t,random:()=>.99,uuid:()=>receipt(region,seq,++id)});
 const refresh=i=>{
  const a=users[i],h=current(accounts,a),visit='1000-'+i;
  world.input(a,1,h,{}, {area:region,visit,seq,x:h.x,y:h.y,screenFacing:0});
  return world.pose(a,1,visit);
 };
 parentPort.on('message',({kind,step=1,targetId})=>{
  try{
   seq=step;id=0;t=t0+step*2000;
   const source=refresh(0),target=refresh(1);
   const payload=kind==='ids'?{source:source.id,target:target.id}:pvp.handle(users[0],1,current(accounts,users[0]),source,{toggle:true,attack:{seq,id:targetId??target.id}},true).attack;
   parentPort.postMessage({payload});
  }catch(e){parentPort.postMessage({error:e.stack});}
 });
}else{
 const temp=mkdtempSync(join(tmpdir(),'auralis-two-pvp-'));
 const live=new Map(),notes=[],allWorkers=[];
 function registerWorker(region,epoch,{interruptAfterCommit=false}={}){
  const ch=new MessageChannel(),signal=new SharedArrayBuffer(4),flag=new Int32Array(signal);
  const w=new Worker(new URL(import.meta.url),{workerData:{region,port:ch.port2,signal},transferList:[ch.port2]});
  allWorkers.push(w);let waiting=null,commits=0,stopped=false;
  const entry={epoch,region,stop:()=>w.terminate(),go:m=>{
   if(live.get(region)!==entry)return Promise.resolve({reason:'stale_worker'});
   return new Promise((resolve,reject)=>{assert(!waiting);waiting={resolve,reject,step:m.step??1};w.postMessage(m);});
  }};
  live.set(region,entry);
  function close(){if(live.get(region)===entry)live.delete(region);ch.port1.close();}
  w.on('message',m=>{const p=waiting;waiting=null;if(m.error)p.reject(Error(m.error));else p.resolve(m.payload);});
  w.on('error',e=>{waiting?.reject(e);close();});
  w.on('exit',()=>{if(stopped)waiting?.resolve({reason:'worker_lost_after_commit'});else waiting?.reject(Error('worker exited'));close();});
  ch.port1.on('message',({kind,args})=>{
   const post=(result,error)=>{ch.port1.postMessage({result,error});Atomics.store(flag,0,1);Atomics.notify(flag,0);};
   try{
    if(live.get(region)!==entry)throw Error('stale worker');
    const owned=(token,slot=1)=>{
     if(slot!==1||!players(region).some(a=>a.username===token?.username))throw Error('wrong account owner');
     return handles.get(token.username);
    };
    let result;
    if(kind==='slots')result=accounts.slots(owned(args[0]));
    else if(kind==='pendingFieldRewards')result=accounts.pendingFieldRewards(owned(args[0],args[1]),1);
    else if(kind==='commitPvpReceipts'){
     const [a,s,from,b,j,to]=args,left=owned(a,s),right=owned(b,j);
     assert.deepEqual([a.username,b.username],players(region).map(x=>x.username));
     assert.equal(from.region,region);assert.equal(to.region,region);
     assert.equal(from.id,receipt(region,waiting.step,1));
     assert.equal(to.id,receipt(region,waiting.step,2));
     const has=(actor,id)=>accounts.fieldRewards(actor,1).some(r=>r.id===id);
     const existing=has(left,from.id);
     assert.equal(has(right,to.id),existing);
     if(existing){notes.push({region,epoch,kind:'duplicate-commit-ack'});return post(true);}
     result=accounts.commitPvpReceipts(left,1,from,right,1,to);
     assert(result);commits++;notes.push({region,epoch,kind:'commit',amount:to.pvp.damage});
     if(interruptAfterCommit){assert.equal(commits,1);stopped=true;void w.terminate();return;}
    }else throw Error('unsupported worker request');
    post(result);
   }catch(e){post(null,e.stack);}
  });
  return entry;
 }
 let accounts,handles;
 async function open(seed){
  accounts=createAccounts({dataDir:temp,clock:()=>t0});
  handles=new Map();
  for(const region of regions){
   const area=getRegionContent(region),p=area.bosses.filter(b=>b.bossType==='world').find(p=>[0,30].every(dx=>fieldWalkable(area,p.x+dx,p.y,16)&&!fieldSettlementSafe(area,{x:p.x+dx,y:p.y})));
   assert(p);
   for(const [i,{username}] of players(region).entries()){
    const args={username,password:pw},handle=accounts.authenticate((await (seed?accounts.register(args):accounts.login(args))).token);
    if(seed){
     const hero=createCharacter({name:username,classId:'warrior',level:40,region,x:p.x+30*i,y:p.y,equipment:{weapon:{id:'weapon_warrior_2',rarity:'common'}}});
     if(i)hero.hp=1;
     accounts.putSlot(handle,1,hero);
    }
    handles.set(username,handle);
   }
  }
 }
 const view=region=>players(region).map(({username})=>{const h=handles.get(username),hero=current(accounts,h);return {hp:hero.hp,pk:hero.pkRating,rewards:accounts.fieldRewards(h,1)};});
 try{
  await open(true);
  const forest=registerWorker('forest',1,{interruptAfterCommit:true}),north=registerWorker('north',1);
  const [a,b]=await Promise.all([forest.go({kind:'ids'}),north.go({kind:'ids'})]);
  assert.notEqual(a.target,b.target);
  const cross=await Promise.all([forest.go({kind:'attack',step:2,targetId:b.target}),north.go({kind:'attack',step:2,targetId:a.target})]);
  assert.deepEqual(cross.map(x=>x.reason),['out_of_reach','out_of_reach']);
  assert.deepEqual(regions.map(r=>view(r).map(x=>x.rewards.length)),[[0,0],[0,0]]);
  const [lost,killed]=await Promise.all([forest.go({kind:'attack',step:3}),north.go({kind:'attack',step:3})]);
  assert.equal(lost.reason,'worker_lost_after_commit');assert.equal(killed.killed,true);
  const expected=regions.map(view);
  for(const pair of expected)assert.deepEqual(pair.map(p=>[p.pk,p.rewards.length]),[[-2345,1],[0,1]]);
  assert.ok(expected.every(pair=>pair[1].hp===0));
  const recovered=registerWorker('forest',2);
  assert.equal((await forest.go({kind:'attack',step:3})).reason,'stale_worker');
  // Replaying the same command against persisted state must not pay again.
  const retry=await recovered.go({kind:'attack',step:3});assert.equal(retry.reason,'out_of_reach');
  // The other area remained live during replacement and still has its native
  // duplicate guard and its committed result, even after forest failed.
  assert.deepEqual(await north.go({kind:'attack',step:3}),killed);
  assert.deepEqual(regions.map(view),expected);
  await Promise.all([recovered.stop(),north.stop()]);
  await open(false);
  assert.deepEqual(regions.map(view),expected);
  console.log(JSON.stringify({crossRejected:cross.map(x=>x.reason),forestFailed:lost.reason,northKill:killed.killed,reopened:regions.map((r,i)=>({region:r,hp:expected[i].map(x=>x.hp),rating:expected[i].map(x=>x.pk),receiptCounts:expected[i].map(x=>x.rewards.length)})),staleWorkerRejected:true,retry:retry.reason,notes},null,2));
 }finally{
  await Promise.all(allWorkers.map(w=>w.terminate()));rmSync(temp,{force:true,recursive:true});
 }
}
