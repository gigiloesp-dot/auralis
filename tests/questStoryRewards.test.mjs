import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {itemDefinition} from '../js/equipment/items.js';
import {inventoryCapacity} from '../js/equipment/bagExpansion.js';
import {REFINEMENT_SCROLL_IDS} from '../js/equipment/refinement.js';
import {QUEST_GEAR_MILESTONES} from '../js/quests/questGearRewards.js';
import {questMilestoneGearRewards,questPotionRewards,questStoryRewards} from '../js/quests/questStoryRewards.js';
import {QUESTS,questDefinition,questTurnInNpcId,claimQuest} from '../js/quests/quests.js';
import {commitQuestChange} from '../js/ui/NpcPanel.js';

const classes=['warrior','archer','assassin','paladin','mage','cannoneer'];
const completedHero=(q,options={})=>createCharacter({classId:'archer',level:q.level,region:q.region,
 inventory:[],quests:{[q.id]:{state:'completed',progress:q.required||1}},...options});

test('one-time quest scroll rewards follow 3/5/8 tiers and grow at endgame',()=>{
 for(const [id,count] of [['dungeon1_clearance',3],['dungeon2_clearance',5],['dungeon3_clearance',8],['task10-giant-oath',15]]){
  const q=questDefinition(id);
  assert.deepEqual(questStoryRewards(q),['weapon','armor'].map(kind=>({id:REFINEMENT_SCROLL_IDS[kind],rarity:'common',quantity:count})));
  assert.ok(questPotionRewards(q).hp>=5);
 }
 for(const q of QUESTS.filter(q=>q.daily||q.repeat)){
  assert.deepEqual(questStoryRewards(q),[]);
  assert.deepEqual(questMilestoneGearRewards({classId:'paladin'},q),[]);
  assert.equal(questPotionRewards(q),q.potionRewards);
 }
});

test('supplemental gear is wearable, class-correct, and never duplicates transition bundles',()=>{
 for(const classId of classes){
  const hero=createCharacter({classId});
  const supplemental=QUESTS.flatMap(q=>questMilestoneGearRewards(hero,q).map(item=>({item,q})));
  assert.ok(supplemental.length>=6);
  assert.equal(new Set(supplemental.map(({item})=>item.id)).size,supplemental.length,classId);
  for(const {item,q} of supplemental){
   const def=itemDefinition(item);
   assert.ok(def.level<=q.level,q.id);
   assert.ok(!def.allowedClasses||def.allowedClasses.includes(classId),q.id);
   assert.equal(item.rarity,def.slot==='weapon'?'uncommon':'common');
  }
  for(const milestone of QUEST_GEAR_MILESTONES)for(const id of Object.keys(milestone.quests))
   assert.deepEqual(questMilestoneGearRewards(hero,questDefinition(id)),[]);
 }
});

test('story reward turn-in is atomic at bag and potion limits, survives reload and cannot be reclaimed',()=>{
 const q=questDefinition('dungeon1_clearance'),hero=completedHero(q,{potions:{hp:95,mp:3}});
 const claim=()=>claimQuest(hero,q.id,questTurnInNpcId(q));
 hero.inventory=Array.from({length:inventoryCapacity(hero)},()=>({id:'rustySword',quantity:1,rarity:'common'}));
 let before=structuredClone(hero);
 assert.deepEqual(claim(),{ok:false,reason:'full'});
 assert.deepEqual(hero,before);
 hero.inventory.splice(-4);
 before=structuredClone(hero);
 assert.deepEqual(claim(),{ok:false,reason:'potionCapacity'});
 assert.deepEqual(hero,before);
 hero.potions.hp=94;
 assert.equal(claim().ok,true);
 assert.equal(hero.potions.hp,99);
 assert.equal(hero.potions.mp,3);
 for(const reward of [...questStoryRewards(q),...questMilestoneGearRewards(hero,q)])
  assert.equal(hero.inventory.find(item=>item.id===reward.id)?.quantity,reward.quantity);
 const restored=createCharacter(JSON.parse(JSON.stringify(hero)));
 assert.equal(restored.quests[q.id].state,'claimed');
 assert.deepEqual(claimQuest(restored,q.id,questTurnInNpcId(q)),{ok:false,reason:'state'});
});

test('story reward turn-in rolls back consumables, loot and XP if save fails',()=>{
 const q=questDefinition('dungeon2_clearance'),hero=completedHero(q,{potions:{hp:30,mp:3}});
 const before=structuredClone(hero);
 assert.deepEqual(commitQuestChange(hero,()=>claimQuest(hero,q.id,questTurnInNpcId(q)),()=>false),{ok:false,reason:'storage'});
 assert.deepEqual(hero,before);
});
