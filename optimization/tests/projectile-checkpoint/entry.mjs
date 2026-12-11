import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,renameSync,openSync,fsyncSync,closeSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';
if(process.env.AURALIS_PROJECTILE_CHECKPOINT_TEST!=='1')throw Error('disabled unless fixture flag enabled');
const {build,digest}=await import('./runtime.mjs');
function read(path){
 const r=JSON.parse(readFileSync(path,'utf8'));assert.equal(r.hash,digest(r.body),'checksum mismatch');
 return r.body;
}
function suffix(runtime){
 const trace=[100450,100500,100600,100800].map(t=>runtime.step(t));
 return {trace,combat:runtime.combat};
}
if(!isMainThread){
 const c=read(workerData.path),s=build(c,{changedLife:workerData.mode==='respawn-before-restore'});
 assert.equal(s.events.length,0,'restoring closure must not enqueue a new launch or replay attack');
 assert.throws(()=>s.restoreAgain(),/already restored/);
 if(workerData.mode==='respawn-midflight')s.target.life++;
 const out=suffix(s);
 if(workerData.mode==='good')assert.throws(()=>s.restoreAgain(),/already restored/);
 parentPort.postMessage(out);
}else{
 function fresh(path,mode){
  const w=new Worker(new URL(import.meta.url),{workerData:{path,mode}});
  return new Promise((resolve,reject)=>{w.once('message',resolve);w.once('error',reject);w.once('exit',c=>{if(c)reject(Error('worker exit '+c));});}).finally(()=>w.terminate());
 }
 function atomic(path,dir,c){
  const tmp=join(dir,'pending.json');
  writeFileSync(tmp,JSON.stringify({body:c,hash:digest(c)}),{flag:'wx',flush:true,mode:0o600});renameSync(tmp,path);
  const fd=openSync(dir,'r');try{fsyncSync(fd);}finally{closeSync(fd);}
 }
 const ref=build();ref.launch();assert.equal(ref.events.filter(x=>x.type==='projectile').length,1);
 assert.equal(ref.step(100400).shots.length,1);const c=ref.checkpoint();assert(c.shot.targetId);
 const expected=suffix(ref);assert.equal(expected.combat.length,1);assert.equal(expected.combat[0].at,100500);
 assert(expected.combat[0].damage>0);
 const d=mkdtempSync(join(tmpdir(),'auralis-projectile-checkpoint-'));
 try{
  const path=join(d,'checkpoint.json');
  atomic(path,d,c);const actual=await fresh(path,'good');assert.deepEqual(actual,expected);
  await assert.rejects(fresh(path,'respawn-before-restore'),/stale target life/);
  const stale=await fresh(path,'respawn-midflight');assert.deepEqual(stale.combat,[]);assert(stale.trace.every(x=>x.shots.length===0&&x.hp===c.enemy.hp));
  for(const [key,value] of [['account','other'],['slot',2],['visit','999-stale'],['region','north']]){
   const wrong=structuredClone(c);wrong.context[key]=value;atomic(path,d,wrong);await assert.rejects(fresh(path,'good'),/deep-equal/);
  }
  const bad=structuredClone(c);bad.shot.speed*=2;atomic(path,d,bad);await assert.rejects(fresh(path,'good'),/unsupported projectile/);
  const edited=structuredClone(c);delete edited.roll;writeFileSync(path,JSON.stringify({body:edited,hash:digest(c)}));await assert.rejects(fresh(path,'good'),/checksum mismatch/);
  console.log(JSON.stringify({version:1,checkpointTime:c.time,bytes:Buffer.byteLength(JSON.stringify(c)),replayedOriginalCommand:false,
   semantic:['account','slot','visit','region','target id/life','native projectile spec','saved numeric roll','last stepped time','RNG continuation'],
   shot:{target:c.enemy.id,life:c.enemy.life,landedAt:actual.combat[0].at,damage:actual.combat[0].damage,hits:actual.combat.length},
   staleBeforeRestoreRejected:true,staleMidflightDropped:true,duplicateRestoreRejected:true,exactProjectedParity:true},null,2));
 }finally{rmSync(d,{recursive:true,force:true});}
}
