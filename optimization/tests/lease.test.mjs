import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {openTransferCoordinator} from './lease.mjs';
const a='hero1',id='move1',digest='a'.repeat(64);
function create(t){const base=mkdtempSync(join(tmpdir(),'auralis-lease-'));t.after(()=>rmSync(base,{recursive:true,force:true}));return join(base,'owners.json');}
test('source and destination never share authority; blocked moves and repeated commits are fenced',t=>{
 const file=create(t),c=openTransferCoordinator(file);
 assert.ok(c.admit(a,'forest',1).ok);assert.equal(c.begin(a,id,'north',1).row.move.to,'north');
 assert.equal(c.canApply(a,'forest',1),false);assert.equal(c.canApply(a,'north',2),false);
 assert.equal(c.commit(a,id).ok,false);
 assert.equal(c.seal(a,id,'north',1,digest,4).ok,false);
 assert.ok(c.seal(a,id,'forest',1,digest,4).ok);
 assert.equal(c.stage(a,id,'north','b'.repeat(64)).ok,false);
 assert.ok(c.stage(a,id,'north',digest).ok);
 const ack=c.commit(a,id);assert.ok(ack.ok);
 assert.deepEqual(c.commit(a,id).row,ack.row);assert.equal(c.commit(a,id).replayed,true);
 assert.equal(c.begin(a,id,'north',1).replayed,true);
 assert.equal(c.canApply(a,'forest',1),false);assert.equal(c.canApply(a,'north',2),true);
 assert.equal(c.abort(a,id).ok,false);
});
test('a rollback rotates the source fence; old commands cannot resume and destination cannot apply',t=>{
 const c=openTransferCoordinator(create(t));c.admit(a,'forest');c.begin(a,id,'north',1);
 c.seal(a,id,'forest',1,digest,8);c.stage(a,id,'north',digest);
 const ack=c.abort(a,id);assert.ok(ack.ok);assert.equal(ack.row.revision,8);
 assert.equal(c.canApply(a,'forest',1),false);assert.equal(c.canApply(a,'north',2),false);assert.equal(c.canApply(a,'forest',2),true);
 assert.equal(c.commit(a,id).ok,false);
});
for(const fault of ['freeze','seal','stage','commit']){
 test('opening durable journal after SIGKILL following '+fault,t=>{
  const file=create(t);
  const x=spawnSync(process.execPath,['--input-type=module','-e',`
   import {openTransferCoordinator} from '${new URL('./lease.mjs',import.meta.url).href}';
   const [file,fault]=process.argv.slice(1);
   const c=openTransferCoordinator(file,{onDurable:name=>{if(name===fault)process.kill(process.pid,'SIGKILL');}});
   c.admit('hero1','forest',1);c.begin('hero1','move1','north',1);
   c.seal('hero1','move1','forest',1,'a'.repeat(64),6);c.stage('hero1','move1','north','a'.repeat(64));c.commit('hero1','move1');
  `,file,fault]);
  assert.equal(x.signal,'SIGKILL');
  const c=openTransferCoordinator(file);
  assert.equal(c.canApply(a,'forest',1),false);assert.equal(c.canApply(a,'north',2),fault==='commit');
  if(fault!=='commit'){
   assert.ok(c.seal(a,id,'forest',1,digest,6).ok);
   assert.ok(c.stage(a,id,'north',digest).ok);
  }
  assert.ok(c.commit(a,id).ok);assert.equal(c.row(a).revision,6);
  assert.equal(c.canApply(a,'forest',1),false);assert.equal(c.canApply(a,'north',2),true);
 });
}
test('SIGKILL after flushing a temporary commit and before rename leaves the prior fence in force',t=>{
 const file=create(t);
 const x=spawnSync(process.execPath,['--input-type=module','-e',`
  import {openTransferCoordinator} from '${new URL('./lease.mjs',import.meta.url).href}';
  const file=process.argv[1];
  const c=openTransferCoordinator(file,{onBeforePublish:name=>{if(name==='commit')process.kill(process.pid,'SIGKILL');}});
  c.admit('hero1','forest',1);c.begin('hero1','move1','north',1);
  c.seal('hero1','move1','forest',1,'a'.repeat(64),6);c.stage('hero1','move1','north','a'.repeat(64));c.commit('hero1','move1');
 `,file]);
 assert.equal(x.signal,'SIGKILL');
 const c=openTransferCoordinator(file);
 assert.equal(c.canApply(a,'forest',1),false);
 assert.equal(c.canApply(a,'north',2),false);
 assert.equal(c.row(a).move.ready,true);
 assert.ok(c.commit(a,id).ok);assert.equal(c.canApply(a,'north',2),true);
});
