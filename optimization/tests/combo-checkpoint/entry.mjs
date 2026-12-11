import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,renameSync,openSync,fsyncSync,closeSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';
if(process.env.AURALIS_COMBO_CHECKPOINT_TEST!=='1')throw Error('disabled unless fixture flag enabled');
const {build,digest}=await import('./runtime.mjs');
function read(path){
 const r=JSON.parse(readFileSync(path,'utf8'));assert.equal(r.hash,digest(r.body),'checksum mismatch');
 return r.body;
}
function suffix(runtime,from){
 const past=runtime.combat.length,old=runtime.waves.length;
 const trace=[100100,100160,100200,100320,100420].filter(t=>t>=from).map(t=>runtime.step(t));
 return {trace,combat:runtime.combat.slice(past),waves:runtime.waves.slice(old)};
}
if(!isMainThread){
 const c=read(workerData.path),s=build(c,{changedLife:workerData.mode==='respawn-before-restore'});
 assert.equal(s.events.length,0,'restoring closure must not recast');
 assert.equal(s.combat.length,0,'completed hit must not replay');
 assert.equal(s.actor.mp,c.hero.mp,'restoring must not consume mana');
 assert.throws(()=>s.restoreAgain(),/already restored/);
 if(workerData.mode==='respawn-midcombo')s.target.life++;
 const out=suffix(s,c.time);
 assert.throws(()=>s.restoreAgain(),/already restored/);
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
 const ref=build(),baseMp=ref.actor.mp;ref.launch();assert.equal(ref.combat.length,1);assert(ref.actor.mp<baseMp);
 ref.step(100080);const c=ref.checkpoint();assert.equal(c.cast.completed,1);assert.deepEqual(c.pending,[{n:2,at:100160},{n:3,at:100320}]);
 const expected=suffix(ref,c.time);assert.deepEqual(expected.combat.map(h=>h.at),[100160,100320]);
 const blocked=build();blocked.launch();
 const x=blocked.target.x,y=blocked.target.y,dx=x-blocked.actor.x,dy=y-blocked.actor.y,distance=Math.hypot(dx,dy);
 blocked.target.x+=dx/distance*150;blocked.target.y+=dy/distance*150;
 blocked.step(100160);assert.equal(blocked.combat.length,1);assert.equal(blocked.waves[0].outcome,'new-interruption');
 blocked.target.x=x;blocked.target.y=y;blocked.step(100170);
 const interrupted=blocked.checkpoint();assert.equal(interrupted.cast.interrupted,true);assert.equal(interrupted.cast.completed,2);
 const expectedBlocked=suffix(blocked,interrupted.time);assert.deepEqual(expectedBlocked.combat,[]);
 const d=mkdtempSync(join(tmpdir(),'auralis-combo-checkpoint-'));
 try{
  const path=join(d,'checkpoint.json');
  atomic(path,d,c);const actual=await fresh(path,'good');assert.deepEqual(actual,expected);
  await assert.rejects(fresh(path,'respawn-before-restore'),/stale combo target life/);
  const stale=await fresh(path,'respawn-midcombo');assert.deepEqual(stale.combat,[]);assert(stale.waves.every(w=>w.outcome==='stale-life'));
  atomic(path,d,interrupted);const resumedBlocked=await fresh(path,'good');assert.deepEqual(resumedBlocked,expectedBlocked);
  for(const [key,value] of [['account','other'],['slot',2],['visit','999-stale'],['region','north']]){
   const wrong=structuredClone(c);wrong.context[key]=value;atomic(path,d,wrong);await assert.rejects(fresh(path,'good'),/deep-equal/);
  }
  const bad=structuredClone(c);bad.pending.reverse();atomic(path,d,bad);await assert.rejects(fresh(path,'good'),/deep-equal/);
  const edited=structuredClone(c);edited.cast.interrupted=true;writeFileSync(path,JSON.stringify({body:edited,hash:digest(c)}));await assert.rejects(fresh(path,'good'),/checksum mismatch/);
  console.log(JSON.stringify({version:1,checkpointTime:c.time,bytes:Buffer.byteLength(JSON.stringify(c)),replayedOriginalCommand:false,
   semantic:['account','slot','visit','region','target id/life','native rank/multiplier','interrupted flag','ordered due time and index','RNG continuation'],
   combo:{firstAlreadyExecutedAt:ref.combat[0].at,firstDamage:ref.combat[0].damage,remaining:actual.combat.map(({at,damage})=>({at,damage})),manaSpent:baseMp-c.hero.mp},
   interruption:{checkpoint:interrupted.time,remaining:interrupted.pending,laterHits:resumedBlocked.combat.length,final:resumedBlocked.waves.at(-1).outcome},
   changedLifeRejected:true,changedLifeMidComboSuppressedByFixtureFence:true,duplicateRestoreRejected:true,exactProjectedParity:true},null,2));
 }finally{rmSync(d,{recursive:true,force:true});}
}
