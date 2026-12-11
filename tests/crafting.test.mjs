import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CLASSES} from '../js/characters/classes.js';
import {createCharacter} from '../js/characters/Character.js';
import {GENERATED_ITEMS} from '../js/equipment/catalog.js';
import {CRAFTING_MATERIALS,CRAFT_COMPONENTS} from '../js/equipment/craftingMaterials.js';
import {itemDefinition,itemName} from '../js/equipment/items.js';
import {STACK_LIMIT} from '../js/equipment/stacking.js';
import {allowedGearRarities} from '../js/equipment/rarity.js';
import {rollCraftingMaterialDrop,CRAFT_DROP_RATES} from '../js/loot/craftingDrops.js';
import {groundDropDefinition} from '../js/loot/groundConsumables.js';
import {craftingRecipes,craftingSources,craftPreview,craftItem} from '../js/systems/crafting.js';
import {equipmentPrice} from '../js/systems/trading.js';
import {Save} from '../js/systems/save.js';
import {itemIcon} from '../js/ui/itemIcons.js';

const shop=category=>({region:'forest',role:'merchant',shopCategories:[category]});
const recipe=(category,id)=>craftingRecipes(shop(category)).find(r=>r.id===id);
const materials=(r,extra=0)=>r.ingredients.flatMap(row=>Array.from({length:Math.ceil((row.quantity+extra)/STACK_LIMIT)},(_,i)=>({
 id:row.id,rarity:'common',quantity:Math.min(STACK_LIMIT,row.quantity+extra-i*STACK_LIMIT)
})));
const store=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
const success=()=>true;

test('all canonical tiers have exclusive vendor categories and real non-legendary gear quality',()=>{
 const shops=['weapon','armor','consumables'],all=new Map();
 for(const category of shops)for(const r of craftingRecipes(shop(category))){
  assert.equal(r.category,category);assert.ok(r.classes.every(c=>Object.hasOwn(CLASSES,c)));
  assert.ok(!all.has(r.id));all.set(r.id,r);assert.ok(Object.isFrozen(r.ingredients));
  if(r.slot==='galaKey')continue; // Separate fragment and key contract in galaKeys.test.mjs.
  for(const entry of r.ingredients){assert.ok(Object.hasOwn(CRAFTING_MATERIALS,entry.id));assert.ok(entry.quantity>0&&(r.slot==='scroll'||entry.quantity%(CRAFTING_MATERIALS[entry.id].component==='seal'?2:7)===0));}
  const d=itemDefinition(r.item);assert.ok(d);
  if(d.slot){
   assert.ok(allowedGearRarities(d).includes(r.item.rarity));
   assert.ok(r.gold>Math.floor(equipmentPrice(r.item)*.25),'gold resale arbitrage prevented');
   assert.equal(d.level,r.level);
  }
  assert.notEqual(r.item.rarity,'legendary');assert.notEqual(r.slot,'helmet');
 }
 for(const [id,d]of Object.entries(GENERATED_ITEMS))if(d.slot!=='helmet')for(const q of allowedGearRarities(d).filter(r=>r!=='legendary'))assert.ok(all.has(id+':'+q));
 assert.deepEqual(craftingRecipes({role:'vipMerchant',region:'forest'}),[]);
 assert.deepEqual(craftingRecipes({role:'teleporter',region:'forest',shopCategories:['weapon']}),[]);
 assert.deepEqual(recipe('weapon','shield_11:epic').classes,['paladin']);
 assert.equal(recipe('armor','shield_11:epic'),undefined);
 for(const id of ['ring_5:epic','amulet_0:epic','weaponRefinementScroll:common','armorRefinementScroll:common'])assert.ok(recipe('consumables',id));
 assert.ok(recipe('weapon','weapon_archer_11:common').gold<recipe('weapon','weapon_archer_11:uncommon').gold);
 assert.ok(recipe('weapon','weapon_archer_11:uncommon').gold<recipe('weapon','weapon_archer_11:epic').gold);
 assert.equal(recipe('weapon','weapon_archer_11:epic').ingredients.find(x=>x.id==='duneSeal')?.quantity,4);
});
test('all new resources have identical bag/ground definitions, art and truthful source names in all locales',()=>{
 for(const [id,d]of Object.entries(CRAFTING_MATERIALS)){
  assert.equal(itemDefinition({id}),d);assert.equal(groundDropDefinition({id}),d);
  assert.match(readFileSync(new URL('../'+d.iconURL,import.meta.url),'utf8'),/^<svg/);
  assert.ok(itemIcon({id},d).includes(d.iconURL));
  for(const lang of ['ru','es','en'])assert.equal(itemName({id},lang),d.names[lang]);
  for(const source of craftingSources(id)){
   assert.equal(source.region,d.region);
   assert.ok(source.examples.length&&source.minLevel<=source.maxLevel);
   for(const lng of ['ru','es','en'])assert.ok(source.names[lng]&&source.examples.every(example=>example[lng]));
   assert.equal(source.chance,CRAFT_DROP_RATES[d.component==='seal'?source.type:d.component]);
  }
 }
 assert.deepEqual(craftingSources('__proto__'),[]);assert.deepEqual(craftingSources('wolfFang'),[]);
});
test('ordinary drops are common and more frequent; seals are exclusive rare rewards of verified boss types',()=>{
 const monster=bossType=>({key:'source:1',kind:bossType?{boss:true,bossType}:{}});
 const roll=(region,type,p,q=.99)=>rollCraftingMaterialDrop(monster(type),1000,region,(k,t,s)=>s==='craft-quantity'?q:p);
 for(const [region,part] of Object.entries(CRAFT_COMPONENTS)){
  assert.deepEqual(roll(region,null,0),[{id:part.ore,rarity:'common',quantity:3}]);
  assert.deepEqual(roll(region,null,.34,0),[{id:part.fiber,rarity:'common',quantity:2}]);
  assert.deepEqual(roll(region,null,.55),[]);
  for(const type of ['mini','dungeon','world']){
   assert.deepEqual(roll(region,type,CRAFT_DROP_RATES[type]-.000001),[{id:part.seal,rarity:'common',quantity:1}]);
   assert.deepEqual(roll(region,type,CRAFT_DROP_RATES[type]),[]);
  }
  assert.deepEqual(roll(region,'arena',0),[]);
 }
 assert.deepEqual(roll('arena',null,0),[]);
});
test('crafting checks actual bags and payment, accepts the choice of another class and persists once',()=>{
 const npc=shop('weapon'),r=recipe('weapon','weapon_warrior_11:epic');
 const h=createCharacter({classId:'archer',level:1,gold:r.gold+4,inventory:materials(r),equipment:{weapon:{id:'weapon_archer_0'}}});
 const old=globalThis.localStorage;globalThis.localStorage=store();
 try{
  const snapshot=JSON.stringify(h),quote=craftPreview(h,npc,r.id);
  assert.equal(quote.ok,true);assert.equal(quote.ownedGold,r.gold+4);
  assert.deepEqual(quote.ingredients,r.ingredients.map(x=>({...x,owned:x.quantity})));
  assert.equal(JSON.stringify(h),snapshot);
  let commits=0;
  const result=craftItem(h,npc,r.id,()=>{commits++;return Save.write(h,1);});
  assert.equal(result.ok,true);assert.equal(commits,1);assert.equal(h.gold,4);
  assert.deepEqual(h.inventory,[r.item]);assert.equal(h.equipment.weapon.id,'weapon_archer_0');
  assert.deepEqual(Save.load(1).inventory,[r.item]);
  assert.equal(craftItem(h,npc,r.id,()=>{throw Error('must not save');}).reason,'materials');
 }finally{if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;}
});
test('failed save, full backpacks, insufficient funds, fake IDs, invalid shops and repeat clicks never spend',()=>{
 const npc=shop('weapon'),r=recipe('weapon','weapon_archer_0:common');
 const h=createCharacter({gold:r.gold,inventory:[...materials(r),...Array.from({length:58},()=>({id:'copperRing'}))]});
 for(const save of [()=>false,()=>{throw Error('quota');}]){
  const inv=h.inventory,before=JSON.stringify(h);
  assert.equal(craftItem(h,npc,r.id,save).reason,'storage');
  assert.equal(h.inventory,inv);assert.equal(JSON.stringify(h),before);
 }
 assert.equal(craftItem(h,shop('armor'),r.id,success).reason,'invalid');
 assert.equal(craftItem({...h,hp:0},npc,r.id,success).reason,'invalid');
 assert.equal(craftItem({...h,region:'north'},npc,r.id,success).reason,'invalid');
 assert.equal(craftItem(h,npc,r.item.id+':legendary',success).reason,'invalid');
 assert.equal(craftItem({...h,gold:0},npc,r.id,success).reason,'funds');
 const clutter=createCharacter({gold:r.gold,inventory:[...materials(r,1),...Array.from({length:58},()=>({id:'copperRing'}))]});
 const before=JSON.stringify(clutter);assert.equal(craftItem(clutter,npc,r.id,success).reason,'full');assert.equal(JSON.stringify(clutter),before);
 clutter.bagExtraRows=1;
 assert.equal(craftItem(clutter,npc,r.id,()=>{assert.equal(craftItem(clutter,npc,r.id,success).reason,'invalid');return true;}).ok,true);
 assert.equal(clutter.inventory.length,61);
});
test('consumable workshop retains both original scroll recipes and every jewelry tier',()=>{
 const stock=craftingRecipes(shop('consumables'));
 assert.deepEqual([...new Set(stock.filter(r=>r.slot==='amulet').map(r=>r.level))].sort((a,b)=>a-b),[1,5,9,14,21,28,32,37,42,48,52,56]);
 assert.deepEqual(stock.filter(r=>r.slot==='ring').map(r=>r.level),stock.filter(r=>r.slot==='amulet').map(r=>r.level));
 assert.deepEqual(stock.filter(r=>r.slot==='scroll').sort((a,b)=>a.gold-b.gold).map(r=>[r.gold,...r.ingredients.map(row=>row.quantity)]),[[4300,10,6],[7300,16,10]]);
});
test('a refinement scroll crafts into an existing stack and does not change refinement rank',()=>{
 const npc=shop('consumables'),r=recipe('consumables','armorRefinementScroll:common');
 const h=createCharacter({gold:r.gold,inventory:[...materials(r),{...r.item,quantity:99}]});
 assert.equal(craftItem(h,npc,r.id,success).ok,true);assert.deepEqual(h.inventory,[{...r.item,quantity:100}]);
});

test('ordinary ingredients scale ×7 and boss seals ×2; large quotes use legal stacks',()=>{
 const npc=shop('weapon'),start=recipe('weapon','weapon_archer_0:common');
 assert.deepEqual(start.ingredients,[{id:'groveFiber',quantity:49},{id:'groveOre',quantity:21}]);
 assert.equal(start.gold,45);
 assert.deepEqual(recipe('consumables','weaponRefinementScroll:common').ingredients,[
  {id:'groveFiber',quantity:16},{id:'groveOre',quantity:10}
 ]);
 assert.equal(recipe('consumables','weaponRefinementScroll:common').gold,7300);
 const max=recipe('weapon','weapon_archer_11:epic');
 assert.deepEqual(max.ingredients,[{id:'duneFiber',quantity:273},{id:'duneOre',quantity:126},{id:'duneSeal',quantity:4}]);
 const inventory=materials(max),h=createCharacter({gold:max.gold,inventory});
 assert.ok(inventory.length>max.ingredients.length&&inventory.every(row=>row.quantity<=STACK_LIMIT));
 const quote=craftPreview(h,npc,max.id);
 assert.equal(quote.ok,true);
 h.inventory.findLast(row=>row.id==='duneFiber').quantity--;
 assert.equal(craftItem(h,npc,max.id,()=>{throw Error('short materials must not save');}).reason,'materials');
 assert.equal(h.gold,max.gold);
 h.inventory.findLast(row=>row.id==='duneFiber').quantity++;
 assert.equal(craftItem(h,npc,max.id,success).ok,true);
 assert.deepEqual(h.inventory,[max.item]);
});
