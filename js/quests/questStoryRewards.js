import {equipmentForLevel} from '../equipment/catalog.js';
import {REFINEMENT_SCROLL_IDS} from '../equipment/refinement.js';

// Explicit one-time milestones, not a reward multiplier on repeatables.
// Tuples are HP bottles, weapon scrolls and armor scrolls.
const supplies={
 'accord-prologue':[3,0,0],
 'accord-wolves':[5,0,0],
 'accord-gatewatch':[5,0,0],
 'accord-north-dispatch':[8,0,0],
 'accord-ancient-dispatch':[10,8,8],
 'accord-desert-dispatch':[12,0,0],
 'accord-epilogue':[20,18,18],
 forestFangs:[3,0,0],
 forest_scout:[5,0,0],
 dungeon1_clearance:[5,3,3],
 forest_survey_3:[5,0,3],
 dungeon2_clearance:[8,5,5],
 dungeon3_clearance:[8,8,8],
 north_message:[8,0,0],
 dungeon4_clearance:[8,5,8],
 dungeon5_clearance:[10,8,8],
 dungeon6_clearance:[10,8,8],
 ancient_message:[10,0,0],
 dungeon8_clearance:[12,10,10],
 dungeon11_clearance:[12,10,10],
 'task10-oasis-supplies':[12,0,0],
 'task10-silent-tower':[12,10,10],
 'task10-clear-dungeon13':[12,10,10],
 'task10-clear-dungeon14':[14,12,12],
 'task10-clear-dungeon15':[14,12,12],
 'task10-clear-dungeon16':[16,0,0],
 'task10-clear-dungeon17':[18,0,0],
 'task10-giant-oath':[18,15,15],
};

// Intermediate gear only. Late regional transition sets stay under the
// existing bundle rules, with the original quest records and slots untouched.
const intermediateGear={
 'accord-gatewatch':['weapon','gloves','boots'],
 dungeon1_clearance:['chest'],
 dungeon2_clearance:['pants','gloves','boots'],
 dungeon3_clearance:['weapon','chest'],
 dungeon6_clearance:['weapon','chest','pants'],
 dungeon7_clearance:['gloves','boots'],
 'task10-clear-dungeon15':['weapon','chest','pants','gloves','boots'],
};

const isOneTime=quest=>quest?.id&&!quest.daily&&!quest.repeat;
function ownRule(table,quest){return isOneTime(quest)&&Object.hasOwn(table,quest.id)?table[quest.id]:null;}

export function questStoryRewards(quest){
 const [,weapon,armor]=ownRule(supplies,quest)||[];
 return [['weapon',weapon],['armor',armor]].flatMap(([kind,quantity])=>
  quantity?[{id:REFINEMENT_SCROLL_IDS[kind],rarity:'common',quantity}]:[]);
}

export function questPotionRewards(quest){
 const [hp]=ownRule(supplies,quest)||[];
 return hp?{...quest.potionRewards,hp:quest.potionRewards?.hp??hp}:quest?.potionRewards;
}

export function questMilestoneGearRewards(hero,quest){
 const slots=ownRule(intermediateGear,quest);
 if(!slots||!hero?.classId)return [];
 return slots.flatMap(slot=>{
  const id=equipmentForLevel(quest.level||1,slot,hero.classId)[0];
  return id?[{id,rarity:slot==='weapon'?'uncommon':'common',quantity:1}]:[];
 });
}
