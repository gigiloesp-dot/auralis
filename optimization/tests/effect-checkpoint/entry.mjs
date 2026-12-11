import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,renameSync,openSync,fsyncSync,closeSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
if(process.env.AURALIS_EFFECT_CHECKPOINT_TEST!=='1')throw Error('disabled unless fixture flag enabled');
const {simulation}=await import('./runtime.mjs');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const cut=20,finish=60;
const marks={2:['basic-assassin'],3:['basic-archer'],8:['quick'],16:['venom']};
function read(path){
 const r=JSON.parse(readFileSync(path,'utf8'));assert.equal(r.hash,digest(r.body),'checksum mismatch');
 assert.equal(r.body.tick,cut);return r.body;
}
function suffix(sim){
 const output=[];
 for(let seq=cut+1;seq<=finish;seq++){
  const t=sim.step({seq,marks:[]}).trace,[actor]=t.state;
  output.push({seq,hp:actor.targetHp,poison:actor.poison?{...actor.poison}:null,damage:actor.hits.filter(x=>x.at===100000+seq*100).map(x=>x.amount),
    heroHp:actor.hp,heroMp:actor.mp});
 }
 return output;
}
if(!isMainThread){
 const c=read(workerData.path);
 parentPort.postMessage(suffix(simulation(c.hero,c.tick,c)));
}else{
 function fresh(path){
  const w=new Worker(new URL(import.meta.url),{workerData:{path}});
  return new Promise((resolve,reject)=>{w.once('message',resolve);w.once('error',reject);w.once('exit',c=>{if(c)reject(Error('worker exit '+c));});}).finally(()=>w.terminate());
 }
 function atomic(path,dir,c){
  const tmp=join(dir,'pending.json');
  writeFileSync(tmp,JSON.stringify({body:c,hash:digest(c)}),{flag:'wx',flush:true,mode:0o600});renameSync(tmp,path);
  const fd=openSync(dir,'r');try{fsyncSync(fd);}finally{closeSync(fd);}
 }
 const raw=simulation();
 for(let seq=1;seq<=cut;seq++)raw.step({seq,marks:marks[seq]??[]});
 const c=JSON.parse(JSON.stringify(raw.captureEffect()));
 assert.equal(c.tick,20);assert(c.targets[0].poison?.ticks===4);
 const orig=suffix(raw);
 const dir=mkdtempSync(join(tmpdir(),'auralis-effect-checkpoint-'));
 try{
  const path=join(dir,'checkpoint.json');atomic(path,dir,c);
  const actual=await fresh(path);assert.deepEqual(actual,orig);
  const cold=suffix(simulation(c.hero,c.tick));assert.notDeepEqual(cold,orig);
  const noContributors=structuredClone(c);noContributors.targets[0].contributors=[];
  const poisonOnly=suffix(simulation(noContributors.hero,noContributors.tick,noContributors));
  assert.deepEqual(poisonOnly.filter(x=>x.damage.length>0).map(x=>[x.seq,x.damage]),actual.filter(x=>x.damage.length>0).map(x=>[x.seq,x.damage]));
  assert(actual[5].hp<poisonOnly[5].hp,'native rules restore max HP when first contributor absent');

  const corrupt={...c,scope:{...c.scope,account:'other'}};atomic(path,dir,corrupt);
  await assert.rejects(fresh(path),/deep-equal/);
  const wrongVisit={...c,scope:{...c.scope,visit:'999-stale'}};atomic(path,dir,wrongVisit);
  await assert.rejects(fresh(path),/deep-equal/);
  const wrongLife=structuredClone(c);wrongLife.targets[0].life++;atomic(path,dir,wrongLife);
  await assert.rejects(fresh(path),/target\/life mismatch/);
  const badOwner=structuredClone(c);badOwner.targets[0].poison.owner='other';atomic(path,dir,badOwner);
  await assert.rejects(fresh(path),/invalid semantic poison/);
  const stale=structuredClone(c);stale.targets[0].poison.next=c.simNow;atomic(path,dir,stale);
  await assert.rejects(fresh(path),/invalid semantic poison/);
  writeFileSync(path,JSON.stringify({body:c,hash:'changed'}));await assert.rejects(fresh(path),/checksum mismatch/);
  const hits=actual.filter(x=>x.damage.length>0).map(x=>[x.seq,x.damage[0]]);
  assert.deepEqual(hits,[[26,27],[36,27],[46,27]]);
  assert.equal(actual.find(x=>x.seq===56).poison,null);
  console.log(JSON.stringify({version:1,cut,storedBytes:Buffer.byteLength(JSON.stringify(c)),replayedPrefixInRestoredWorker:false,
   semanticContextChecks:['scope account','scope visit','target life','poison owner','poison next','checkpoint checksum'],poison:{hits,expiry:56,exactActiveState:true},
   poisonOnlyWithoutContributorResetsTargetHp:true,accountOnlyControlLosesPoison:cold.every(x=>x.poison===null),parityNarrowProjection:true},null,2));
 }finally{rmSync(dir,{recursive:true,force:true});}
}
