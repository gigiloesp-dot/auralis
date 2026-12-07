import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {GENERATED_ITEMS} from '../js/equipment/catalog.js';
import {CRAFTING_MATERIALS} from '../js/equipment/craftingMaterials.js';
import {itemDefinition} from '../js/equipment/items.js';
import {STACK_LIMIT} from '../js/equipment/stacking.js';
import {allowedGearRarities,LEGENDARY_AFFIXES} from '../js/equipment/rarity.js';
import {VIP_MERCHANTS} from '../js/npc/settlementVipMerchants.js';
import {craftingRecipes,craftPreview,craftItem} from '../js/systems/crafting.js';
import {equipmentPrice} from '../js/systems/trading.js';
import {Save} from '../js/systems/save.js';

const standard=category=>({region:'forest',role:'merchant',shopCategories:[category]});
const accepts=()=>true;
const stock=(r,additional=0)=>r.ingredients.flatMap(row=>Array.from({length:Math.ceil((row.quantity+additional)/STACK_LIMIT)},(_,i)=>({
 id:row.id,rarity:'common',quantity:Math.min(STACK_LIMIT,row.quantity+additional-i*STACK_LIMIT)
})));
const hero=(npc,r,more={})=>createCharacter({classId:'mage',level:1,region:npc.region,gold:r.gold,inventory:stock(r),...more});

test('each registered VIP crafts all existing eligible legendary weapons, shields and armor and nothing else',()=>{
 const expected=Object.entries(GENERATED_ITEMS).filter(([,def])=>allowedGearRarities(def).includes('legendary')).map(([id])=>id).sort();
 assert.equal(expected.length,66);
 for(const vip of VIP_MERCHANTS){
  const catalog=craftingRecipes(vip);assert.deepEqual(catalog.map(r=>r.item.id).sort(),expected);
  for(const r of catalog){
   const def=itemDefinition(r.item);
   assert.equal(r.item.rarity,'legendary');assert.ok(def.level>=30);
   assert.equal(r.category,['weapon','shield'].includes(def.slot)?'weapon':'armor');
   const purple=craftingRecipes(standard(r.category)).find(pr=>pr.item.id===r.item.id&&pr.item.rarity==='epic');
   assert.ok(purple&&r.gold>purple.gold);
   for(const ingredient of r.ingredients){
    const same=purple.ingredients.find(ir=>ir.id===ingredient.id);
    assert.ok(same&&ingredient.quantity>=same.quantity);
   }
   assert.ok(r.ingredients.find(x=>CRAFTING_MATERIALS[x.id].component==='seal')?.quantity>=2);
   assert.ok(r.gold>Math.floor(equipmentPrice(r.item)*.25));
  }
 }
 for(const category of ['weapon','armor','consumables'])assert.ok(craftingRecipes(standard(category)).every(r=>r.item.rarity!=='legendary'));
 for(const fake of [{...VIP_MERCHANTS[0],id:'counterfeit'},{...VIP_MERCHANTS[0],townId:'elsewhere'},{...VIP_MERCHANTS[0],region:'desert'},{...VIP_MERCHANTS[0],roles:['merchant']}])
  assert.deepEqual(craftingRecipes(fake),[]);
});

test('VIP quotes never roll a legendary effect; crafting rolls each one once and saves it permanently',()=>{
 const vip=VIP_MERCHANTS[0],recipe=craftingRecipes(vip).find(r=>r.item.id==='weapon_archer_11');
 assert.deepEqual(recipe.ingredients,[{id:'duneFiber',quantity:385},{id:'duneOre',quantity:203},{id:'duneSeal',quantity:6}]);
 const previous=globalThis.localStorage,map=new Map();
 globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 try{
  for(const [roll,affix] of [[.049,'critical10'],[.10,'critical20'],[.20,'vampirism1'],[.26,'vampirism2']]){
   const h=hero(vip,recipe),quote=craftPreview(h,vip,recipe.id);
   assert.equal(quote.ok,true);assert.equal(Object.hasOwn(quote.recipe.item,'affix'),false);
   assert.equal(h.inventory.some(i=>i.id===recipe.item.id),false);
   let count=0;
   const made=craftItem(h,vip,recipe.id,()=>Save.write(h,1),()=>{count++;return roll;});
   assert.equal(count,1);assert.equal(made.ok,true);
   assert.deepEqual(made.item,{...recipe.item,affix});assert.deepEqual(h.inventory,[made.item]);assert.equal(h.gold,0);
   assert.equal(h.level,1);assert.equal(h.classId,'mage');assert.deepEqual(LEGENDARY_AFFIXES[h.inventory[0].affix],LEGENDARY_AFFIXES[affix]);
   assert.deepEqual(createCharacter(Save.load(1)).inventory,[made.item]);
  }
 }finally{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous;}
});

test('wrong vendors and failed saves cannot grant or charge for a legendary',()=>{
 const vip=VIP_MERCHANTS[0],r=craftingRecipes(vip).find(r=>r.item.id==='shield_11');
 const h=hero(vip,r),inv=h.inventory,state=JSON.stringify(h),before=[];let calls=0;
 const draw=()=>{calls++;return .26;};
 for(const wrong of [standard('weapon'),{...vip,townId:'wrong'},{...vip,id:'spoof'},{...vip,region:'north'}]){
  assert.equal(craftPreview(h,wrong,r.id).reason,'invalid');
  assert.equal(craftItem(h,wrong,r.id,accepts,draw).reason,'invalid');
 }
 const standardId='weapon_archer_0:common';
 assert.equal(craftItem(h,vip,standardId,accepts,draw).reason,'invalid');
 assert.equal(craftItem({...h,gold:0},vip,r.id,accepts,draw).reason,'funds');
 assert.equal(craftItem({...h,inventory:[]},vip,r.id,accepts,draw).reason,'materials');
 assert.equal(calls,0);
 const saved=craftItem(h,vip,r.id,()=>{before.push(h.inventory[0]);return false;},draw);
 assert.equal(saved.reason,'storage');assert.equal(before[0].affix,'vampirism2');
 assert.equal(h.inventory,inv);assert.equal(JSON.stringify(h),state);
 const after=craftItem(h,vip,r.id,accepts,()=>0);
 assert.equal(after.item.affix,'critical10');assert.equal(h.inventory.length,1);
});

test('legendary crafting can free capacity by consuming stacks in a full bag',()=>{
 const vip=VIP_MERCHANTS[0],r=craftingRecipes(vip).find(r=>r.item.id==='shield_11');
 const stacks=stock(r,1),h=hero(vip,r,{inventory:[...stacks,...Array.from({length:60-stacks.length},()=>({id:'copperRing'}))]});
 assert.equal(h.inventory.length,60);
 assert.equal(craftItem(h,vip,r.id,accepts,()=>0).ok,true);
 assert.ok(h.inventory.length<60);
 assert.equal(h.inventory.at(-1).id,r.item.id);
 for(const need of r.ingredients)assert.equal(h.inventory.find(item=>item.id===need.id)?.quantity,1);
});
