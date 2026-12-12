import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,readdirSync,statSync,rmSync,statfsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {atomicSyntheticAnchor,stageName,anchorName,MAX_STAGE_BYTES} from './recovery-journal-stage.lab.mjs';

const old=Buffer.from('{"schema":1,"through":512,"pending":0}\n');
const next=Buffer.from('{"schema":1,"through":600,"pending":0}\n');
const journal=Buffer.from('{"sequence":513,"kind":"synthetic"}\n');
const segment='journal.jsonl';
const lease='writer.lock';
const child=fileURLToPath(import.meta.url);
if(process.argv[2]==='--stage-child'){
 const dir=process.argv[3],stop=process.argv[4];
 try{
  atomicSyntheticAnchor(dir,next,name=>{if(stop===name)process.kill(process.pid,'SIGKILL');});
 }catch(e){if(e.code==='EEXIST')process.exit(41);throw e;}
}else{
 const workloadRoot=resolve(process.env.AURALIS_LAB_EXT4_ROOT??'.');
 const boot=t=>{
  assert.equal(process.platform,'linux');
  assert.equal(statfsSync(workloadRoot).type,0xef53,'Use a private throwaway Linux ext4 workspace');
  const dir=mkdtempSync(join(workloadRoot,'synthetic-stage-loss-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,segment),journal,{flush:true,flag:'wx',mode:0o600});
  writeFileSync(join(dir,anchorName),old,{flush:true,flag:'wx',mode:0o600});
  return dir;
 };
 const run=(dir,phase)=>spawnSync('flock',['--nonblock','--no-fork',join(dir,lease),process.execPath,child,'--stage-child',dir,phase],{timeout:10000});
 test('pre-replace SIGKILL leaves exactly one fixed slot and later writer attempts fail closed',t=>{
  const dir=boot(t);
  const started=run(dir,'before-replace');
  assert.equal(started.error,undefined);
  assert.equal(started.signal,'SIGKILL');
  assert.deepEqual(readFileSync(join(dir,stageName)),next);
  assert.equal(statSync(join(dir,stageName)).size,next.length);
  assert.deepEqual(readFileSync(join(dir,anchorName)),old);
  assert.deepEqual(readFileSync(join(dir,segment)),journal);
  for(let i=0;i<5;i++){
   const attempt=run(dir,'no-kill');
   assert.equal(attempt.error,undefined);
   // Exit 41 means the new lease was acquired and the fixed slot rejected
   // exclusive creation; a blocked flock has combined distinct exit 1.
   assert.equal(attempt.status,41);
   assert.deepEqual(readdirSync(dir).sort(),[stageName,anchorName,segment,lease].sort());
   assert.deepEqual(readFileSync(join(dir,stageName)),next);
   assert.deepEqual(readFileSync(join(dir,anchorName)),old);
   assert.deepEqual(readFileSync(join(dir,segment)),journal);
  }
 });
 test('post-replace SIGKILL leaves no staging slot and never retires the source journal',t=>{
  const dir=boot(t);
  const started=run(dir,'after-replace');
  assert.equal(started.error,undefined);
  assert.equal(started.signal,'SIGKILL');
  assert.deepEqual(readdirSync(dir).sort(),[anchorName,segment,lease].sort());
  assert.deepEqual(readFileSync(join(dir,anchorName)),next);
  assert.deepEqual(readFileSync(join(dir,segment)),journal);
  // This is a process kill, not a power-loss durability claim.
 });
 test('caps oversized staging and removes only its own slot on ordinary pre-replace throw',t=>{
  const dir=boot(t);
  assert.throws(()=>atomicSyntheticAnchor(dir,Buffer.alloc(MAX_STAGE_BYTES+1)),/invalid lab staging body/);
  assert.deepEqual(readdirSync(dir).sort(),[anchorName,segment].sort());
  assert.throws(()=>atomicSyntheticAnchor(dir,next,phase=>{if(phase==='before-replace')throw Error('synthetic ordinary failure');}),/synthetic ordinary failure/);
  assert.deepEqual(readdirSync(dir).sort(),[anchorName,segment].sort());
  assert.deepEqual(readFileSync(join(dir,anchorName)),old);
  assert.deepEqual(readFileSync(join(dir,segment)),journal);
 });
}
