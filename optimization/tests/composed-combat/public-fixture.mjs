import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {mkdtempSync,mkdirSync,rmSync,existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';import assert from 'node:assert/strict';

const {areaSimulation}=await import('./area.mjs');
const {createAccounts}=await import('./runtime/server/accounts.mjs');
const {createSharedFieldLoot}=await import('./runtime/server/sharedFieldLoot.mjs');
const {createPlayerParty}=await import('../combined-long/server/playerParty.mjs');
const {createPresence}=await import('../combined-long/server/presence.mjs');
const {fieldWalkable}=await import('../combined-long/server/fieldNavigation.mjs');
const {getRegionContent}=await import('../combined-long/game/js/world/regionContent.js');
const {makeFieldReward}=await import('../combined-long/server/fieldRewards.mjs');
const {monsterKillXp}=await import('../combined-long/game/js/systems/progression.js');
const {neededPartyQuestItems,splitPartyQuestLoot}=await import('../combined-long/server/partyQuestLoot.mjs');
const {applyFieldProgress}=await import('../combined-long/game/js/systems/fieldProgress.js');
const {acceptQuest}=await import('../combined-long/game/js/quests/quests.js');
const {authoritativeFieldSnapshot}=await import('../combined-long/server/fieldPositionPolicy.mjs');
const names=[0,1,2,3].map(i=>'test-forest-'+i);const [killer,peer,far,outsider]=names;
const sha=s=>createHash('sha256').update(s).digest('hex');
const source=readFileSync(new URL('../combined-long/server/start.mjs',import.meta.url),'utf8');
const exact=source.slice(source.indexOf('function queueKill('),source.indexOf('const livePose=',source.indexOf('function queueKill(')));
assert(exact.includes('sharedLoot.publish')&&exact.includes('accounts.queueFieldReward'));
const resolver=new Function('adminGameplay','makeFieldReward','world','playerParty','monsterKillXp','splitPartyQuestLoot','neededPartyQuestItems','accounts','sharedLoot', '"use strict"; '+exact+'; return queueKill;');
function simulate(){
 const sim=areaSimulation('forest',0,8),roster=sim.roster.filter(x=>names.includes(x.username));sim.step(1);
 const event=sim.step(2).kills.find(x=>x[1]===killer)?.[2];
 assert.equal(event?.kind?.loot,'wolf');return {roster,event};
}
 const native=simulate(); const computed=native;
 const {roster,event}=computed,area=getRegionContent('forest'),kill={...event,area},t=kill.at;
 const restore=world=>createSharedFieldLoot({clock:()=>t,walkable:fieldWalkable,workerCheckpoint:world});
 const point=(dx=0)=>({area:area.id,x:kill.x+dx,y:kill.y,privateArea:false});
 function plan({accounts,handles},sync=false,workerEvent=null){
  const world=createPresence({authority:true,now:()=>t}),loot=restore({kills:[],rows:[]}),rows=[];
  for(const [i,name] of names.entries()){
   const h=handles.get(name),p=point(i===2?600:0);
   world.input(h,1,accounts.slots(h)[0],{}, {area:p.area,visit:'100000-'+i,seq:1,x:p.x,y:p.y,screenFacing:0,motionWire:1});
  }
  let serial=0;const party=createPlayerParty({world,areaFor:id=>id===area.id?area:null,now:()=>t,uuid:()=>String(++serial)});
  const owner=handles.get(killer);
  for(const [i,name] of [[1,peer],[2,far]]){
   const h=handles.get(name),local=world.partyPlayer(h,1);
   assert(party.command(owner,{action:'partyInvite',slot:1,visit:'100000-0',target:local.id}).ok);
   assert(party.command(h,{action:'partyAccept',slot:1,visit:'100000-'+i,id:party.view(h,1).request.id}).ok);
  }
  assert.deepEqual(party.earning(owner,1,kill,area.id).members.map(x=>x.account.username),[killer,peer]);
  const facade=sync?accounts:{slots:(...args)=>accounts.slots(...args),queueFieldReward(account,slot,receipt){rows.push({account,slot,receipt});return true;}};
  const run=resolver({god:()=>false},args=>makeFieldReward({...args,rng:()=>0.03}),world,party,monsterKillXp,splitPartyQuestLoot,neededPartyQuestItems,facade,loot);
  run(owner,1,sync?{...native.event,area}:workerEvent?{...workerEvent,area}:kill,accounts.slots(owner)[0]);
  return {rows,world:loot.workerCheckpoint()};
 }
 function inspect({accounts,handles},state){
  const loot=restore(state),p=point();
  assert(loot.view(handles.get(killer),1,p).length>0);
  for(const name of names){
   const eligible=name===killer||name===peer,h=handles.get(name),rows=accounts.fieldRewards(h,1);
   assert(loot.view(h,1,p).every(d=>d.canPickup===eligible));assert.equal(rows.length,+eligible);
   if(!eligible)continue;
   assert.equal(rows[0].id,kill.receipt);assert(rows[0].xp>0);
   const item=name===killer?'wolfFang':'wolfPelt',own=rows[0].drops;
   assert.equal(own.length,1);assert.equal(own[0].id,item);assert.equal(own[0].bound,true);assert.equal(own[0].questItem,true);
   const request={character:accounts.slots(h)[0],revision:0,transaction:'personal-pick-'+name,lootId:'field-'+kill.receipt+'-0'};
   const policy=(incoming,old,live)=>{const prev=Date.now;Date.now=()=>t;try{return authoritativeFieldSnapshot(incoming,old,live,{protectActions:true});}finally{Date.now=prev;}};
   const claim=()=>accounts.putFieldSlot(h,1,request,applyFieldProgress,p,t,policy);
   if(name===killer){const h2=handles.get(outsider);assert.equal(accounts.putFieldSlot(h2,1,{...request,character:accounts.slots(h2)[0]},applyFieldProgress,p,t).pickup.reason,'missing');}
   assert.equal(claim().pickup.ok,true);assert.equal(claim().pickup.ok,true);
   assert.equal(accounts.slots(h)[0].inventory.filter(i=>i.id===item).reduce((s,i)=>s+(i.quantity??1),0),1);
  }
  return {actors:Object.fromEntries(names.map(name=>[name,{hero:accounts.slots(handles.get(name))[0],rows:accounts.fieldRewards(handles.get(name),1)}])),world:state};
 }

export {simulate,plan,inspect,roster,acceptQuest,kill,names as publicNames};
