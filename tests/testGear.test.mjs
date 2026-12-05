import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {testGearOptions,testGearPatch,testLevelPatch,isGearTestHost,commitGearTest} from '../js/systems/testGear.js';
import {INVENTORY_CAPACITY} from '../js/equipment/items.js';

test('only the exact deployed master-test host can activate tests',()=>{
 assert.equal(isGearTestHost('auralis-master-test.alertpine18.chatgpt.site'),true);
 for(const hostname of ['auralis-alpha-test.alertpine18.chatgpt.site','localhost','auralis-master-test.alertpine18.chatgpt.site.example.com',''])assert.equal(isGearTestHost(hostname),false);
 assert.equal(commitGearTest(null,()=>{throw Error('must not run');}),'invalid');
});
test('all classes can preview every in-class level including 56 with legal rarities only',()=>{
 for(const classId of ['archer','assassin','cannoneer','mage','paladin','warrior']){
  const hero=createCharacter({classId,level:12,skillPoints:4,attributePoints:1});
  assert.equal(hero.level,12);
  const patch=testLevelPatch(hero);
  assert.equal(patch.level,56);assert.equal(patch.skillPoints,92);assert.equal(patch.attributePoints,133);
  assert.equal(patch.hp,patch.maxHp);assert.equal(patch.mp,patch.maxMp);
  assert.equal(testLevelPatch({...hero,...patch}),null);
  const options=testGearOptions(hero,'weapon');
  assert.equal(options.filter(o=>o.id.startsWith('weapon_'+classId+'_')).length,12);
  assert.ok(options.some(o=>o.level===56&&o.rarities.includes('legendary')));
  assert.ok(options.filter(o=>o.level<30).every(o=>!o.rarities.includes('legendary')));
  const id='weapon_'+classId+'_11',after=testGearPatch(hero,id,'legendary').patch.inventory;
  assert.equal(after[0].id,id);assert.equal(after[0].rarity,'legendary');assert.ok(after[0].affix);
  assert.deepEqual(hero.inventory,[]);assert.deepEqual(testGearOptions(hero,'helmet'),[]);
  assert.equal(testGearPatch(hero,'ring_11','legendary').error,'invalid');
  assert.equal(testGearPatch(hero,'weapon_'+classId+'_0','legendary').error,'invalid');
 }
});
test('refuses incompatible equipment and full backpacks without modifying inventory',()=>{
 const h=createCharacter({classId:'mage'});
 assert.equal(testGearPatch(h,'weapon_archer_11','common').error,'invalid');
 assert.equal(testGearPatch(h,'shield_11','epic').error,'invalid');
 h.inventory=Array.from({length:INVENTORY_CAPACITY},()=>({id:'pants_0',rarity:'common'}));
 assert.equal(testGearPatch(h,'pants_11','epic').error,'full');
 assert.ok(h.inventory.every(i=>i.id==='pants_0'));
});
