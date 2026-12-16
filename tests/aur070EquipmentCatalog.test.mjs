import test from 'node:test';
import assert from 'node:assert/strict';
import {GENERATED_ITEMS,equipmentForLevel} from '../js/equipment/catalog.js';
import {EQUIPMENT_SLOTS,RARITIES} from '../js/equipment/armor.js';
import {ITEM_DEFS,equipItem,equipmentStats,equipmentItemStats,equipmentRarity,itemName,unequipItem} from '../js/equipment/items.js';
import {createCharacter} from '../js/characters/Character.js';
import {itemIconKind} from '../js/ui/itemIcons.js';
import {rollLoot} from '../js/monsters/loot.js';

const classes={warrior:'sword',archer:'bow',mage:'staff',paladin:'sword',assassin:'daggers',cannoneer:'cannon'};
const weapons=[1,4,8,15,22,27,33,38,42,48,52,56],armor=[1,5,9,14,21,28,32,37,42,48,52,56];
const gear=Object.entries(ITEM_DEFS).filter(([,d])=>EQUIPMENT_SLOTS.includes(d.slot));
const protectedClasses=['paladin'];
const unrestricted=EQUIPMENT_SLOTS.filter(s=>s!=='weapon'&&s!=='shield');

test('AUR-070: the current approved catalog has all twelve weapon tiers for six classes and all armor and accessory tiers',()=>{
 assert.equal(Object.keys(GENERATED_ITEMS).length,164);
 assert.equal(gear.length,163);
 assert.equal(Object.values(ITEM_DEFS).filter(d=>d.slot==='helmet').length,9,'legacy definitions for old saves');
 for(const [classId,kind] of Object.entries(classes))for(const [i,level] of weapons.entries()){
  const id='weapon_'+classId+'_'+i,d=ITEM_DEFS[id];
  assert.strictEqual(d,GENERATED_ITEMS[id]);assert.equal(d.slot,'weapon');assert.equal(d.level,level);
  assert.equal(d.kind,kind);assert.deepEqual(d.allowedClasses,[classId]);
  assert.ok(d.attack>0);if(i)assert.ok(d.attack>ITEM_DEFS['weapon_'+classId+'_'+(i-1)].attack);
 }
 for(const slot of [...unrestricted,'shield'])for(const [i,level] of armor.entries()){
  const id=slot+'_'+i,d=ITEM_DEFS[id];
  if(slot==='shield'&&i===0){assert.equal(d,undefined);continue;} // Approved first shield is level 5.
  assert.strictEqual(d,GENERATED_ITEMS[id]);assert.equal(d.slot,slot);assert.equal(d.level,level);
  assert.deepEqual(d.allowedClasses,slot==='shield'?['paladin']:undefined);
  const stat=['ring','amulet'].includes(slot)?'attack':'defense';
  assert.ok(d[stat]>0);
  const prev=ITEM_DEFS[slot+'_'+(i-1)];if(prev)assert.ok(d[stat]>prev[stat]);
 }
});

test('AUR-070: every class has all compatible tier options for every level and slot',()=>{
 for(const classId of Object.keys(classes))for(let level=1;level<=56;level++)for(const slot of EQUIPMENT_SLOTS){
  // This legacy listing helper only filters class-specific weapons. The
  // runtime equipment/loot/shop eligibility checks enforce shield restrictions.
  const found=equipmentForLevel(level,slot,classId).filter(id=>!ITEM_DEFS[id].allowedClasses||ITEM_DEFS[id].allowedClasses.includes(classId));
  const tiers=slot==='weapon'?weapons:slot==='shield'?(protectedClasses.includes(classId)?armor.slice(1):[]):armor;
  assert.deepEqual(found.map(id=>ITEM_DEFS[id].level),tiers.filter(n=>n<=level).toReversed(),[classId,level,slot].join('/'));
  for(const id of found){const d=ITEM_DEFS[id];assert.equal(d.slot,slot);assert.ok(!d.allowedClasses||d.allowedClasses.includes(classId));}
 }
});

test('AUR-070: every current gear ID has RU/EN/ES name and correct icon, and equip rules and stats apply to all rarities',()=>{
 for(const [id,d] of gear){
  assert.ok(EQUIPMENT_SLOTS.includes(d.slot)&&Number.isSafeInteger(d.level),id);
  for(const lang of ['ru','en','es']){
   const label=itemName({id},lang);
   assert.ok(label&&label!==id&&!label.includes('undefined'),id+'/'+lang);
   if(lang!=='ru')assert.doesNotMatch(label,/\p{Script=Cyrillic}/u,id+'/'+lang);
  }
  assert.notEqual(itemIconKind({id},d),'wolfFang',id);
  for(const classId of Object.keys(classes))for(const rarity of RARITIES){
   const item={id,rarity},h=createCharacter({classId,level:d.level,equipment:{},inventory:[item]});
   const allowed=!d.allowedClasses||d.allowedClasses.includes(classId);
   if(!allowed){assert.deepEqual(equipItem(h,0),{ok:false,reason:'class'});assert.deepEqual(h.equipment,{});continue;}
   if(d.level>1){h.level=d.level-1;assert.deepEqual(equipItem(h,0),{ok:false,reason:'level'});h.level=d.level;}
   assert.deepEqual(equipItem(h,0),{ok:true,slot:d.slot});
   assert.equal(h.equipment[d.slot].id,id);assert.equal(h.inventory.length,0);
   assert.equal(h.equipment[d.slot].rarity,equipmentRarity(item));
   assert.deepEqual(equipmentStats(h),equipmentItemStats(item,classId));
   assert.equal(unequipItem(h,d.slot),true);assert.equal(h.inventory[0].id,id);assert.equal(h.equipment[d.slot],undefined);
  }
 }
});

test('AUR-070: every generated gear ID is reachable from a regular monster at its tier',()=>{
 // Exercise the real weighted selection, not just the input catalogue. The
 // second roll enumerates the active slots, and the third one traverses the tier band.
 for(const [id,d] of Object.entries(GENERATED_ITEMS).filter(([,d])=>EQUIPMENT_SLOTS.includes(d.slot))){
  const classId=d.allowedClasses?.[0]||'warrior',slot=EQUIPMENT_SLOTS.indexOf(d.slot);
  const scope=Object.entries(GENERATED_ITEMS).filter(([,candidate])=>candidate.slot===d.slot&&Math.abs(candidate.level-d.level)<=5&&(!candidate.allowedClasses||candidate.allowedClasses.includes(classId)));
  const index=scope.findIndex(([candidate])=>candidate===id);
  assert.ok(index>=0,id);
  const jewelry=d.slot==='ring'||d.slot==='amulet';
  const rolls=[jewelry?0.00005:0.009,(slot+.5)/EQUIPMENT_SLOTS.length,(index+.5)/scope.length];
  if(jewelry)rolls.push(.52); // New jewelry has an independent bonus draw after selection.
  const loot=rollLoot({classId},{type:'equipment-audit',level:d.level},()=>rolls.shift());
  assert.deepEqual(loot,[{id,rarity:jewelry?'epic':'common',quantity:1,...(jewelry?{affix:'jewelDefense'}:{})}]);
  assert.equal(rolls.length,0);
 }
});
