import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCORD_ACTS,ACCORD_ORDER,ACCORD_STEPS} from '../js/quests/accordCampaign.js';
import {getStoryQuestPages} from '../js/quests/storyQuestData.js';
import {accordJournal} from '../js/quests/journal.js';
import {acceptQuest,claimQuest,recordEvent,recordKill,questProgress,questDefinition,questTurnInNpcId} from '../js/quests/quests.js';
import {resolveQuestObjective,questNavigation} from '../js/quests/questNavigation.js';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';
import {NPCS} from '../js/npc/npcData.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';

function event(q){
 return q.type==='kill'?['kill',{type:q.target,campId:q.targetCampId,speciesId:q.targetSpeciesId,region:q.region}]:
 q.type==='talk'?['talk',{npcId:q.target,region:q.location.region}]:
 [q.type,{id:q.target,region:q.location.region}];
}
function finish(hero,q){
 assert.equal(questProgress(hero,q.id).state,'available',q.id);
 assert.ok(acceptQuest(hero,q.id,q.npcId),q.id);
 assert.equal(questProgress(hero,q.id).state,'active',q.id);
 const [type,data]=event(q);
 for(let i=0;i<q.required;i++)assert.equal(recordEvent(hero,type,data),true,q.id);
 assert.equal(questProgress(hero,q.id).state,'completed',q.id);
 assert.ok(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,q.id);
 assert.equal(questProgress(hero,q.id).state,'claimed',q.id);
}
test('real level-1 start unlocks first dungeon naturally; local marker follows the moved wolves, not the original camp anchor',()=>{
 const h=createCharacter({name:'Tester',classId:'archer',level:1});
 assert.match(accordJournal(h,'ru').body,/Орен.*Веларон/);
 const intro=questDefinition('accord-prologue');finish(h,intro);assert.equal(h.level,1);
 const wolves=questDefinition('accord-wolves');
 assert.ok(acceptQuest(h,wolves.id,'sella'));
 const at=resolveQuestObjective(h,wolves);
 assert.deepEqual([at.x,at.y],[9200,13225]);
 const c=getRegionContent('forest'),camp=c.camps.find(a=>a.id===wolves.targetCampId);
 assert.ok(worldWalkable(c,at.x,at.y));assert.ok(worldWalkable(c,h.x,h.y));
 assert.ok(Math.hypot(camp.x-at.x,camp.y-at.y)>2000,'authored camp was not moved');
 for(const m of camp.spawns.filter(s=>s.patrolHome).slice(0,5))assert.equal(recordKill(h,m.type,{campId:camp.id,id:m.id,speciesId:m.speciesId}),true);
 h.x=at.x;h.y=at.y;h.xp+=75; // the five level-one wolves grant 15 each
 assert.ok(claimQuest(h,wolves.id,'oren').ok);assert.equal(h.level,3);
 finish(h,questDefinition('accord-ledger'));assert.equal(h.level,4);
 finish(h,questDefinition('accord-gatewatch'));assert.equal(h.level,5);
 assert.match(accordJournal(h,'ru').body,/мельницей/);
});
test('four linked acts and epilogue use real quests, NPCs, targets and translations; later dispatches must be accepted in Velaron',()=>{
 const h=createCharacter({name:'Tester',classId:'mage',level:56,x:8367,y:12800});
 assert.ok(ACCORD_ORDER.length>=26);
 assert.equal(new Set(ACCORD_ORDER.map(([id])=>id)).size,ACCORD_ORDER.length);
 for(const [id,act] of ACCORD_ORDER){
  const q=questDefinition(id);assert.ok(q&&ACCORD_ACTS[act],id);
  assert.ok(NPCS.some(n=>n.id===q.npcId)&&NPCS.some(n=>n.id===questTurnInNpcId(q)),id);
  for(const lang of ['ru','en','es'])assert.ok(getStoryQuestPages(q,lang).every(s=>s.length>30)&&getStoryQuestPages(q,lang).length>0,id+lang);
  if(id.endsWith('-dispatch'))assert.equal(q.npcId,'oren');
  if(id==='accord-ancient-dispatch'){
   assert.ok(acceptQuest(h,id,'oren'));
   const route=questNavigation(h);assert.deepEqual(route.routeRegions,['forest','north','ancient']);
   delete h.quests[id];
  }
  finish(h,q);
  // Clearing bottles as an explicit test fixture keeps the real 99 cap from
  // confusing a complete synthetic campaign with natural use in battle.
  h.potions.hp=0;
 }
 assert.equal(accordJournal(h,'ru').body,'История завершена.');
 assert.equal(h.inventory.find(i=>i.id==='weaponRefinementScroll')?.quantity>18,true);
 const restored=createCharacter(Save.normalize(h));
 assert.equal(accordJournal(restored,'en').body,'Story completed.');
 assert.equal(claimQuest(restored,'accord-epilogue','oren').ok,false);
});
test('unopened checkpoints cannot be skipped, and old claimed quest IDs still count',()=>{
 const h=createCharacter({level:56,quests:{dungeon1_clearance:{state:'claimed',progress:1},forestWolves:{state:'claimed',progress:5}}});
 for(const q of ACCORD_STEPS.slice(1))assert.equal(acceptQuest(h,q.id,q.npcId),false,q.id);
 assert.equal(questProgress(h,'forestWolves').state,'claimed');
 assert.match(accordJournal(h,'es').count,/^1 \/ /);
});
