import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root=resolve(process.env.LAN57_EXACT_ROOT??'exact-patched');
const url=p=>pathToFileURL(join(root,p)).href;
const {initialRewardFrontier,rewardFrontierDecision,rewardId,planRewardFrontierSeal,isRewardFrontier,valueDigest,PROOF_WINDOW}=await import(url('server/rewardFrontier.mjs'));
const {createAccounts}=await import(url('server/accounts.mjs'));
const {createCharacter}=await import(url('game/js/characters/Character.js'));
const {applyFieldProgress}=await import(url('game/js/systems/fieldProgress.js'));
const {enterDungeon}=await import(url('game/js/dungeons/dungeonSystem.js'));
const {GROUND_LOOT_LIFETIME_MS:TTL}=await import(url('game/js/loot/groundLoot.js'));
const NOW=1780000000000,CH='CH-1',KEY='.recovery-reward-frontier-'+CH+'.json',JOURNAL='.pending-player-trade.json';
const pw='synthetic-recovery-frontier-only',login=i=>({username:'FrontierOwner'+i,password:pw});
const accountFile=i=>createHash('sha256').update(login(i).username.toLowerCase()).digest('hex')+'.json';
async function signin(a,i){const {token}=await a.login(login(i));return a.authenticate(token);}
const event=(ordinal,epoch=1)=>({channel:CH,epoch,ordinal,id:rewardId(CH,epoch,ordinal)});
const hash=valueDigest(['fixture recipients']);
const store=(dataDir,on=true)=>createAccounts({dataDir,clock:()=>NOW,recoveryRewardLab:on});
async function fixture(t,n=1){
 const dir=await mkdtemp(join(tmpdir(),'auralis-reward-frontier-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const a=store(dir),accounts=[],heroes=[];let visit,content;
 for(let i=0;i<n;i++){
  const {token}=await a.register(login(i));
  const hero=createCharacter({name:'FrontierHero'+i,level:12,gold:100,region:'forest',x:955,y:2445});
  const dungeon=enterDungeon(hero,'dungeon1','easy',NOW);
  assert.equal(dungeon.ok,true);Object.assign(hero,dungeon.destination);
  content=dungeon.content;visit??=hero.dungeonSession.visitId;hero.dungeonSession.visitId=visit;
  accounts.push(a.authenticate(token));heroes.push(hero);a.putSlot(accounts[i],1,{...hero,version:3});
 }
 await writeFile(join(dir,KEY),JSON.stringify(initialRewardFrontier(CH)),{flag:'wx',mode:0o600});
 return {dir,a,accounts,heroes,visit,content};
}
function reward(f,e,{at=NOW,gold=7,xp=9,group=0}={}){
 const m=f.content.camps[0].spawns[group];
 return {id:e.id,at,region:f.content.id,instanceVisit:f.visit,nativeDungeonKill:true,
  encounter:'dungeon',monster:m.id,type:m.type,channelId:CH,x:f.heroes[0].x,y:f.heroes[0].y,gold,xp,drops:[]};
}
const rows=(accounts,r)=>accounts.map(account=>({account,slot:1,reward:r}));
const snapshot=(dir,key)=>readFile(join(dir,key),'utf8').then(JSON.parse);
function credit(a,account,tx,at=NOW){
 const s=a.presenceSlot(account,1),h=s.character;
 return a.putFieldSlot(account,1,{character:h,revision:s.revision,transaction:tx},applyFieldProgress,
  {channelId:CH,area:h.region,instanceVisit:h.dungeonSession.visitId,x:h.x,y:h.y},at);
}

test('dense monotonic frontier: 20,000 intents, finite fingerprints, old replays and holes denied',()=>{
 let s=initialRewardFrontier(CH);
 assert.equal(rewardFrontierDecision(s,event(2),hash).reason,'missing-prior-intent');
 for(let i=1;i<=20000;i++){
  const r=rewardFrontierDecision(s,event(i),hash);
  assert.equal(r.action,'queue-once');s=r.next;
 }
 assert.equal(isRewardFrontier(s),true);
 assert.equal(s.recent.length,PROOF_WINDOW);
 assert.ok(Buffer.byteLength(JSON.stringify(s))<8192);
 assert.equal(rewardFrontierDecision(s,event(1),hash).reason,'retired-ordinal');
 assert.equal(rewardFrontierDecision(s,event(20000),hash).action,'already-queued');
 assert.equal(rewardFrontierDecision(s,event(20000),valueDigest('changed')).reason,'receipt-conflict');
 assert.equal(rewardFrontierDecision(s,event(20000,2),hash).reason,'unopened-epoch');
 assert.equal(rewardFrontierDecision(s,{...event(20001),id:event(1).id},hash).reason,'invalid-intent');
 assert.equal(planRewardFrontierSeal(s,{channel:CH,epoch:1,terminal:20001,nextEpoch:2}).ok,false);
 const sealed=planRewardFrontierSeal(s,{channel:CH,epoch:1,terminal:20000,nextEpoch:2});
 assert.equal(rewardFrontierDecision(sealed.next,event(20000),hash).reason,'closed-epoch');
 assert.equal(rewardFrontierDecision(sealed.next,event(1,2),hash).action,'queue-once');
});

test('Exact AccountStore: same native group queue atomic; old receipt pruned and no repeat after 64-proof rotation',async t=>{
 const f=await fixture(t,2),first=event(1),r=reward(f,first);
 assert.equal(f.a.commitRecoveryDungeonRewardLab(first,rows(f.accounts,r)).action,'queued');
 for(const [i,a] of f.accounts.entries())assert.equal(credit(f.a,a,'first-paid-'+i).ok,true);
 const late=NOW+2*TTL+1;
 assert.equal(f.a.commitRecoveryDungeonRewardLab(event(2),rows(f.accounts,reward(f,event(2),{at:late,gold:0,xp:0,group:1}))).action,'queued');
 assert.equal(f.a.fieldRewards(f.accounts[0],1).some(x=>x.id===first.id),false);
 assert.equal(f.a.commitRecoveryDungeonRewardLab(first,rows([...f.accounts].reverse(),r)).action,'already-queued');
 assert.equal(f.a.commitRecoveryDungeonRewardLab(first,rows(f.accounts,{...r,gold:8})).reason,'receipt-conflict');
 for(let i=3;i<=PROOF_WINDOW+5;i++)assert.equal(f.a.commitRecoveryDungeonRewardLab(event(i),rows(f.accounts,reward(f,event(i),{at:late,gold:0,xp:0,group:1}))).action,'queued');
 const a=store(f.dir),accounts=await Promise.all([0,1].map(i=>signin(a,i)));
 const before=await Promise.all([accountFile(0),accountFile(1),KEY].map(p=>readFile(join(f.dir,p))));
 assert.equal(a.commitRecoveryDungeonRewardLab(first,rows(accounts,r)).reason,'retired-ordinal');
 const after=await Promise.all([accountFile(0),accountFile(1),KEY].map(p=>readFile(join(f.dir,p))));
 assert.deepEqual(after,before);
 for(const h of accounts)assert.equal(a.presenceSlot(h,1).character.gold,107);
 const proof=await snapshot(f.dir,KEY);assert.equal(proof.through,PROOF_WINDOW+5);assert.equal(proof.recent.length,PROOF_WINDOW);
});

test('Exact AccountStore: missing/invalid frontier is never recreated and normal constructor cannot use lab writer',async t=>{
 const f=await fixture(t),first=event(1),r=reward(f,first);
 const normal=store(f.dir,false),plain=await signin(normal,0);
 assert.throws(()=>normal.commitRecoveryDungeonRewardLab(first,rows([plain],r)),/disabled/);
 await rm(join(f.dir,KEY));
 assert.throws(()=>f.a.commitRecoveryDungeonRewardLab(first,rows(f.accounts,r)),/ENOENT/);
 assert.equal(f.a.fieldRewards(f.accounts[0],1).length,0);
 await writeFile(join(f.dir,KEY),' '.repeat(8193));
 assert.throws(()=>f.a.commitRecoveryDungeonRewardLab(first,rows(f.accounts,r)),/Invalid recovery reward frontier file/);
 await assert.rejects(access(join(f.dir,JOURNAL)),e=>e.code==='ENOENT');
});

test('Exact AccountStore: queue cap backpressures at 512, preserves pending rows and frontier',async t=>{
 const f=await fixture(t),late=NOW+2*TTL+1;
 const written=async()=>process.platform==='linux'?Number((await readFile('/proc/self/io','utf8')).match(/^write_bytes:\s*(\d+)/m)?.[1]):null;
 const initialBytes=await written(),start=performance.now(),cpu=process.cpuUsage(),frames=[];
 const initialMemory=process.memoryUsage();let peakHeap=initialMemory.heapUsed,peakRss=initialMemory.rss;
 for(let i=1;i<=512;i++){
  const t0=performance.now();
  const e=event(i);
  assert.equal(f.a.commitRecoveryDungeonRewardLab(e,rows(f.accounts,reward(f,e,{at:late,gold:0,xp:0}))).action,'queued');
  frames.push(performance.now()-t0);
  if(i%16===0){const m=process.memoryUsage();peakHeap=Math.max(peakHeap,m.heapUsed);peakRss=Math.max(peakRss,m.rss);}
 }
 const wallMs=performance.now()-start,{user,system}=process.cpuUsage(cpu);
 const endBytes=await written();frames.sort((a,b)=>a-b);
 const before=await Promise.all([accountFile(0),KEY].map(p=>readFile(join(f.dir,p))));
 const e=event(513);
 assert.deepEqual(f.a.commitRecoveryDungeonRewardLab(e,rows(f.accounts,reward(f,e,{at:late,gold:0,xp:0}))),{ok:false,reason:'reward-queue-cap'});
 const after=await Promise.all([accountFile(0),KEY].map(p=>readFile(join(f.dir,p))));
 assert.deepEqual(after,before);
 assert.equal(f.a.pendingFieldRewards(f.accounts[0],1).length,512);
 assert.equal((await snapshot(f.dir,KEY)).through,512);
 t.diagnostic(JSON.stringify({n:512,wallMs,cpuMs:(user+system)/1000,p50Ms:frames[255],p95Ms:frames[486],maxMs:frames.at(-1),
  processWriteBytes:initialBytes===null||endBytes===null?null:endBytes-initialBytes,accountBytes:before[0].length,frontierBytes:before[1].length,
  peakHeapBytes:peakHeap,peakRssBytes:peakRss}));
 assert.equal(credit(f.a,f.accounts[0],'flush-after-backpressure',late).ok,true);
 const safeLater=late+2*TTL+1;
 assert.equal(f.a.commitRecoveryDungeonRewardLab(e,rows(f.accounts,reward(f,e,{at:safeLater,gold:0,xp:0}))).action,'queued');
 assert.equal(f.a.pendingFieldRewards(f.accounts[0],1).length,1);
 assert.equal((await snapshot(f.dir,KEY)).through,513);
});

const crashScript=String.raw`
const {createAccounts}=await import(process.env.LAB_SOURCE);
const {dir,event,reward,pw}=JSON.parse(process.env.LAB_ARGUMENT);
const a=createAccounts({dataDir:dir,recoveryRewardLab:true});
const rows=[];
for(let i=0;i<2;i++){const {token}=await a.login({username:'FrontierOwner'+i,password:pw});rows.push({account:a.authenticate(token),slot:1,reward});}
a.commitRecoveryDungeonRewardLab(event,rows);
`;
test('Exact v8 reward frontier journal: four hard-death cuts, no repeated payout',{skip:process.platform!=='linux'},async t=>{
 const source=await readFile(join(root,'server/accounts.mjs'),'utf8'),marker='renameSync(temp,target)';
 assert.equal(source.split(marker).length,2);
 const hook=when=>"if(process.env.LAB_WHEN==='"+when+"'&&target.endsWith('/'+process.env.LAB_TARGET))process.kill(process.pid,'SIGKILL');";
 const file=join(root,'server','recovery-frontier-crash-lab-'+randomUUID()+'.mjs');
 await writeFile(file,source.replace(marker,hook('before')+marker+';'+hook('after')),{mode:0o600,flag:'wx'});
 t.after(()=>rm(file,{force:true}));
 for(const [when,target,label] of [['before',JOURNAL,'before durable intent'],
   ['after',JOURNAL,'after durable intent'],['after',accountFile(0),'after first account'],['after',KEY,'after frontier rename']]){
  await t.test(label,async sub=>{
   const f=await fixture(sub,2),e=event(1),r=reward(f,e);
   const child=spawnSync(process.execPath,['--input-type=module','-e',crashScript],{encoding:'utf8',timeout:15000,
    env:{PATH:process.env.PATH,LAB_SOURCE:pathToFileURL(file).href,LAB_TARGET:target,LAB_WHEN:when,LAB_ARGUMENT:JSON.stringify({dir:f.dir,event:e,reward:r,pw})}});
   assert.equal(child.signal,'SIGKILL',child.stderr||String(child.error));
   if(when==='before')await assert.rejects(access(join(f.dir,JOURNAL)),v=>v.code==='ENOENT');
   else {
    await access(join(f.dir,JOURNAL));
    assert.throws(()=>store(f.dir,false),/Invalid recovery reward journal/);
   }
   let a=store(f.dir),accounts=await Promise.all([0,1].map(i=>signin(a,i)));
   await assert.rejects(access(join(f.dir,JOURNAL)),v=>v.code==='ENOENT');
   if(when==='before'){
    for(const i of accounts)assert.equal(a.pendingFieldRewards(i,1).length,0);
    assert.equal(a.commitRecoveryDungeonRewardLab(e,rows(accounts,r)).action,'queued');
   }else assert.equal(a.commitRecoveryDungeonRewardLab(e,rows(accounts,r)).action,'already-queued');
   for(const [i,account] of accounts.entries())assert.equal(credit(a,account,'proof-credit-'+i).ok,true);
   a=store(f.dir);accounts=await Promise.all([0,1].map(i=>signin(a,i)));
   for(const i of accounts){const h=a.presenceSlot(i,1).character;assert.equal(h.gold,107);assert.equal(h.xp,9);}
   assert.equal(a.commitRecoveryDungeonRewardLab(e,rows(accounts,r)).action,'already-queued');
   assert.equal((await snapshot(f.dir,KEY)).through,1);
  });
 }
});

test('Combined exact store: reward journal preserves another saved pickup proof', {skip:process.env.LAN57_COMBINED_PICKUP!=='1'},async t=>{
 const {createSharedFieldLoot}=await import(url('server/sharedFieldLoot.mjs'));
 const {readSharedPickupLabReceipts,inspectSharedPickupRemainder,sharedPickupLabAccountHash}=await import(url('server/channelBridge/recovery/shared-pickup-outbox-lab.mjs'));
 const f=await fixture(t,2),start=()=>createAccounts({dataDir:f.dir,clock:()=>NOW,recoveryRewardLab:true,sharedPickupOutboxLab:true});
 let a=start(),people=await Promise.all([0,1].map(i=>signin(a,i)));
 const epoch='isolated-combined-cut',h=a.presenceSlot(people[0],1).character;
 const world=createSharedFieldLoot({clock:()=>NOW,sharedPickupEpochLab:epoch});
 const loot={id:'combined-ground-drop',at:NOW,region:h.region,x:h.x,y:h.y,instanceVisit:f.visit,
  drops:[{id:'hpPotion',rarity:'common',quantity:5}]};
 const [drop]=world.publish(loot,people[0],1,{privateLoot:true,area:{id:h.region,channelId:CH}});
 const pose={area:h.region,instanceVisit:f.visit,privateArea:true,channelId:CH,x:drop.x,y:drop.y};
 const stamp=world.claim(drop.id,people[0],1,pose,NOW).recovery.stamp;
 const first=event(1),second=event(2),r1=reward(f,first),r2=reward(f,second,{group:1,gold:11,xp:13});
 assert.equal(a.commitRecoveryDungeonRewardLab(first,rows(people,r1)).action,'queued');
 const state=a.presenceSlot(people[0],1);
 const picked=a.putFieldSlot(people[0],1,{character:state.character,revision:state.revision,transaction:'pickup-and-credit',lootIds:[drop.id]},
  applyFieldProgress,pose,NOW,null,null,world);
 assert.equal(picked.pickups[0].remaining,0);
 assert.equal(a.commitRecoveryDungeonRewardLab(second,rows(people,r2)).action,'queued');
 for(const [i,p] of people.entries())credit(a,p,'known-save-'+i);
 a=start();people=await Promise.all([0,1].map(i=>signin(a,i)));
 assert.equal(a.commitRecoveryDungeonRewardLab(first,rows(people,r1)).action,'already-queued');
 assert.equal(a.commitRecoveryDungeonRewardLab(second,rows(people,r2)).action,'already-queued');
 const actor=people[0],canonical=login(0).username.toLowerCase(),accountHash=sharedPickupLabAccountHash(canonical);
 const persisted=await snapshot(f.dir,accountFile(0)),expectedAccounts=[accountHash];
 const received=[{accountHash,receipts:readSharedPickupLabReceipts(persisted)}],cut={id:'integration-cut',channel:CH,epoch,at:NOW};
 assert.equal(persisted.fieldWrites[0].result.pickup,null);
 assert.equal(a.presenceSlot(actor,1).character.gold,118);
 assert.equal(a.presenceSlot(actor,1).character.potions.hp,8);
 assert.deepEqual(inspectSharedPickupRemainder({stamp,initial:5,expectedAccounts,accountRows:received,cut,
  verifyCut:p=>p.stamp===stamp&&p.cut===cut&&p.accountRows===received&&p.expectedAccounts===expectedAccounts}),
  {ok:true,grantCount:1,claimed:5,remaining:0,expired:false,publishAllowed:false});
});

test('Combined exact store: pickup cut followed by another process death during reward recovery',
 {skip:process.env.LAN57_COMBINED_PICKUP!=='1'||process.platform!=='linux'},async t=>{
 const f=await fixture(t,2),{createSharedFieldLoot}=await import(url('server/sharedFieldLoot.mjs'));
 const {readSharedPickupLabReceipts,inspectSharedPickupRemainder,sharedPickupLabAccountHash}=await import(url('server/channelBridge/recovery/shared-pickup-outbox-lab.mjs'));
 const base=f.a.presenceSlot(f.accounts[0],1).character;
 base.potions.hp=98;f.a.putSlot(f.accounts[0],1,base);
 const epoch='isolated-combined-crash',loot={id:'combined-crash-drop',at:NOW,region:base.region,x:base.x,y:base.y,
  instanceVisit:f.visit,drops:[{id:'hpPotion',rarity:'common',quantity:5}]};
 const world=createSharedFieldLoot({clock:()=>NOW,sharedPickupEpochLab:epoch}),area={id:base.region,channelId:CH};
 const [drop]=world.publish(loot,f.accounts[0],1,{privateLoot:true,area});
 const pose={area:base.region,instanceVisit:f.visit,privateArea:true,channelId:CH,x:drop.x,y:drop.y};
 const stamp=world.claim(drop.id,f.accounts[0],1,pose,NOW).recovery.stamp;
 const source=await readFile(join(root,'server/accounts.mjs'),'utf8'),marker='renameSync(temp,target)';
 assert.equal(source.split(marker).length,2);
 const file=join(root,'server','recovery-combined-kill-lab-'+randomUUID()+'.mjs');
 await writeFile(file,source.replace(marker,marker+";if(process.env.LAB_TARGET&&target.endsWith('/'+process.env.LAB_TARGET))process.kill(process.pid,'SIGKILL')"),
  {mode:0o600,flag:'wx'});
 t.after(()=>rm(file,{force:true}));
 const pickupChild=String.raw`
const [acc,lootMod,progress]=await Promise.all([process.env.LAB_SOURCE,process.env.LAB_LOOT,process.env.LAB_PROGRESS].map(u=>import(u)));
const {dir,login,loot,epoch,area,pose,now}=JSON.parse(process.env.LAB_ARGUMENT);
const a=acc.createAccounts({dataDir:dir,clock:()=>now,sharedPickupOutboxLab:true,recoveryRewardLab:true});
const {token}=await a.login(login),person=a.authenticate(token);
const world=lootMod.createSharedFieldLoot({clock:()=>now,sharedPickupEpochLab:epoch});
const [drop]=world.publish(loot,person,1,{privateLoot:true,area});
const h=a.presenceSlot(person,1);
a.putFieldSlot(person,1,{character:h.character,revision:h.revision,transaction:'pickup-cut',lootIds:[drop.id]},
 progress.applyFieldProgress,pose,now,null,null,world);
`;
 function kill(script,target,fields){
  const child=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:15000,
   env:{PATH:process.env.PATH,LAB_SOURCE:pathToFileURL(file).href,LAB_LOOT:url('server/sharedFieldLoot.mjs'),LAB_PROGRESS:url('game/js/systems/fieldProgress.js'),
    LAB_TARGET:target,LAB_ARGUMENT:JSON.stringify(fields)}});
  assert.equal(child.signal,'SIGKILL',child.stderr||String(child.error));
 }
 kill(pickupChild,accountFile(0),{dir:f.dir,login:login(0),loot,epoch,area,pose,now:NOW});
 const firstImage=await snapshot(f.dir,accountFile(0));
 assert.equal(firstImage.slots[0].potions.hp,100);
 assert.equal(world.view(f.accounts[0],1,pose,NOW)[0].item.quantity,5); // frozen pre-claim cut, never republished
 const e=event(1),r=reward(f,e);
 kill(crashScript,KEY,{dir:f.dir,event:e,reward:r,pw});
 await access(join(f.dir,JOURNAL));
 const start=()=>createAccounts({dataDir:f.dir,clock:()=>NOW,recoveryRewardLab:true,sharedPickupOutboxLab:true});
 let a=start(),people=await Promise.all([0,1].map(i=>signin(a,i)));
 assert.equal(a.commitRecoveryDungeonRewardLab(e,rows(people,r)).action,'already-queued');
 for(const [i,p] of people.entries())credit(a,p,'post-crash-'+i);
 a=start();people=await Promise.all([0,1].map(i=>signin(a,i)));
 assert.equal(a.commitRecoveryDungeonRewardLab(e,rows(people,r)).action,'already-queued');
 for(const p of people)assert.equal(a.presenceSlot(p,1).character.gold,107);
 const persisted=await snapshot(f.dir,accountFile(0)),accountHash=sharedPickupLabAccountHash(login(0).username.toLowerCase()),expectedAccounts=[accountHash];
 const received=[{accountHash,receipts:readSharedPickupLabReceipts(persisted)}],cut={id:'repeat-frozen-cut',channel:CH,epoch,at:NOW};
 assert.equal(persisted.slots[0].potions.hp,100);
 assert.deepEqual(inspectSharedPickupRemainder({stamp,initial:5,expectedAccounts,accountRows:received,cut,
  verifyCut:p=>p.stamp===stamp&&p.cut===cut&&p.accountRows===received&&p.expectedAccounts===expectedAccounts}),
  {ok:true,grantCount:1,claimed:2,remaining:3,expired:false,publishAllowed:false});
});
