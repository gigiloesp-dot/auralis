import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {derivedAttributes} from '../js/systems/attributes.js';
import {equipmentStats,itemDefinition,INVENTORY_CAPACITY} from '../js/equipment/items.js';
import {EQUIPMENT_SLOTS} from '../js/equipment/armor.js';
import {equipmentSummary,equipmentCandidateReason,equipFromBag,unequipFromSlot} from '../js/ui/equipmentUiActions.js';
import {equipmentText,equipmentSlotName} from '../js/ui/equipmentText.js';
const item=(id,rarity='common')=>({id,rarity,quantity:1});
const h=(classId='warrior')=>createCharacter({classId,level:56,equipment:{weapon:item('weapon_'+classId+'_0')},inventory:[item('weapon_'+classId+'_1','rare'),item('wolfFang')]});
for(const cls of ['warrior','archer','mage','paladin','assassin','cannoneer']){
 test(cls+': equip/swap/unequip uses actual catalogue and exactly preserves item ownership',()=>{
  const hero=h(cls),old=hero.equipment.weapon,newItem=hero.inventory[0],material=hero.inventory[1];
  const before=structuredClone(hero);assert.equal(equipFromBag(hero,0,()=>true).ok,true);assert.equal(hero.equipment.weapon,newItem);assert.deepEqual(hero.inventory,[material,old]);
  assert.equal(unequipFromSlot(hero,'weapon',()=>true).ok,true);assert.equal(hero.equipment.weapon,undefined);assert.equal(hero.inventory.at(-1),newItem);
  for(const k of ['quests','level','xp','stats','skillPoints','learnedSkills','skillSlots'])assert.deepEqual(hero[k],before[k],k+' unchanged');
 });
 test(cls+': failed or throwing durable writes restore exact references and do not duplicate gear',()=>{
  for(const failure of [false,'throw']){const hero=h(cls),inv=hero.inventory,gear=hero.equipment,old=gear.weapon,next=inv[0],before=structuredClone(hero);
   const saved=()=>{assert.equal(hero.equipment.weapon,next);if(failure==='throw')throw Error('quota');return false;};
   assert.equal(equipFromBag(hero,0,saved).reason,'save');assert.equal(hero.inventory,inv);assert.equal(hero.equipment,gear);assert.equal(hero.equipment.weapon,old);assert.equal(hero.inventory[0],next);assert.deepEqual(hero,before);
  }
 });
 test(cls+': read-only character totals reuse existing derived and equipment stat functions',()=>{
  const hero=h(cls),before=structuredClone(hero),base=derivedAttributes(hero),gear=equipmentStats(hero),actual=equipmentSummary(hero);
  assert.deepEqual(actual,{...base,physicalAttack:base.physicalAttack+gear.attack,magicAttack:base.magicAttack+gear.attack,defense:base.defense+gear.defense,criticalChance:base.criticalChance+gear.criticalChance,attackSpeedBonus:base.attackSpeedBonus+gear.attackSpeedBonus,criticalDamageBonus:gear.criticalDamageBonus,lifeSteal:gear.lifeSteal});assert.deepEqual(hero,before);
 });
}
test('full bag blocks unequip while in-place equipment swap remains valid',()=>{
 const hero=h();hero.inventory=Array.from({length:INVENTORY_CAPACITY},()=>item('wolfFang'));const old=hero.equipment.weapon,before=structuredClone(hero);
 let writes=0;assert.equal(unequipFromSlot(hero,'weapon',()=>{writes++;return true;}).reason,'full');assert.equal(writes,0);assert.equal(hero.equipment.weapon,old);assert.deepEqual(hero,before);
 hero.inventory[13]=item('weapon_warrior_1');assert.equal(equipFromBag(hero,13,()=>true).ok,true);assert.equal(hero.inventory.length,INVENTORY_CAPACITY);assert.equal(hero.inventory.at(-1),old);
});
test('invalid class, level, material and missing slots cannot change or save equipment',()=>{
 const hero=h('mage');hero.level=1;hero.inventory=[item('weapon_warrior_1'),item('weapon_mage_1'),item('wolfFang'),item('shield_1')];const before=structuredClone(hero);let writes=0;const save=()=>{writes++;return true;};
 assert.equal(equipFromBag(hero,0,save).reason,'level');assert.equal(equipFromBag(hero,1,save).reason,'level');assert.equal(equipFromBag(hero,2,save).reason,'notEquipment');hero.level=56;
 assert.equal(equipmentCandidateReason(hero,hero.inventory[0],'weapon'),'class');assert.equal(equipmentCandidateReason(hero,hero.inventory[3],'shield'),'class');assert.equal(equipFromBag(hero,0,save).reason,'class');assert.equal(equipFromBag(hero,3,save).reason,'class');assert.equal(unequipFromSlot(hero,'shield',save).reason,'missing');hero.level=before.level;assert.equal(writes,0);assert.deepEqual(hero,before);
});
test('unequip failure preserves the equipped object, inventory and returned item once',()=>{
 const hero=h(),before=structuredClone(hero),old=hero.equipment.weapon,inv=hero.inventory;
 assert.equal(unequipFromSlot(hero,'weapon',()=>false).reason,'save');assert.deepEqual(hero,before);assert.equal(hero.equipment.weapon,old);assert.equal(hero.inventory,inv);
 assert.equal(unequipFromSlot(hero,'weapon',()=>true).ok,true);assert.equal(unequipFromSlot(hero,'weapon',()=>true).reason,'missing');assert.equal(hero.inventory.filter(x=>x===old).length,1);
});
test('all eight active slots have localized names; no model slots are invented',()=>{
 assert.deepEqual(EQUIPMENT_SLOTS,['weapon','chest','gloves','pants','boots','ring','amulet','shield']);
 for(const lang of ['ru','en','es']){for(const slot of EQUIPMENT_SLOTS)assert.notEqual(equipmentSlotName(slot,lang),slot);assert.ok(equipmentText(lang).title);if(lang!=='ru')for(const value of Object.values(equipmentText(lang)))assert.doesNotMatch(value,/[А-Яа-яЁё]/);}
 assert.deepEqual(itemDefinition(item('shield_1')).allowedClasses,['paladin']);
});

test('preview shutdown releases each GPU object and lease exactly once',async()=>{
 const {EquipmentPreview}=await import('../js/ui/EquipmentPreview.js');const calls={actor:0,root:0,texture:0};const record=Object.fromEntries(Object.keys(calls).map(key=>[key,{destroy(){calls[key]++;}}])),view={resources:record};
 EquipmentPreview.prototype.release.call(view,record);EquipmentPreview.prototype.release.call(view,record);assert.deepEqual(calls,{actor:1,root:1,texture:1});assert.equal(view.resources,null);
});

test('all eight real slots support independent replacement and removal without changing their catalogue',()=>{
 const ids=['weapon_paladin_1','chest_0','gloves_0','pants_0','boots_0','ring_0','amulet_0','shield_1'];const hero=createCharacter({classId:'paladin',level:56,equipment:{},inventory:ids.map(id=>item(id,'rare'))});const objects=[...hero.inventory];
 for(const slot of EQUIPMENT_SLOTS){const index=hero.inventory.findIndex(i=>itemDefinition(i).slot===slot);assert.ok(index>=0);assert.equal(equipFromBag(hero,index,()=>true).ok,true);assert.equal(itemDefinition(hero.equipment[slot]).slot,slot);}
 assert.deepEqual(Object.keys(hero.equipment),EQUIPMENT_SLOTS);assert.equal(hero.inventory.length,0);
 for(const slot of EQUIPMENT_SLOTS)assert.equal(unequipFromSlot(hero,slot,()=>true).ok,true);
 assert.deepEqual(hero.equipment,{});assert.deepEqual(hero.inventory,objects);assert.equal(new Set(hero.inventory).size,8);
});

test('two ring positions have independent stats, replacements, saves, and removal',async()=>{
 const {equipmentStats,retireEquippedHeadgear}=await import('../js/equipment/items.js');
 const hero=createCharacter({classId:'archer',level:56,equipment:{},inventory:['ring_0','ring_1','ring_2'].map(id=>item(id,'epic'))});
 assert.equal(equipFromBag(hero,0,()=>true).slot,'ring');
 const first=equipmentStats(hero).attack;
 assert.equal(equipFromBag(hero,0,()=>true).slot,'ring2');
 assert.ok(equipmentStats(hero).attack>first);
 const saved=JSON.parse(JSON.stringify(hero));
 assert.deepEqual(retireEquippedHeadgear(saved.equipment,saved.inventory).equipment,hero.equipment);
 assert.equal(equipFromBag(hero,0,()=>false,'ring2').reason,'save');
 assert.deepEqual(hero.equipment,saved.equipment);
 assert.equal(equipmentCandidateReason(hero,hero.inventory[0],'ring2'),null);
 assert.equal(equipFromBag(hero,0,()=>true,'ring2').slot,'ring2');
 assert.equal(hero.equipment.ring.id,'ring_0');
 assert.equal(hero.equipment.ring2.id,'ring_2');
 assert.equal(unequipFromSlot(hero,'ring2',()=>true).ok,true);
 assert.equal(equipmentStats(hero).attack,first);
});

test('swordsman cannot equip another shield, but can safely remove a legacy one',()=>{
 const hero=createCharacter({classId:'warrior',level:56,equipment:{shield:item('shield_1','epic')},inventory:[item('shield_2','epic')]});
 assert.equal(equipFromBag(hero,0,()=>true).reason,'class');
 assert.equal(unequipFromSlot(hero,'shield',()=>true).ok,true);
 assert.equal(hero.inventory.some(i=>i.id==='shield_1'),true);
});
