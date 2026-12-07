import {equipmentForLevel} from '../equipment/catalog.js';

// Story milestones provide the highest wearable tier at each regional goal.
// Some rewards are earned shortly before their equip level. They are never
// given by dailies/repeats, and do not replace XP, gold or existing rewards.
export const QUEST_GEAR_MILESTONES=Object.freeze([
 {region:'forest',level:25,quests:Object.freeze({
  forest_contract_6:'gloves',forest_delivery_1:'shield',forest_survey_5:'boots',
  forest_contract_7:'weapon','task10-city-outpost':'chest',forest_contract_8:'pants',
 })},
 {region:'north',level:38,quests:Object.freeze({
  north_dispatch_3:'gloves',north_delivery_1:'shield','task10-ashen-watch':'boots',
  north_survey_5:'pants',north_contract_7:'chest',north_contract_8:'weapon',
 })},
 {region:'ancient',level:42,quests:Object.freeze({
  ancient_survey_4:'boots',ancient_dispatch_3:'gloves',ancient_contract_7:'pants',
  ancient_survey_5:'shield',ancient_contract_8:'weapon','task10-elder-gate':'chest',
 })},
 {region:'desert',level:56,quests:Object.freeze({
  'task10-obsidian-stingers':'shield','task10-clear-dungeon16':'boots',
  'task10-phoenix-bounty':'pants','task10-salt-gate':'weapon',
  'task10-worm-bounty':'chest','task10-clear-dungeon17':'gloves',
 })},
].map(Object.freeze));

const rules=new Map(QUEST_GEAR_MILESTONES.flatMap(({region,level,quests})=>
 Object.entries(quests).map(([id,slot])=>[id,{region,level,slot}])));

export function questGearReward(hero,quest){
 const rule=rules.get(quest?.id);
 if(!rule||quest.region!==rule.region||quest.daily||quest.repeat)return null;
 const classId=hero?.classId;
 if(rule.slot==='shield'&&classId!=='paladin')return null;
 const id=equipmentForLevel(rule.level,rule.slot,classId)[0];
 return id?{id,rarity:rule.slot==='weapon'?'uncommon':'common',quantity:1}:null;
}
