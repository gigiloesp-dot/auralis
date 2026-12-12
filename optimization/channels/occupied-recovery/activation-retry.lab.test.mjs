import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,readdirSync,symlinkSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const module=new URL('./activation-retry.lab.mjs',import.meta.url).href;
const onlyLinux={skip:process.platform!=='linux'||spawnSync('flock',['--version']).status!==0};

function fixture(t) {
 const dir=mkdtempSync(join(tmpdir(),'auralis-retry-synth-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const ticket={tx:'tx-1',channel:'CH-2',previousOwner:'worker-a',candidateOwner:'worker-b',epoch:7,nextEpoch:8,receipt:'award-1',amount:40,account:'fixture-1',accountRevision:2};
 const world={format:'synthetic-recovery-world-v1',channel:'CH-2',phase:'quarantined',epoch:7,owner:'worker-a',confirmedExitedOwner:'worker-a',serving:false};
 const account={format:'synthetic-recovery-account-v1',account:'fixture-1',revision:2,gold:100,receipts:[]};
 const put=(name,data)=>writeFileSync(join(dir,name+'.lab.json'),JSON.stringify(data));
 const get=name=>JSON.parse(readFileSync(join(dir,name+'.lab.json'),'utf8'));
 put('world',world);put('account',account);
 function invoke(stop=null,patch={}){
  const cmd='import {runUnderLease} from '+JSON.stringify(module)+';const input='+JSON.stringify({...ticket,...patch})+';const result=runUnderLease('+JSON.stringify(dir)+',input,stage=>{if(stage==='+JSON.stringify(stop)+')process.kill(process.pid,"SIGKILL");});console.log(JSON.stringify(result));';
  const p=spawnSync('flock',['--exclusive','--no-fork','--timeout','3',join(dir,'lab.lock'),process.execPath,'--input-type=module','-e',cmd],{encoding:'utf8',timeout:6000});
  if(stop!==null){assert.equal(p.signal,'SIGKILL',p.stderr);return;}
  assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);
 }
 function fenced(){
  const w=get('world');assert.equal(w.phase,'quarantined');assert.equal(w.epoch,7);
  assert.equal(w.owner,'worker-a');assert.equal(w.confirmedExitedOwner,'worker-a');
  assert.equal(w.serving,false);
 }
 return {get,put,invoke,fenced,dir};
}
test('real successive crashes across three commit boundaries grant exactly one award and no serving authority',onlyLinux,t=>{
 const f=fixture(t);
 f.invoke('after-intent');f.fenced();
 assert.equal(f.get('world').recovery.stage,'intent');assert.equal(f.get('account').gold,100);
 f.invoke('after-award');f.fenced();
 assert.equal(f.get('world').recovery.stage,'intent');assert.equal(f.get('account').gold,140);
 f.invoke('after-prepared');f.fenced();
 assert.equal(f.get('world').recovery.stage,'prepared');
 assert.deepEqual(f.invoke(),{ok:true,status:'prepared',repeat:true});
 f.fenced();assert.equal(f.get('account').gold,140);assert.equal(f.get('account').receipts.length,1);
});
test('in-flight intent cannot be adopted by a different recovery ID, destination owner or changed reward',onlyLinux,t=>{
 const f=fixture(t);f.invoke('after-intent');
 for(const change of [{tx:'tx-2'},{candidateOwner:'worker-c'},{amount:100}]){
  assert.deepEqual(f.invoke(null,change),{ok:false,reason:'recovery-owned'});
  f.fenced();assert.equal(f.get('account').gold,100);
 }
 assert.deepEqual(f.invoke(),{ok:true,status:'prepared',repeat:false});
 assert.equal(f.get('account').gold,140);
});
test('old process exit must be proved; if durable receipt evidence disappears, do not replay',onlyLinux,t=>{
 const f=fixture(t),world=f.get('world');
 f.put('world',{...world,confirmedExitedOwner:null});
 assert.deepEqual(f.invoke(),{ok:false,reason:'fence'});
 assert.equal(f.get('account').gold,100);
 f.put('world',world);assert.equal(f.invoke().ok,true);
 f.put('account',{...f.get('account'),receipts:[]});
 assert.deepEqual(f.invoke(),{ok:false,reason:'receipt-conflict'});
 f.fenced();assert.equal(f.get('account').gold,140);
});
test('if receipt evidence is missing after award but before prepare, account revision prevents replay',onlyLinux,t=>{
 const f=fixture(t);f.invoke('after-award');
 f.put('account',{...f.get('account'),receipts:[]});
 assert.deepEqual(f.invoke(),{ok:false,reason:'account-revision-drift'});
 assert.equal(f.get('account').gold,140);
 assert.equal(f.get('world').recovery.stage,'intent');f.fenced();
});
test('fixed stage is reused across repeated interrupted leases and consumed only after verification',onlyLinux,t=>{
 const f=fixture(t),stages=()=>readdirSync(f.dir).filter(n=>n.endsWith('.stage'));
 const expectedWorld=['.world.lab.json.stage'],expectedAccount=['.account.lab.json.stage'];
 for(let i=0;i<5;i++){
  f.invoke('staged-intent');f.fenced();
  assert.deepEqual(stages(),expectedWorld);
  assert.equal(f.get('account').gold,100);
  assert.equal(f.get('world').recovery,undefined);
 }
 f.invoke('staged-award');f.fenced();assert.deepEqual(stages(),expectedAccount);
 assert.equal(f.get('world').recovery.stage,'intent');assert.equal(f.get('account').gold,100);
 f.invoke('staged-prepared');f.fenced();assert.deepEqual(stages(),expectedWorld);
 assert.equal(f.get('world').recovery.stage,'intent');assert.equal(f.get('account').gold,140);
 assert.deepEqual(f.invoke(),{ok:true,status:'prepared',repeat:false});
 f.fenced();assert.deepEqual(stages(),[]);
 assert.equal(f.get('account').gold,140);assert.equal(f.get('account').receipts.length,1);
});
test('fixed stage from another transaction or a different byte record is retained',onlyLinux,t=>{
 const f=fixture(t),stage=join(f.dir,'.world.lab.json.stage');
 f.invoke('staged-intent');
 const original=readFileSync(stage);
 assert.deepEqual(f.invoke(null,{tx:'tx-2'}),{ok:false,reason:'unproven-stage'});
 assert.deepEqual(readFileSync(stage),original);
 writeFileSync(stage,Buffer.alloc(original.length,32));
 assert.deepEqual(f.invoke(),{ok:false,reason:'unproven-stage'});
 assert.deepEqual(readFileSync(stage),Buffer.alloc(original.length,32));
 assert.equal(f.get('world').recovery,undefined);assert.equal(f.get('account').gold,100);f.fenced();
});
test('fixed stage symlink is rejected without following or deleting it',onlyLinux,t=>{
 const f=fixture(t),stage=join(f.dir,'.world.lab.json.stage'),other=join(f.dir,'outside-this-stage');
 writeFileSync(other,'keep me');
 symlinkSync(other,stage);
 assert.deepEqual(f.invoke(),{ok:false,reason:'unproven-stage'});
 assert.equal(readFileSync(other,'utf8'),'keep me');assert.equal(lstatSync(stage).isSymbolicLink(),true);
 assert.equal(f.get('world').recovery,undefined);f.fenced();
});
test('post-rename crashes reconcile visible milestones before progressing under a fresh lease',onlyLinux,t=>{
 const f=fixture(t);
 f.invoke('renamed-intent');f.fenced();assert.equal(f.get('world').recovery.stage,'intent');
 assert.equal(f.get('account').gold,100);
 f.invoke('renamed-award');f.fenced();assert.equal(f.get('world').recovery.stage,'intent');
 assert.equal(f.get('account').gold,140);assert.equal(f.get('account').receipts.length,1);
 f.invoke('renamed-prepared');f.fenced();assert.equal(f.get('world').recovery.stage,'prepared');
 // Observing a prepared canonical record is insufficient to return success:
 // the fresh worker must pass the reconciliation call, including directory fsync.
 f.invoke('reconciling-publication');f.fenced();
 f.invoke('reconciled-publication');f.fenced();
 assert.deepEqual(f.invoke(),{ok:true,status:'prepared',repeat:true});
 assert.equal(f.get('account').gold,140);assert.equal(f.get('account').receipts.length,1);
 assert.deepEqual(readdirSync(f.dir).filter(n=>n.endsWith('.stage')),[]);
});
test('post-rename conflicting receipt evidence is refused before reconciliation or retry',onlyLinux,t=>{
 const f=fixture(t);
 f.invoke('renamed-award');
 const old=f.get('account');f.put('account',{...old,receipts:[]});
 assert.deepEqual(f.invoke(),{ok:false,reason:'account-revision-drift'});
 assert.equal(f.get('world').recovery.stage,'intent');
 assert.equal(f.get('account').gold,140);f.fenced();
});
