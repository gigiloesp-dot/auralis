import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {LEGACY_RUNTIME_QUESTS,QUESTS,acceptQuest,claimQuest,questProgress,questTurnInNpcId,questsForNpc,recordEvent,recordKill,updateQuestProgress} from '../js/quests/quests.js';
import {questCollisionProbe,questRouteSearch} from '../js/quests/questPathfinding.js';
import {resolveQuestObjective} from '../js/quests/questNavigation.js';
import {NPCS} from '../js/npc/npcData.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {DUNGEONS,enterDungeon,leaveDungeon,recordDungeonBossKill} from '../js/dungeons/dungeonSystem.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {rollMonsterLoot} from '../js/monsters/loot.js';
import {addItem,itemCount} from '../js/equipment/items.js';
import {grantXp,xpForNextLevel} from '../js/systems/progression.js';
import {GAME_CONFIG} from '../js/config/gameConfig.js';
import {GATHERING_NODES,GATHERING_RANGE} from '../js/world/gatheringData.js';
import {commitGather} from '../js/systems/gathering.js';
import {npcTravelOptions,commitNpcTravel} from '../js/world/npcTravel.js';
const regions=['forest','north','ancient','desert'], worlds=Object.fromEntries(regions.map(id=>[id,getRegionContent(id)]));
const npc=id=>NPCS.find(n=>n.id===id);
const contains=(h,id)=>h.inventory.filter(i=>i.id===id).reduce((n,i)=>n+itemCount(i),0);
const place=(h,p)=>Object.assign(h,{region:p.region,x:p.x,y:p.y});
const teleporter=region=>NPCS.find(n=>n.region===region&&n.roles?.includes('teleporter'));
function travel(h,region){
 // Exercise the real supported inter-region NPC service. The test models
 // movement from local arrival to the next service/quest interaction.
 for(let hop=0;h.region!==region&&hop<regions.length;hop++){
  const n=teleporter(h.region),current=regions.indexOf(h.region),goal=regions.indexOf(region);
  const next=regions[(current+((goal-current+4)%4===3?3:1))%4];
  place(h,n);const target=npcTravelOptions(h,n).find(p=>p.home&&p.region===next);
  assert.ok(target,h.region+'/'+next);
  assert.equal(commitNpcTravel(h,n.id,target.id,()=>true).ok,true);
 }
 assert.equal(h.region,region);
}
function nearby(p,radius){
 const w=worlds[p.region];
 for(let r=0;r<=radius;r+=10)for(let k=0;k<16;k++){
  const x=p.x+Math.cos(k*Math.PI/8)*r,y=p.y+Math.sin(k*Math.PI/8)*r;
  if(worldWalkable(w,x,y,18))return {region:p.region,x,y};
 }
 throw Error('No walkable approach '+JSON.stringify(p));
}
const starter=worlds.forest.camps.find(c=>c.id==='forest-starter-wolves');
const rolls=()=>{let seed=0x415552;return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);};
// Model a successful fight after approaching the target (wait for outdoor
// respawns as needed); this is not a combat/survivability or touch test.
function defeat(h,spawn,campId,{rng}={}){
 const kind=monsterKind(spawn);
 grantXp(h,kind.xp);recordKill(h,spawn.type,{id:spawn.id,campId,speciesId:kind.speciesId,region:h.region,boss:kind.boss,bossType:spawn.bossType});
 h.gold+=kind.gold;
 if(rng)for(const item of rollMonsterLoot(h,kind,rng))if(['wolfFang','wolfPelt'].includes(item.id))assert.ok(addItem(h,item));
}
test('AUR-105 all 104 original quests can be earned in a level-1 model using live quest, travel, dungeon and reward rules',()=>{
 const h=createCharacter(),claimed=new Set(), totals={}, legacy=new Set(LEGACY_RUNTIME_QUESTS.map(q=>q.id));
 assert.equal(h.level,1);assert.equal(h.xp,0);assert.deepEqual(h.quests,{});
 const rng=rolls();let now=Date.UTC(2026,0,1),materialHunts=0,claimCount=0;
 for(const region of regions){
  travel(h,region);const queue=QUESTS.filter(q=>q.region===region&&!q.daily).sort((a,b)=>a.level-b.level);
  while(queue.length){
   // Non-dailies on the actual current map bridge the raised modern XP curve.
   // No injected level, money, progress, materials or experience.
   const i=queue.findIndex(q=>questProgress(h,q.id).state==='available');
   assert.notEqual(i,-1,region+' blocked after '+h.level+': '+queue.map(q=>q.id).join(', '));
   const [q]=queue.splice(i,1);const give=npc(q.npcId),receive=npc(questTurnInNpcId(q));
   assert.ok(give&&receive,q.id+' NPCs');
   travel(h,give.region);place(h,nearby(give,130));
   assert.ok(questsForNpc(h,give.id).some(p=>p.id===q.id),q.id+' offer');
   assert.equal(acceptQuest(h,q.id,give.id),true,q.id+' accept');
   const target=resolveQuestObjective(h,q);
   assert.ok(target,q.id+' points to live objective');
   if(q.type==='kill'){
    travel(h,q.region);place(h,nearby(target,target.radius));
    const camp=q.targetCampId?worlds[q.region].camps.find(c=>c.id===q.targetCampId):starter;
    assert.ok(camp?.spawns.length,q.id+' residents');
    for(let n=0;n<q.required;n++)defeat(h,camp.spawns[n%camp.spawns.length],camp.id,{rng});
   }else if(q.type==='boss'){
    travel(h,q.region);place(h,nearby(target,target.radius));
    const boss=worlds[q.region].bosses.find(b=>b.id===q.target);assert.ok(boss,q.id);
    defeat(h,boss,undefined,{rng});
   }else if(q.type==='dungeon'){
    const d=DUNGEONS.find(d=>d.id===q.target);assert.ok(d,q.id);
    travel(h,d.region);place(h,nearby(d,130));
    const run=enterDungeon(h,d.id,'easy');assert.ok(run.ok,q.id+' entry '+run.reason);
    place(h,run.destination);now+=3600001; // a repeated dungeon may wait out the real cooldown
    for(const camp of run.content.camps)for(const m of camp.spawns)defeat(h,m,camp.id);
    for(const b of run.content.bosses){
     defeat(h,b);
     const result=recordDungeonBossKill(h,d.id,'easy',b.id,now++);
     assert.ok(result.ok,q.id+' dungeon completion '+result.reason);
     if(result.completed)recordEvent(h,'dungeon',{id:d.id,region:d.region});
    }
    const leave=leaveDungeon(h);assert.ok(leave.ok);place(h,leave.destination);
   }else if(q.type==='talk'||q.type==='deliver'||q.type==='collect'){
    const needed=q.type==='deliver'?q.quantity:q.type==='collect'?q.required:0;
    if(needed&&contains(h,q.itemId)<needed){
     const nodes=GATHERING_NODES.filter(n=>n.materialId===q.itemId);
     if(nodes.length){
      travel(h,nodes[0].region);
      for(const node of nodes.slice(0,needed)){
       place(h,nearby(node,GATHERING_RANGE));
       const result=commitGather(h,node.id,{insert:addItem,persist:()=>true,now:now++});
       assert.ok(result.ok,q.id+' gathering '+result.reason);
      }
     }else{
      travel(h,'forest');place(h,nearby({region:'forest',x:starter.x,y:starter.y},85));
      for(let round=0;contains(h,q.itemId)<needed&&round<300;round++){materialHunts++;defeat(h,starter.spawns[round%starter.spawns.length],starter.id,{rng});}
     }
     assert.ok(contains(h,q.itemId)>=needed,q.id+' real material source');
    }
    if(q.type==='collect')updateQuestProgress({hero:h});
    else{const n=npc(q.target);travel(h,n.region);place(h,nearby(n,130));assert.equal(recordEvent(h,'talk',{npcId:n.id,region:n.region}),true,q.id);}
   }else if(q.type==='explore'){
    travel(h,target.region);place(h,nearby(q.location,q.location.radius||130));assert.equal(updateQuestProgress({hero:h}),true,q.id);
   }else assert.fail(q.id+' unsupported type '+q.type);
   assert.equal(questProgress(h,q.id).state,'completed',q.id);
   travel(h,receive.region);place(h,nearby(receive,130));
   assert.ok(questsForNpc(h,receive.id).some(p=>p.id===q.id),q.id+' return offer');
   const before=h.gold, itemBefore=q.reward?contains(h,q.reward.id):0;
   const supplied=q.type==='collect'?q.required:q.type==='deliver'?q.quantity:0, inventoryBefore=supplied?contains(h,q.itemId):0;
   let expectedLevel=h.level,expectedXp=h.xp+q.xp;
   while(expectedLevel<GAME_CONFIG.maxLevel&&expectedXp>=xpForNextLevel(expectedLevel))expectedXp-=xpForNextLevel(expectedLevel++);
   const wrongNpc=NPCS.find(n=>n.region===receive.region&&n.id!==receive.id);
   assert.equal(claimQuest(h,q.id,wrongNpc.id).ok,false,q.id+' rejects wrong recipient');
   assert.equal(claimQuest(h,q.id,receive.id).ok,true,q.id+' claim');
   assert.equal(h.gold-before,q.gold||0,q.id+' exact currency');
   assert.equal(h.level,expectedLevel,q.id+' reward level');assert.equal(h.xp,expectedXp,q.id+' exact experience');
   if(q.reward)assert.equal(contains(h,q.reward.id)-itemBefore,q.reward.quantity||1,q.id+' exact item reward');
   if(supplied)assert.equal(inventoryBefore-contains(h,q.itemId),supplied,q.id+' exact supplies consumed');
   assert.equal(claimQuest(h,q.id,receive.id).ok,false,q.id+' duplicate');
   claimed.add(q.id);claimCount++;
  }
  totals[region]=h.level;
 }
 assert.equal([...claimed].filter(id=>legacy.has(id)).length,104);
 assert.equal(claimCount,141);assert.deepEqual(totals,{forest:25,north:38,ancient:42,desert:56});
 assert.ok(materialHunts>0);
 console.log('AUR-105 earned model',JSON.stringify({claimCount,materialHunts,levels:totals}));
});

test('AUR-105 walkable routes from dungeon entry to each target boss and exit',()=>{
 const required=new Set(LEGACY_RUNTIME_QUESTS.filter(q=>q.type==='dungeon').map(q=>q.target));let checked=0;
 for(const d of DUNGEONS.filter(d=>required.has(d.id))){
  const h=createCharacter({level:d.level,region:d.region,x:d.x,y:d.y});
  const run=enterDungeon(h,d.id,'easy');assert.ok(run.ok,d.id);
  const c=run.content,probe=questCollisionProbe(c);
  for(const p of [...c.bosses,c.exit]){
   const target={...p,radius:90},search=questRouteSearch(c,c.entry,target,{probe});let next=search.next();
   while(!next.done)next=search.next();
   const route=next.value;assert.ok(route?.length,d.id+'/'+p.id+' complete route');
   let from=c.entry;
   for(const to of route){assert.ok(probe.clear(from,to),d.id+'/'+p.id+' collision-clear segment');from=to;}
   assert.ok(Math.hypot(from.x-p.x,from.y-p.y)<=target.radius,d.id+'/'+p.id+' reaches interaction radius');
   checked++;
  }
 }
 assert.equal(required.size,12);assert.ok(checked>=24);
});
