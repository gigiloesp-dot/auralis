import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compareAndPrepare,fixtureName} from './activation-fs-lab.mjs';

function fixture(t) {
 const dir=mkdtempSync(join(tmpdir(),'auralis-activation-synth-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file=join(dir,fixtureName);
 const channel='CH-2',worldHash='42'.repeat(32);
 const state={format:'auralis-activation-lab-v1',channel,epoch:7,owner:'worker-a',confirmedExitedOwner:'worker-a',phase:'quarantined',revision:5,activeTransfers:0,unsettledReceipts:0,revisions:[['test-account',2]]};
 writeFileSync(file,JSON.stringify(state));
 const expected={channel,worldHash,oldEpoch:7,candidateEpoch:8,previousOwner:'worker-a',candidateOwner:'worker-b',coordinatorRevision:5,through:9,revisions:new Map(state.revisions)};
 const shadow={channel,worldHash,epoch:8,owner:'worker-b',through:9,phase:'isolated'};
 return {file,dir,state,expected,shadow,read:()=>JSON.parse(readFileSync(file,'utf8'))};
}
function forceStop(f,at){
 const mod=new URL('./activation-fs-lab.mjs',import.meta.url).href;
 const args={...f.expected,revisions:[...f.expected.revisions]};
 const r=spawnSync(process.execPath,['--input-type=module','-e',
  'import {compareAndPrepare} from '+JSON.stringify(mod)+'; const ticket='+JSON.stringify(args)+'; ticket.revisions=new Map(ticket.revisions); compareAndPrepare('+JSON.stringify(f.dir)+',ticket,'+JSON.stringify(f.shadow)+',at=>{if(at==='+JSON.stringify(at)+') process.kill(process.pid, "SIGKILL");});'],
 {encoding:'utf8'});
 assert.equal(r.signal,'SIGKILL',r.stderr);
}
const onlyLinux={skip:process.platform!=='linux'};
test('atomically prepares once, without granting new worker authority',onlyLinux,t=>{
 const f=fixture(t);
 assert.deepEqual(compareAndPrepare(f.dir,f.expected,f.shadow),{ok:true,status:'prepared',revision:6});
 const d=f.read();
 assert.equal(d.phase,'prepared');
 assert.equal(d.epoch,7);
 assert.equal(d.owner,'worker-a');
 assert.deepEqual(d.prepared,{epoch:8,owner:'worker-b',through:9,worldHash:f.expected.worldHash});
 assert.equal(compareAndPrepare(f.dir,f.expected,f.shadow).reason,'stale-ticket');
 assert.equal(f.read().revision,6);
});
test('refuses revised, missing and malformed state without replacing it',onlyLinux,t=>{
 const f=fixture(t);
 writeFileSync(f.file,JSON.stringify({...f.state,revision:6}));
 assert.equal(compareAndPrepare(f.dir,f.expected,f.shadow).reason,'stale-ticket');
 writeFileSync(f.file,'not JSON');
 assert.equal(compareAndPrepare(f.dir,f.expected,f.shadow).reason,'unreadable-state');
 assert.equal(readFileSync(f.file,'utf8'),'not JSON');
 rmSync(f.file);
 assert.equal(compareAndPrepare(f.dir,f.expected,f.shadow).reason,'unreadable-state');
 assert.equal(existsSync(f.file),false);
});
test('SIGKILL before replacement leaves old state byte-equivalent; no implicit unlock',onlyLinux,t=>{
 const f=fixture(t);const original=readFileSync(f.file,'utf8');
 forceStop(f,'before-replace');
 assert.equal(readFileSync(f.file,'utf8'),original);
 assert.equal(compareAndPrepare(f.dir,f.expected,f.shadow).reason,'locked');
});
test('SIGKILL after replacement leaves an intact prepared record and no authority change',onlyLinux,t=>{
 const f=fixture(t);
 forceStop(f,'after-replace');
 const state=f.read();
 assert.equal(state.phase,'prepared');
 assert.equal(state.epoch,7);
 assert.equal(state.owner,'worker-a');
 assert.equal(state.prepared.owner,'worker-b');
 assert.equal(compareAndPrepare(f.dir,f.expected,f.shadow).reason,'locked');
});
test('an error after replacement is indeterminate, never success or automatic rollback',onlyLinux,t=>{
 const f=fixture(t);
 const result=compareAndPrepare(f.dir,f.expected,f.shadow,at=>{if(at==='after-replace')throw Error('interrupted');});
 assert.equal(result.reason,'indeterminate-check-durable-state');
 assert.equal(f.read().phase,'prepared');
 assert.equal(f.read().owner,'worker-a');
});
