import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {accountReceiptEvidence,lookupOnlyWithProof} from './exact-receipt-evidence.mjs';
import {validateRecovery,hash,receiptSetHash} from './recovery-proof.mjs';

const root=resolve(process.env.LAN57_EXACT_ROOT??'exact');
const moduleAt=rel=>pathToFileURL(join(root,rel)).href;
const {createAccounts}=await import(moduleAt('server/accounts.mjs'));
const {createCharacter}=await import(moduleAt('game/js/characters/Character.js'));
const {applyFieldProgress}=await import(moduleAt('game/js/systems/fieldProgress.js'));
const {enterDungeon}=await import(moduleAt('game/js/dungeons/dungeonSystem.js'));
const {GROUND_LOOT_LIFETIME_MS:TTL}=await import(moduleAt('game/js/loot/groundLoot.js'));
const NOW=1780000000000, PASSWORD='synthetic-recovery-unit-only';
const position={x:900,y:2400,area:'forest',channelId:'CH-1'};
const ordinary={
 id:'ordinary-recovery-one',at:NOW,region:'forest',x:position.x,y:position.y,monster:'fixture-wolf',type:'forestWolf',
 xp:27,gold:19,channelId:'CH-1',drops:[{id:'ironSword',rarity:'common',quantity:1}],
};
const itemCount=(h,id)=>h.inventory.filter(x=>x.id===id).reduce((n,x)=>n+(x.quantity??1),0);
const credentials=i=>({username:'RecoveryUser'+i,password:PASSWORD});
async function auth(acc,i){
 const {token}=await acc.login(credentials(i));
 return acc.authenticate(token);
}
async function initialize(t,count=1,dungeon=false){
 const dir=await mkdtemp(join(tmpdir(),'auralis-receipt-boundary-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const acc=createAccounts({dataDir:dir,clock:()=>NOW});
 const a=[],characters=[];let visit,content;
 for(let i=0;i<count;i++){
  const {token}=await acc.register(credentials(i));
  a.push(acc.authenticate(token));
  const hero=createCharacter({name:'RecoveryHero'+i,classId:'warrior',level:10,gold:100,region:'forest',x:position.x,y:position.y});
  if(dungeon){
   const b=enterDungeon(hero,'dungeon1','easy',NOW);
   assert.equal(b.ok,true);
   Object.assign(hero,b.destination);
   visit??=hero.dungeonSession.visitId;hero.dungeonSession.visitId=visit;content=b.content;
  }
  characters.push(hero);
  acc.putSlot(a[i],1,{...hero,version:3});
 }
 return {dir,acc,a,characters,visit,content};
}
const reopen=(dir,now=NOW)=>createAccounts({dataDir:dir,clock:()=>now});
function apply(acc,a,transaction,now=NOW,extra={},pose=position){
 const {character,revision}=acc.presenceSlot(a,1);
 return acc.putFieldSlot(a,1,{character,revision,transaction,...extra},applyFieldProgress,pose,now);
}
function storedProof(acc,a,wanted,alter=(x)=>x){
 const snapshot=acc.presenceSlot(a,1);
 const lane={account:acc.sessionAccountKey(a),character:snapshot.character.name,slot:1,revision:snapshot.revision,channel:'CH-1'};
 const key=JSON.stringify([lane.account,lane.slot]);
 const raw=JSON.stringify(wanted);
 const proof=accountReceiptEvidence(new Map([[key,lane]]),l=>alter({
  ...l,journalSettled:!acc.hasPendingChannelJournal(),receipts:acc.fieldRewards(a,l.slot),
 }));
 const lookup=lookupOnlyWithProof(proof,new Map([[JSON.stringify([key,wanted.id]),raw]]));
 const expected={channel:'CH-1',epoch:7,schema:1,build:hash('sanitized-LAN57')};
 const pendingReceipts=[{account:key,id:wanted.id,payload:raw}];
 const sample={...expected,seq:4,bytes:'{}',pendingReceipts},head=hash('trusted-history');
 const result=validateRecovery({expected,snapshot:sample,anchor:{...expected,seq:4,head,worldHash:hash(sample.bytes),
  pendingReceiptsHash:receiptSetHash(pendingReceipts)},entries:[],end:{...expected,seq:4,head},lookupReceipt:lookup});
 return {result,status:lookup(key,wanted.id).state};
}

test('Exact LAN57: durable pending award after restart, one grant and one item pickup',async t=>{
 const {dir,acc,a,characters}=await initialize(t);
 assert.equal(acc.queueFieldReward(a[0],1,ordinary,{durable:true}),true);
 let service=reopen(dir),account=await auth(service,0);
 assert.equal(service.pendingFieldRewards(account,1).length,1);
 assert.deepEqual(storedProof(service,account,ordinary),{result:{ok:true,through:4,pending:[]},status:'committed'});
 const old=service.presenceSlot(account,1),rid='field-'+ordinary.id+'-0',operation='settle-reward-001';
 const saved={character:old.character,revision:old.revision,transaction:operation,lootId:rid};
 const first=service.putFieldSlot(account,1,saved,applyFieldProgress,position,NOW);
 assert.equal(first.pickup.ok,true);
 service=reopen(dir);account=await auth(service,0);
 assert.deepEqual(service.putFieldSlot(account,1,saved,()=>assert.fail('stale replay paid again'),position,NOW),first);
 const hero=service.presenceSlot(account,1).character;
 assert.equal(hero.gold,characters[0].gold+ordinary.gold);
 assert.equal(hero.xp,characters[0].xp+ordinary.xp);
 assert.equal(itemCount(hero,'ironSword'),1);
 assert.deepEqual(service.fieldDrops(account,1,position,NOW),[]);
 assert.deepEqual(storedProof(service,account,ordinary),{result:{ok:true,through:4,pending:[]},status:'committed'});
});

test('Exact LAN57: pruned old row is unknown, not evidence that payout is absent',async t=>{
 const {dir,acc,a}=await initialize(t);
 assert.equal(acc.queueFieldReward(a[0],1,ordinary,{durable:true}),true);
 const paid=apply(acc,a[0],'old-pay');
 assert.equal(paid.ok,true);
 const late=NOW+2*TTL+1;
 assert.equal(acc.queueFieldReward(a[0],1,{...ordinary,id:'new-unrelated',at:late,xp:0,gold:0,drops:[]},{durable:true}),true);
 const service=reopen(dir,late),account=await auth(service,0);
 assert.deepEqual(service.fieldRewards(account,1).map(r=>r.id),['new-unrelated']);
 assert.equal(service.presenceSlot(account,1).character.gold,119);
 assert.deepEqual(storedProof(service,account,ordinary),{result:{ok:false,reason:'receipt-conflict'},status:'unknown'});
});

test('Exact LAN57: payload change, duplicate row, changed revision or unsettled transaction all block',async t=>{
 const {acc,a}=await initialize(t);
 assert.equal(acc.queueFieldReward(a[0],1,ordinary,{durable:true}),true);
 for(const output of [
  storedProof(acc,a[0],{...ordinary,gold:200}),
  storedProof(acc,a[0],ordinary,x=>({...x,receipts:[...x.receipts,...x.receipts]})),
  storedProof(acc,a[0],ordinary,x=>({...x,journalSettled:false})),
  storedProof(acc,a[0],ordinary,x=>({...x,revision:x.revision+1}))
 ])assert.equal(output.result.ok,false);
});

const crashFixture=String.raw`
const {createAccounts}=await import(process.env.LAB_MODULE);
const {dir,password,award}=JSON.parse(process.env.LAB_ARGUMENT);
const acc=createAccounts({dataDir:dir,clock:()=>award.at});
const inputs=[];
for(let i=0;i<2;i++){
 const {token}=await acc.login({username:'RecoveryUser'+i,password});
 inputs.push({account:acc.authenticate(token),slot:1,reward:award});
}
if(!acc.commitChannelDungeonRewards(inputs))throw Error('Did not queue new dungeon payout');
`;
const accountFile=i=>createHash('sha256').update(credentials(i).username.toLowerCase()).digest('hex')+'.json';
test('Exact LAN57 two-recipient dungeon journal: four process death boundaries', {skip:process.platform!=='linux'},async t=>{
 const source=await readFile(join(root,'server/accounts.mjs'),'utf8'),after='renameSync(temp,target)';
 assert.equal(source.split(after).length,2);
 const death=(when)=>"if(process.env.LAB_DEATH_WHEN==='"+when+"'&&process.env.LAB_DEATH_TARGET&&target.endsWith('/'+process.env.LAB_DEATH_TARGET))process.kill(process.pid,'SIGKILL');";
 const modified=source.replace(after,death('before')+after+';'+death('after'));
 const file=join(root,'server','accounts-restart-proof-lab-'+randomUUID()+'.mjs');
 await writeFile(file,modified,{flag:'wx',mode:0o600});t.after(()=>rm(file,{force:true}));
 const journal='.pending-player-trade.json';
 for(const [when,target,label] of [['before',journal,'before journal rename'],['after',journal,'after journal rename'],
  ['after',accountFile(0),'after first record rename'],['after',accountFile(1),'after second record rename']])await t.test(label,async sub=>{
  const {dir,visit,content,characters}=await initialize(sub,2,true);
  const spawn=content.camps[0].spawns[0];
  const award={id:'native-dungeon-recovery-one',at:NOW,region:content.id,monster:spawn.id,type:spawn.type,
   encounter:'dungeon',nativeDungeonKill:true,instanceVisit:visit,channelId:'CH-1',xp:13,gold:11,drops:[],x:characters[0].x,y:characters[0].y};
  const child=spawnSync(process.execPath,['--input-type=module','-e',crashFixture],{encoding:'utf8',timeout:15000,
   env:{PATH:process.env.PATH,LAB_MODULE:pathToFileURL(file).href,LAB_DEATH_TARGET:target,LAB_DEATH_WHEN:when,LAB_ARGUMENT:JSON.stringify({dir,password:PASSWORD,award})}});
  assert.equal(child.signal,'SIGKILL',child.stderr||String(child.error));
  if(when==='before'){
   await assert.rejects(access(join(dir,journal)),e=>e.code==='ENOENT');
   const fresh=reopen(dir);
   for(let i=0;i<2;i++){
    const actor=await auth(fresh,i),h=fresh.presenceSlot(actor,1).character;
    assert.deepEqual(fresh.pendingFieldRewards(actor,1),[]);
    assert.equal(h.xp,characters[i].xp);
    assert.equal(h.gold,characters[i].gold);
    assert.equal(storedProof(fresh,actor,award).status,'unknown');
   }
   return;
  }
  await access(join(dir,journal));
  let service=reopen(dir);let agents=await Promise.all([0,1].map(i=>auth(service,i)));
  await assert.rejects(access(join(dir,'.pending-player-trade.json')),e=>e.code==='ENOENT');
  const batch=agents.map(account=>({account,slot:1,reward:award}));
  assert.equal(service.commitChannelDungeonRewards(batch),false);
  for(const [i,account] of agents.entries()){
   assert.equal(service.pendingFieldRewards(account,1).length,1);
   const p={...position,area:content.id,instanceVisit:visit,x:characters[i].x,y:characters[i].y};
   assert.equal(apply(service,account,'dungeon-'+i,NOW,{},p).ok,true);
  }
  service=reopen(dir);agents=await Promise.all([0,1].map(i=>auth(service,i)));
  for(const [i,account] of agents.entries()){
   const h=service.presenceSlot(account,1).character;
   assert.equal(h.gold,characters[i].gold+award.gold);
   assert.equal(h.xp,characters[i].xp+award.xp);
   assert.equal(h.worldState?.monsters?.[content.id+':'+spawn.id]?.hp,0);
   assert.deepEqual(storedProof(service,account,award),{result:{ok:true,through:4,pending:[]},status:'committed'});
  }
 });
});

test('Exact LAN57: shared pickup account rename and in-memory consume are different cuts',async t=>{
 const {dir,acc,a}=await initialize(t);
 const {createSharedFieldLoot}=await import(moduleAt('server/sharedFieldLoot.mjs'));
 const world=createSharedFieldLoot({clock:()=>NOW});
 const shared={...ordinary,id:'shared-cut',xp:0,gold:0};
 const [drop]=world.publish(shared,a[0],1,{area:{id:'forest',channelId:'CH-1'}});
 assert.ok(drop);
 const pose={...position,x:drop.x,y:drop.y};
 let consumeCalls=0;
 const boundaryOnly={
  claim(...args){
   const claim=world.claim(...args);
   assert.ok(claim.drop);
   return {...claim,consume(){consumeCalls++;throw Error('lab: interrupted after account write');}};
  },
 };
 const live=acc.presenceSlot(a[0],1);
 assert.throws(()=>acc.putFieldSlot(a[0],1,
  {character:live.character,revision:live.revision,transaction:'shared-pickup-cut',lootId:drop.id},
  applyFieldProgress,pose,NOW,null,null,boundaryOnly),/lab: interrupted after account write/);
 assert.equal(consumeCalls,1);
 assert.equal(world.view(a[0],1,pose,NOW).filter(v=>v.id===drop.id).length,1);
 // The shadow experiment reads the persisted side only. Never serve or try to
 // pick up the intentionally unconsumed stale row.
 let service=reopen(dir),account=await auth(service,0);
 assert.equal(itemCount(service.presenceSlot(account,1).character,'ironSword'),1);
 const preserved=JSON.parse(await readFile(join(dir,accountFile(0)),'utf8'));
 assert.equal(preserved.fieldWrites[0].result.pickup.drop.id,drop.id);
 assert.equal(apply(service,account,'different-save').ok,true);
 service=reopen(dir);account=await auth(service,0);
 assert.equal(itemCount(service.presenceSlot(account,1).character,'ironSword'),1);
 const later=JSON.parse(await readFile(join(dir,accountFile(0)),'utf8'));
 assert.equal(later.fieldWrites[0].transaction,'different-save');
 assert.equal(later.fieldWrites[0].result.pickup,null);
 // Last-save replay evidence can't certify earlier pickups on its own.
});
