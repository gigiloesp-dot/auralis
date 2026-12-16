import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCORD_ACTS,ACCORD_ORDER,ACCORD_STEPS} from '../js/quests/accordCampaign.js';
import {getStoryQuestPages} from '../js/quests/storyQuestData.js';
import {accordJournal} from '../js/quests/journal.js';
import {acceptQuest,claimQuest,recordEvent,recordKill,updateQuestProgress,questProgress,questDefinition,questDescription,questTurnInNpcId} from '../js/quests/quests.js';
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
test('real level-1 start unlocks first dungeon naturally; local marker follows the full relocated wolf pack',()=>{
 const h=createCharacter({name:'Tester',classId:'archer',level:1});
 assert.match(accordJournal(h,'ru').body,/Орен.*Веларон/);
 const intro=questDefinition('accord-prologue');finish(h,intro);assert.equal(h.level,1);
 const wolves=questDefinition('accord-wolves');
 assert.ok(acceptQuest(h,wolves.id,'sella'));
 const at=resolveQuestObjective(h,wolves);
 assert.deepEqual([at.x,at.y],[9200,13225]);
 const c=getRegionContent('forest'),camp=c.camps.find(a=>a.id===wolves.targetCampId);
 assert.ok(worldWalkable(c,at.x,at.y));assert.ok(worldWalkable(c,h.x,h.y));
 assert.deepEqual([camp.x,camp.y],[at.x,at.y]);
 for(const m of camp.spawns.slice(0,5))assert.equal(recordKill(h,m.type,{campId:camp.id,id:m.id,speciesId:m.speciesId}),true);
 h.x=at.x;h.y=at.y;h.xp+=75; // the five level-one wolves grant 15 each
 assert.ok(claimQuest(h,wolves.id,'oren').ok);assert.equal(h.level,3);
 finish(h,questDefinition('accord-ledger'));assert.equal(h.level,4);
 const gate=questDefinition('accord-gatewatch'),lyra=NPCS.find(n=>n.id==='lyra');
 assert.equal(gate.target,lyra.id);
 assert.ok(Math.hypot(gate.location.x-8367,gate.location.y-12800)>3000);
 assert.ok(worldWalkable(c,gate.location.x,gate.location.y));
 assert.ok(acceptQuest(h,gate.id,'oren'));
 Object.assign(h,{x:gate.location.x,y:gate.location.y});
 updateQuestProgress({hero:h});
 assert.equal(questProgress(h,gate.id).state,'active','arriving alone cannot complete the quest');
 assert.equal(recordEvent(h,'talk',{npcId:'oren',region:'forest'}),false);
 assert.ok(recordEvent(h,'talk',{npcId:lyra.id,region:'forest'}));
 assert.ok(claimQuest(h,gate.id,lyra.id).ok);assert.equal(h.level,5);
 const report=questDefinition('accord-lantern-report');
 assert.equal(report.npcId,lyra.id);assert.equal(report.turnInNpcId,'oren');
 finish(h,report);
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

test('old gatewatch saves preserve completion and unlock the Lyra handoff without repeating the old objective',()=>{
 for(const state of ['active','completed','claimed']){
  const h=createCharacter(Save.normalize({level:5,x:8367,y:12800,quests:{'accord-gatewatch':{state,progress:state==='active'?0:1}}}));
  const q=questDefinition('accord-gatewatch');
  assert.equal(questProgress(h,q.id).state,state);
  assert.equal(questProgress(h,'accord-lantern-report').state,state==='claimed'?'available':'locked');
  if(state==='completed')assert.ok(claimQuest(h,q.id,'lyra').ok);
 }
});

test('two legacy Forest surveys require the intended witness and preserve their one-time credit',()=>{
 for(const [id,giver,target] of [['forest_survey_1','mira','elia'],['forest_survey_2','oren','bram']]){
  const h=createCharacter({level:6}),q=questDefinition(id);
  assert.equal(q.target,target);
  assert.ok(acceptQuest(h,id,giver));
  Object.assign(h,{x:q.location.x,y:q.location.y});
  updateQuestProgress({hero:h});
  assert.equal(questProgress(h,id).state,'active');
  assert.equal(recordEvent(h,'talk',{npcId:giver,region:'forest'}),false);
  assert.equal(recordEvent(h,'talk',{npcId:target,region:'forest'}),true);
  assert.ok(claimQuest(h,id,giver).ok);
  assert.equal(questProgress(h,id).state,'claimed');
  assert.ok(questDescription(q,'ru').includes(target==='elia'?'Эли':'Брам'));
  assert.ok(questDescription(q,'en').includes(target==='elia'?'Elia':'Bram'));
  assert.ok(questDescription(q,'es').includes(target==='elia'?'Elia':'Bram'));
 }
});
