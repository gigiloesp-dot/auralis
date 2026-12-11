import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createChannelOwnerGate} from './channel-owner-gate.mjs';

const defer=()=>Promise.withResolvers();
const claim=b=>({account:b.accountKey,slot:b.slot,token:b.token,channel:b.channel});
const ok=()=>true;
function enter(g,key='one',channel='CH-1'){
 const a=claim(g.join(key,1,channel).binding);assert.ok(g.activate(a));return a;
}
test('An accepted mutation pins its sole owner even when the lease expires', async()=>{
 let now=1;const g=createChannelOwnerGate({capacity:3,activeMs:10,now:()=>now});
 const a=enter(g),before=defer(),after=defer();let writes=0;
 const running=g.commit(a,async()=>{before.resolve();await after.promise;writes++;return {ok:true};});
 await before.promise;
 now=20;
 assert.equal(g.status().online,0);
 assert.equal(g.join('one',1,'CH-2').reason,'busy');
 assert.equal((await g.commit(a,()=>{writes++;})).reason,'busy');
 assert.equal((await g.transfer(a,{channel:'CH-2',eligible:ok,flush:ok})).reason,'busy');
 assert.equal(g.leave(a),false);
 assert.equal(g.beginDrain('CH-1').ok,true);
 assert.equal(g.finishDrain('CH-1').reason,'busy');
 after.resolve();
 assert.equal((await running).ok,true);
 assert.equal(g.finishDrain('CH-1').ok,true);
 const b=enter(g,'one','CH-2');
 assert.equal((await g.commit(a,()=>{writes++;})).reason,'staleBinding');
 assert.equal((await g.commit(b,()=>({ok:true}))).ok,true);
 assert.equal(writes,1);
});
test('Transfer checks combat/economy again after flush and does not drop the source on failure', async()=>{
 const g=createChannelOwnerGate({capacity:1}),a=enter(g);
 const first=defer(),release=defer();let eligibility=true;
 assert.equal((await g.transfer(a,{channel:'CH-2',eligible:()=> 'trade',flush:()=>assert.fail('transfer in trade wrote storage')})).reason,'trade');
 assert.equal((await g.transfer(a,{channel:'CH-2',eligible:ok,flush:()=>{throw Error('test disk failure')}})).reason,'storage');
 const moving=g.transfer(a,{channel:'CH-2',eligible:()=>eligibility?true:'combat',flush:async()=>{first.resolve();await release.promise;return true;}});
 await first.promise;
 assert.equal((await g.commit(a,()=>assert.fail('overlapping write'))).reason,'busy');
 eligibility=false;release.resolve();
 assert.equal((await moving).reason,'combat');
 assert.ok(g.activate(a));
 let outsider;
 const full=await g.transfer(a,{channel:'CH-2',eligible:ok,flush:()=>{outsider=enter(g,'two','CH-2');return true;}});
 assert.equal(full.reason,'full');
 assert.ok(g.activate(a));
 g.leave(outsider);
 const success=await g.transfer(a,{channel:'CH-2',eligible:ok,flush:ok});
 assert.equal(success.ok,true);
 assert.equal(g.activate(a),null);
 assert.ok(g.activate(claim(success.binding)));
 assert.equal(g.status().online,1);
});
test('Drain stops admission without interrupting existing players',async()=>{
 const g=createChannelOwnerGate({capacity:3}),a=enter(g);
 assert.equal(g.beginDrain('CH-1').ok,true);
 assert.equal(g.status().channels[0].status,'maintenance');
 assert.equal(g.join('other',1,'CH-1').reason,'maintenance');
 assert.equal(g.finishDrain('CH-1').reason,'occupied');
 assert.equal(g.setChannel('CH-1',{maintenance:false}).reason,'draining');
 assert.ok(g.activate(a));
 assert.equal((await g.commit(a,()=>({ok:true}))).ok,true);
 assert.equal(g.leave(a),true);
 assert.equal(g.finishDrain('CH-1').ok,true);
 assert.equal(g.status().channels[0].status,'disabled');
});
test('Actual LAN57 store: shared resources and receipt idempotency cross the ownership handoff', {
 skip:!process.env.AURALIS_CHANNEL_FIXTURE
},async t=>{
 const root=resolve(process.env.AURALIS_CHANNEL_FIXTURE);
 const [{createAccounts},{createCharacter},{applyFieldProgress}]=await Promise.all(
  ['server/accounts.mjs','game/js/characters/Character.js','game/js/systems/fieldProgress.js'].map(name=>import(pathToFileURL(resolve(root,name)))));
 const dataDir=await mkdtemp(join(tmpdir(),'auralis-owner-check-'));t.after(()=>rm(dataDir,{recursive:true,force:true}));
 const input={username:'SyntheticOnly',password:'only synthetic player phrase'};
 let accounts=createAccounts({dataDir}),session=await accounts.register(input);
 let account=accounts.authenticate(session.token);
 const g=createChannelOwnerGate({capacity:2}),first=enter(g),original=createCharacter({name:'Tester',gold:10,inventory:[{id:'potion_hp_1',quantity:2}]});
 accounts.putSlot(account,1,original);
 const now=Date.now();
 const grant={id:'repeat-safe-gold',at:now,region:'forest',xp:15,gold:30,skipQuestKill:true,drops:[]};
 const spend={id:'repeat-safe-skill',at:now,region:'forest',deltaHp:-8,deltaMp:-2,skill:'fixture-skill',cooldownUntil:now+3000,drops:[]};
 const apply=async(_owner)=>({ok:true,queued:[
  accounts.queueFieldReward(account,1,grant),accounts.queueFieldReward(account,1,spend),
 ]});
 assert.deepEqual((await g.commit(first,apply)).queued,[true,true]);
 const change=await g.transfer(first,{channel:'CH-3',eligible:ok,flush:()=>{
  const save=accounts.putFieldSlot(account,1,{character:accounts.slots(account)[0],revision:0,transaction:'transfer-1'},applyFieldProgress);
  assert.equal(save.ok,true);return true;
 }});
 assert.equal(change.ok,true);
 assert.equal((await g.commit(first,apply)).reason,'staleBinding');
 const second=claim(change.binding);assert.ok(g.activate(second));
 assert.deepEqual((await g.commit(second,apply)).queued,[false,false]);
 accounts=createAccounts({dataDir});session=await accounts.login(input);account=accounts.authenticate(session.token);
 const actual=accounts.slots(account)[0];
 assert.equal(actual.gold,40);
 assert.ok(actual.xp>original.xp);
 assert.equal(actual.hp,original.hp-8);
 assert.equal(actual.mp,original.mp-2);
 assert.equal(actual.combatCooldowns['fixture-skill'],spend.cooldownUntil);
 assert.deepEqual(actual.inventory,original.inventory);
 assert.equal(accounts.pendingFieldRewards(account,1).length,0);
});
