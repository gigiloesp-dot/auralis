import test from 'node:test';
import assert from 'node:assert/strict';
import {GALA_KEY_TIERS} from '../js/equipment/galaKeys.js';
import {createCatacombContent,CATACOMB_MINION_RESPAWN_MS,CATACOMB_BOSS_RESPAWN_MS} from '../js/dungeons/catacombData.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {rollGalaKeyPartDrop} from '../js/loot/galaKeyDrops.js';
import {groundDropDefinition} from '../js/loot/groundConsumables.js';
import {craftPreview,craftItem,craftingRecipes,craftingSources} from '../js/systems/crafting.js';
import {createCharacter} from '../js/characters/Character.js';
import {itemDefinition,itemName} from '../js/equipment/items.js';
import {itemIcon} from '../js/ui/itemIcons.js';
import {Save} from '../js/systems/save.js';
const at=1700000000000;
const merchant={region:'forest',role:'merchant',shopCategories:['consumables']};
test('each floor-five boss has a different fragment, with exact exclusive 5%/15%/80% rates',()=>{
 assert.deepEqual(GALA_KEY_TIERS.map(t=>t.level),[40,46,54]);
 for(const tier of GALA_KEY_TIERS){
  const c=createCatacombContent(tier.catacomb,5),boss=c.bosses[0],monster={...boss,key:c.id+':'+boss.id,kind:monsterKind(boss)};
  assert.equal(monster.kind.respawnMs,600000);
  assert.equal(monsterKind(c.camps[0].spawns[0]).respawnMs,180000);
  assert.equal(CATACOMB_BOSS_RESPAWN_MS,600000);assert.equal(CATACOMB_MINION_RESPAWN_MS,180000);
  for(const [chance,quantity] of [[0,2],[.04999,2],[.05,1],[.19999,1],[.20,0],[.9,0]]){
   const drops=rollGalaKeyPartDrop(monster,at,c,()=>chance);
   assert.deepEqual(drops,quantity?[{id:tier.part,rarity:'common',quantity}]:[]);
  }
  assert.deepEqual(rollGalaKeyPartDrop({...monster,kind:{...monster.kind,boss:false}},at,c,()=>0),[]);
  assert.deepEqual(rollGalaKeyPartDrop(monster,at,createCatacombContent(tier.catacomb,4),()=>0),[]);
  assert.deepEqual(rollGalaKeyPartDrop(monster,at,{...c,farmCatacomb:false},()=>0),[]);
  assert.deepEqual(rollGalaKeyPartDrop({...monster,id:'viper-warden'},at,c,()=>0),[]);
 }
});
test('four matching fragments create one key only at consumables vendors, free and save-safe',()=>{
 for(const tier of GALA_KEY_TIERS){
  const recipe=craftingRecipes(merchant).find(r=>r.item.id===tier.key),wrong=GALA_KEY_TIERS.find(x=>x!==tier);
  assert.deepEqual(recipe.ingredients,[{id:tier.part,quantity:4}]);
  assert.equal(recipe.level,tier.level);
  const fragments=[{id:tier.part,rarity:'common',quantity:3},{id:wrong.part,rarity:'common',quantity:4}];
  const h=createCharacter({name:'KeyQA',inventory:fragments,gold:370});
  assert.equal(craftPreview(h,merchant,recipe.id).reason,'materials');
  assert.equal(craftPreview(h,{...merchant,shopCategories:['weapon']},recipe.id).reason,'invalid');
  h.inventory[0].quantity=5;
  assert.equal(craftItem(h,merchant,recipe.id,()=>false).reason,'storage');
  assert.equal(h.inventory[0].quantity,5);
  assert.ok(craftItem(h,merchant,recipe.id,()=>true).ok);
  assert.equal(h.gold,370);assert.equal(h.inventory.find(x=>x.id===tier.part).quantity,1);
  assert.equal(h.inventory.find(x=>x.id===wrong.part).quantity,4);
  const saved=Save.normalize(h);
  for(const id of [tier.part,tier.key]){
   assert.ok(saved.inventory.some(x=>x.id===id));assert.equal(groundDropDefinition({id}),itemDefinition({id}));
   assert.match(itemName({id},'ru'),new RegExp(tier.level));
   assert.ok(itemIcon({id},itemDefinition({id})).includes(tier.color));
  }
  assert.deepEqual(craftingSources(tier.part).map(({region,quantity,chance})=>({region,quantity,chance})),
   [{region:tier.region,quantity:1,chance:.15},{region:tier.region,quantity:2,chance:.05}]);
 }
});
