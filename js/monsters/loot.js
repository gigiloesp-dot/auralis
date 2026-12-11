import {MONSTER_MATERIAL_BY_LOOT} from '../equipment/monsterMaterials.js';
import {normalizeEquipmentItem} from '../equipment/items.js';
import {isJewelry, LEGENDARY_ITEM_MIN_LEVEL} from '../equipment/rarity.js';
import {EQUIPMENT_SLOTS} from '../equipment/armor.js';
import {GENERATED_ITEMS} from '../equipment/catalog.js';
import {GAME_CONFIG} from '../config/gameConfig.js';
import {AUR203_CONSUMABLE_RATES,consumableEventRoll} from '../loot/groundConsumables.js';

// Equipment probabilities are exact, separate from materials and character luck.
export const NORMAL_EQUIPMENT_RATES=Object.freeze({common:.008,uncommon:.003,rare:.001,epic:.0001,legendary:0});
// Original bases were wolfFang .35 and wolfPelt .20. Luck still modifies only materials.
export const MATERIAL_DROP_RATES=Object.freeze({wolfFang:.175,wolfPelt:.10});
const CLASSES=['warrior','archer','mage','paladin','assassin','cannoneer'];
const SLOTS=EQUIPMENT_SLOTS;
const FARM_SLOTS=SLOTS.filter(slot=>!isJewelry(slot));
const catalog=Object.entries(GENERATED_ITEMS);
const index=(rng,length)=>Math.min(length-1,Math.max(0,Math.floor(rng()*length)));
const enemyLevel=value=>Math.max(1,Math.min(GAME_CONFIG.maxLevel,Math.trunc(Number(value)||1)));
const heroClass=hero=>CLASSES.includes(hero?.classId)?hero.classId:'warrior';
export const DUNGEON_OWN_CLASS_GEAR_CHANCE=.60;
const restrictedBySlotLevel=new Map(),dungeonArmorSlots=new Set(['chest','pants','gloves','boots']);
for(const [id,def] of catalog){
 if(!def.allowedClasses?.length||isJewelry(def.slot))continue;
 const key=def.slot+':'+def.level;
 let entries=restrictedBySlotLevel.get(key);
 if(!entries)restrictedBySlotLevel.set(key,entries=[]);
 entries.push({id,classes:def.allowedClasses});
}
// Map completed equipment rolls without consuming the loot-table RNG or
// touching quantity, slot, level, rarity or its already-rolled bonus.
export function assignDungeonLootClasses(items,hero,monster,deathAt,rng=consumableEventRoll){
 if(typeof monster?.key!=='string'||!monster.key||monster.key.length>160||!Number.isFinite(deathAt)||deathAt<0||deathAt>8640000000000000)return items;
 const own=heroClass(hero);
 return items.map((item,ordinal)=>{
  const def=Object.hasOwn(GENERATED_ITEMS,item?.id)&&GENERATED_ITEMS[item.id];
  const sample=salt=>rng(monster.key,deathAt,'dungeon-class-v1:'+ordinal+':'+salt);
  if(def&&dungeonArmorSlots.has(def.slot)&&!def.allowedClasses){
   // The armor's stable art ID is shared by classes; tag only this physical
   // drop. The tag is a real class requirement and stays through loot/save.
   const alternatives=CLASSES.filter(classId=>classId!==own);
   return {...item,dungeonClass:sample('type')<DUNGEON_OWN_CLASS_GEAR_CHANCE?own:alternatives[index(()=>sample('class'),alternatives.length)]};
  }
  if(!def?.allowedClasses?.length||isJewelry(def.slot))return item;
  const entries=restrictedBySlotLevel.get(def.slot+':'+def.level);
  const ownGear=entries.filter(candidate=>candidate.classes.includes(own));
  const otherGear=entries.filter(candidate=>!candidate.classes.includes(own));
  // A Paladin shield genuinely has no other-class version; leave it intact.
  if(!ownGear.length||!otherGear.length)return item;
  const ownDrop=sample('type')<DUNGEON_OWN_CLASS_GEAR_CHANCE;
  if(ownDrop&&def.allowedClasses.includes(own))return item;
  const chosen=ownDrop?ownGear:otherGear;
  const otherClasses=!ownDrop&&CLASSES.filter(classId=>classId!==own&&chosen.some(candidate=>candidate.classes.includes(classId)));
  const recipient=ownDrop?own:otherClasses[index(()=>sample('class'),otherClasses.length)];
  const candidates=chosen.filter(candidate=>candidate.classes.includes(recipient));
  const {id}=candidates.length===1?candidates[0]:candidates[index(()=>sample('item'),candidates.length)];
  return id===item.id?item:{...item,id};
 });
}


// Material rarity distribution is unchanged. Legendary equipment has one source:
// the explicit world-boss group below, never an elite/material shortcut.
export function rollRarity(rng=Math.random){const r=rng();if(r<.01)return 'epic';if(r<.08)return 'rare';if(r<.26)return 'uncommon';return 'common';}
function materials(hero,type,rng){
 const drops=[],luck=Math.max(0,Number(hero?.stats?.luck)||5),bonus=1+Math.max(0,luck-5)*.005;
 if(type==='wolf')for(const [id,rate]of Object.entries(MATERIAL_DROP_RATES))if(rng()<Math.min(1,rate*bonus))drops.push({id,rarity:rollRarity(rng),quantity:1});
 return drops;
}
function equipment(level,rarity,classId,rng,slot){
 const target=enemyLevel(level),minimum=Math.max(1,target-5),maximum=Math.min(GAME_CONFIG.maxLevel,target+5);
 const optionsFor=slot=>catalog.filter(([,d])=>d.slot===slot&&d.level>=minimum&&d.level<=maximum&&(rarity!=='legendary'||(!isJewelry(d.slot)&&d.level>=LEGENDARY_ITEM_MIN_LEVEL))&&(!d.allowedClasses||d.allowedClasses.includes(classId)));
 const selected=slot||SLOTS[index(rng,SLOTS.length)];
 let options=optionsFor(rarity==='uncommon'||(rarity==='common'&&isJewelry(selected))?'weapon':selected);
 if(!options.length)options=optionsFor('weapon');
 if(!options.length)return null;
 return normalizeEquipmentItem({id:options[index(rng,options.length)][0],rarity,quantity:1},{rng});
}
function ordinaryEquipment(hero,level,rng,farmCatacomb=false){
 const r=rng();let bound=0;
 for(const rarity of ['epic','rare','uncommon','common']){
  bound+=NORMAL_EQUIPMENT_RATES[rarity]*(farmCatacomb?2:1);
  if(r<bound)return equipment(level,rarity,heroClass(hero),rng,farmCatacomb?FARM_SLOTS[index(rng,FARM_SLOTS.length)]:undefined);
 }
 return null;
}
function lootRoll(hero,{type='wolf',level=1,farmCatacomb=false}={},rng=Math.random,thematic=false){
 const drops=materials(hero,type,rng),item=ordinaryEquipment(hero,level,rng,farmCatacomb);if(item)drops.push(item);
 // New family materials roll AFTER the original equipment decision/selection,
 // preserving the exact earlier equipment RNG result. Wolf and boss paths never
 // enter this branch; their complete original roll sequence stays unchanged.
 const id=thematic&&Object.hasOwn(MONSTER_MATERIAL_BY_LOOT,type)&&MONSTER_MATERIAL_BY_LOOT[type];
 if(id){const luck=Math.max(0,Number(hero?.stats?.luck)||5),bonus=1+Math.max(0,luck-5)*.005;if(rng()<Math.min(1,MATERIAL_DROP_RATES.wolfFang*bonus))drops.push({id,rarity:rollRarity(rng),quantity:1});}
 return drops;
}
export function rollLoot(hero,options={},rng=Math.random){return lootRoll(hero,options,rng,true);}
export function rollWolfLoot(hero,rng=Math.random){return rollLoot(hero,{type:'wolf',level:hero?.level||1},rng);}

const group=(rarity,chance,min,max=min)=>Object.freeze({rarity,chance,min,max});
const groups=Object.freeze([group('common',.20,3,5),group('uncommon',.03,2,3),group('rare',.007,1,2),group('epic',.001,1)]);
export const BOSS_LOOT_TABLES=Object.freeze({
 mini:Object.freeze({groups}),
 world:Object.freeze({groups:Object.freeze([...groups,group('legendary',.0001,1)])}),
 // Preserve these encounters' existing ordinary check and guaranteed source roll.
 // Newly dropped legendary equipment is now restricted to world bosses.
 dungeon:Object.freeze({epic:.35,legendary:0,slots:Object.freeze(['weapon','chest','pants','gloves','shield','weapon'])}),
 arena:Object.freeze({epic:0,legendary:0,slots:Object.freeze(['weapon'])})
});
function groupedBossEquipment(hero,level,table,rng){
 // Roll all groups before item selection: generating another group's items cannot
 // consume or cancel an independent rarity check.
 const successful=table.groups.filter(g=>rng()<g.chance),drops=[];
 for(const g of successful){
  const count=g.min+(g.max>g.min?index(rng,g.max-g.min+1):0),classId=heroClass(hero),start=CLASSES.indexOf(classId);
  for(let n=0;n<count;n++){
   const diverse=count>1&&g.rarity!=='common',chosenClass=diverse?CLASSES[(start+n)%CLASSES.length]:classId;
   // Multi-item green/blue groups use real class weapons, making diversity
   // visible and useful instead of labelling identical generic armor differently.
   const item=equipment(level,g.rarity,chosenClass,rng,diverse?'weapon':undefined);if(item)drops.push(item);
  }
 }
 return drops;
}
export function rollMonsterLoot(hero,kind,rng=Math.random){
 const level=enemyLevel(kind.level),type=kind.bossType||'mini';
 if(!kind.boss)return rollLoot(hero,{type:kind.loot,level,farmCatacomb:kind.farmCatacomb===true},rng);
 const table=BOSS_LOOT_TABLES[type]||BOSS_LOOT_TABLES.mini;
 if(table.groups)return [...materials(hero,kind.loot,rng),...groupedBossEquipment(hero,level,table,rng)];
 const drops=lootRoll(hero,{type:kind.loot,level},rng,false),rarity=rng()<table.epic?'epic':'rare',slot=table.slots[index(rng,table.slots.length)];
 const item=equipment(level,rarity,heroClass(hero),rng,slot);if(item)drops.push(item);return drops;
}


// Salted separately so potion packs never perturb equipment/material rolls.
export function rollFarmCatacombPotions(monster,killedAt,rng=consumableEventRoll){
 if(!monster?.kind?.farmCatacomb||monster.kind.boss||typeof monster.key!=='string'||!monster.key||monster.key.length>160||!Number.isFinite(killedAt)||killedAt<0||killedAt>8640000000000000)return [];
 return Object.entries(AUR203_CONSUMABLE_RATES).filter(([id,chance])=>rng(monster.key,killedAt,`catacomb:${id}`)<chance*3).map(([id])=>({id,rarity:'common',quantity:5}));
}
