import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {equipmentItemStats,equipmentStats,equipItem,itemDefinition} from '../js/equipment/items.js';
import {rollJewelryAffix} from '../js/equipment/rarity.js';
import {galaJewelryId} from '../js/equipment/galaJewelry.js';
import {rollMonsterLoot} from '../js/monsters/loot.js';
import {createGroundDrops,pickupGroundDrop} from '../js/loot/groundLoot.js';
import {testGearOptions,testGearPatch} from '../js/systems/testGear.js';
import {Save} from '../js/systems/save.js';

const rolls=[
 [.01,'critical10','criticalDamageBonus',.10],[.10,'critical20','criticalDamageBonus',.20],
 [.16,'vampirism1','lifeSteal',.015],[.24,'vampirism2','lifeSteal',.03],
 [.32,'jewelAttack','attack',16],[.52,'jewelDefense','defense',34],
 [.68,'speed3','attackSpeedBonus',.03],[.78,'speed5','attackSpeedBonus',.05]
];
test('ordinary drop and test grant produce the same real bonuses on either jewelry slot, including min/max speed and rare affixes',()=>{
 for(const slot of ['ring','amulet'])for(const [draw,affix,stat,value] of rolls){
  const hero=createCharacter({name:'Tester',classId:'mage',level:56,x:200,y:200});
  const id=slot+'_11',def=itemDefinition({id});
  const calls=[0,slot==='ring'?.65:.80,.99,draw];
  const [loot]=rollMonsterLoot(hero,{loot:'snake',level:56},()=>calls.shift());
  const grant=testGearPatch(hero,id,'epic',()=>draw).patch.inventory.at(-1);
  assert.deepEqual(loot,{...grant,quantity:1});assert.equal(grant.affix,affix);
  assert.equal(equipmentItemStats(grant,hero)[stat],value+(stat==='attack'?def.attack:0));
  assert.ok(equipmentItemStats(grant,hero).attack>=def.attack);
 }
 let rare=0,plain=0;
 for(let i=0;i<10000;i++){
  const affix=rollJewelryAffix((i+.5)/10000);
  if(/^(critical|vampirism)/.test(affix))rare++;
  if(!affix)plain++;
 }
 assert.equal(rare,3000);assert.equal(plain,1750);
 for(const slot of ['ring','amulet']){
  const hero=createCharacter({name:'Tester',classId:'mage',level:56});
  const id=slot+'_11',after=testGearPatch(hero,id,'epic',()=>.95).patch.inventory.at(-1);
  assert.equal(Object.hasOwn(after,'affix'),false);
  assert.equal(equipmentItemStats(after,hero).attack,itemDefinition(after).attack);
  const calls=[0,slot==='ring'?.65:.80,.99,.95];
  const [loot]=rollMonsterLoot(hero,{loot:'snake',level:56},()=>calls.shift());
  assert.deepEqual(loot,{...after,quantity:1});
 }
});
test('affixes survive actual ground save and pickup, both ring slots, and equipped save; plain legacy remains plain',()=>{
 const now=Date.now(),hero=createCharacter({name:'Tester',region:'forest',level:56,x:200,y:200}),
  items=['ring_11','ring_11','amulet_11'].map((id,i)=>testGearPatch(hero,id,'epic',()=>[.16,.52,.78][i]).patch.inventory.at(-1));
 const emitted=createGroundDrops(hero,{key:'forest:affixed',x:200,y:200},items,now,{now});
 assert.ok(emitted.ok);
 const loaded=Save.normalize(hero);
 for(const id of emitted.ids)assert.ok(pickupGroundDrop(loaded,id,{now,save:()=>true}).ok);
 for(const item of items)assert.ok(equipItem(loaded,loaded.inventory.findIndex(i=>i.id===item.id&&i.affix===item.affix)).ok);
 const reloaded=Save.normalize(loaded);
 assert.equal(reloaded.equipment.ring.affix,'vampirism1');
 assert.equal(reloaded.equipment.ring2.affix,'jewelDefense');
 assert.equal(reloaded.equipment.amulet.affix,'speed5');
 assert.equal(equipmentStats(reloaded).lifeSteal,.015);
 assert.equal(equipmentStats(reloaded).defense,34);
 assert.equal(equipmentStats(reloaded).attackSpeedBonus,.05);
 const old=createCharacter({level:56,inventory:[{id:'ring_11',rarity:'epic'}]});
 assert.equal(Save.normalize(old).inventory.find(i=>i.id==='ring_11').affix,undefined);
});
test('test options include Gala samples at each actual tier and use the exact boss jewelry effect table',()=>{
 const hero=createCharacter({name:'Tester',level:56});
 for(const slot of ['ring','amulet'])for(const level of [40,46,54]){
  const id=galaJewelryId(level,slot,'plain');
  assert.ok(testGearOptions(hero,slot).some(o=>o.id===id));
  for(const [sample,effect] of [[.1,'attacking'],[.3,'guarding'],[.5,'swift'],[.62,'plain'],[.8,'draining'],[.9,'sundering']]){
   const item=testGearPatch(hero,id,'epic',()=>sample).patch.inventory.at(-1);
   assert.equal(item.id,galaJewelryId(level,slot,effect));
   assert.ok(equipmentItemStats(item,hero).attack>=itemDefinition(item).attack);
  }
 }
});
