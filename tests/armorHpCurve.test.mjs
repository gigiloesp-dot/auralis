import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {ARMOR_TIERS,LEVEL_TIERS} from '../js/equipment/catalog.js';
import {equipmentItemStats,equipmentStats} from '../js/equipment/items.js';
import {maxResources} from '../js/systems/attributes.js';
import {Save} from '../js/systems/save.js';
import {previewRefinement} from '../js/systems/refinement.js';
import {equipFromBag,unequipFromSlot} from '../js/ui/equipmentUiActions.js';

const item=(id,rarity='common',refinement=0)=>({id,rarity,refinement,quantity:1});
const classes=['warrior','archer','mage','paladin','assassin','cannoneer'];
const slots=['chest','pants','gloves','boots'];
function set(classId,level,rarity,refinement=0){
 const armorTier=ARMOR_TIERS.findLastIndex(t=>t<=level),weaponTier=LEVEL_TIERS.findLastIndex(t=>t<=level);
 return Object.fromEntries([...slots,...(classId==='paladin'&&armorTier?['shield']:[])].map(slot=>[slot,item(slot+'_'+armorTier,rarity,refinement)])
  .concat([['weapon',item('weapon_'+classId+'_'+weaponTier,rarity,refinement)]]));
}
test('all classes reach about 3–4k HP on complete unrefined level-56 gear, without raising base HP or mana',()=>{
 for(const classId of classes){
  const naked=createCharacter({classId,level:56});
  assert.equal(naked.maxHp,760);
  for(const [rarity,expected,expectedPaladin] of [['common',3106,3314],['epic',3342,3571],['legendary',3600,3852]]){
   const h=createCharacter({classId,level:56,equipment:set(classId,56,rarity)});
   assert.equal(h.maxHp,classId==='paladin'?expectedPaladin:expected);
   assert.equal(h.maxMp,naked.maxMp);
  }
 }
});
test('health follows the actual armor tier, grows gradually, and does not change item attack, defense, or accessory scope',()=>{
 const naked=createCharacter({classId:'archer',level:1}),starter=createCharacter({classId:'archer',level:1,equipment:set('archer',1,'common')});
 assert.equal(naked.maxHp,100);assert.equal(starter.maxHp,111);
 let previous=0;
 for(const level of ARMOR_TIERS){
  const h=createCharacter({classId:'archer',level:56,equipment:set('archer',level,'epic')});
  assert.ok(h.maxHp>previous);previous=h.maxHp;
 }
 const low=set('archer',21,'epic'),old=createCharacter({classId:'archer',level:21,equipment:low}),higher=createCharacter({classId:'archer',level:56,equipment:low});
 assert.equal(old.maxHp,705);assert.equal(equipmentStats(old).maxHpBonus,equipmentStats(higher).maxHpBonus);
 assert.equal(equipmentItemStats(item('weapon_archer_11','epic')).maxHpBonus,14.9072);
 const chest=equipmentItemStats(item('chest_11','epic'),'archer');assert.equal(chest.defense,488.334);assert.equal(chest.attack,0);
 assert.equal(equipmentItemStats(item('ring_11','epic')).maxHpBonus,0);
});
test('new maximum applies to saved armor and enchant preview without healing from a gear swap',()=>{
 const saved=Save.normalize({x:1180,y:1200,classId:'paladin',level:56,hp:640,equipment:set('paladin',56,'epic')});
 const h=createCharacter(saved);
 assert.equal(h.hp,640);assert.equal(h.maxHp,3571);
 assert.ok(unequipFromSlot(h,'chest').ok);
 assert.equal(h.hp,640);assert.ok(h.maxHp<3571);
 h.inventory.push({id:'armorRefinementScroll',quantity:1});
 const preview=previewRefinement(h,{source:'bag',index:0});
 assert.ok(preview.ok);
 assert.ok(Math.abs(preview.after.maxHpBonus-preview.before.maxHpBonus*1.015)<.001);
 assert.ok(equipFromBag(h,0,()=>true).ok);
 assert.deepEqual([h.hp,h.maxHp],[640,maxResources(h).maxHp]);
 assert.equal(h.maxHp,3571);
 const maxed=createCharacter({classId:'paladin',level:56,equipment:set('paladin',56,'legendary',13)});
 assert.ok(maxed.maxHp>h.maxHp&&maxed.maxHp<4600);
});
