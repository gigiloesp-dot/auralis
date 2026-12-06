import {test} from 'node:test';
import assert from 'node:assert/strict';
import {REFINEMENT_SCROLL_IDS,refinementRank,refinementRules} from '../js/equipment/refinement.js';
import {equipmentItemStats,ITEM_DEFS,itemName,normalizeEquipmentItem,weaponAttackRange} from '../js/equipment/items.js';
import {previewRefinement,commitRefinement} from '../js/systems/refinement.js';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';
import {SharedStorage} from '../js/systems/storage.js';

const weaponId=Object.keys(ITEM_DEFS).find(id=>ITEM_DEFS[id].slot==='weapon'&&ITEM_DEFS[id].level===56&&(ITEM_DEFS[id].allowedClasses?.includes('warrior')??true));
const weapon={id:weaponId,rarity:'legendary',affix:'vampirism2'};
const scroll=(category,quantity)=>({id:REFINEMENT_SCROLL_IDS[category],quantity});
const ward=(category,quantity)=>({id:category+'RefinementWard',quantity});
const stone={id:'refinementLuckyStone',quantity:1};
const bag=(index,expectedItem)=>({source:'bag',index,expectedItem});
const eq=slot=>({source:'equip',slot});
const fixed=value=>()=>value;

test('all chances, scrolls, protection costs and failure ranks match the approved rules',()=>{
 const chances={armor:[1,1,1,.95,.9,.8,.7,.55,.4,.3,.2,.125,.05],weapon:[1,1,1,.925,.85,.75,.65,.5,.35,.25,.15,.08,.01]};
 for(const [category,table] of Object.entries(chances)){
  for(let rank=0;rank<13;rank++){
   const rules=refinementRules(category,rank),next=rank+1;
   assert.equal(rules.chance,table[rank]);
   assert.equal(rules.next,next);
   assert.equal(rules.scrollsRequired,[1,1,1,1,1,1,1,1,1,1,2,3,5][rank]);
   assert.equal(rules.goldRequired,next===13?100000:0);
   assert.equal(rules.protectionsRequired,Math.max(0,next-4));
   assert.equal(rules.failureRank,next===13?11: Math.max(Math.min(rank,3),rank-2));
   const opt=refinementRules(category,rank,{useProtection:true,useLuckyStone:true});
   assert.equal(opt.chance,Math.min(1,(Math.round(table[rank]*1000)+100)/1000));
   if(next>=5)assert.equal(opt.failureRank,rank);
  }
  assert.equal(refinementRules(category,13),null);
 }
});

test('Lucky Stone adds exactly ten percentage points, capped at certainty',()=>{
 const lucky={useLuckyStone:true};
 assert.equal(refinementRules('weapon',12,lucky).chance,.11);
 assert.equal(refinementRules('armor',12,lucky).chance,.15);
 assert.equal(refinementRules('armor',3,lucky).chance,1);
});

test('+13 no protection drops one rank and deducts five scrolls and gold even on failure',()=>{
 const hero=createCharacter({gold:101000,inventory:[scroll('weapon',2),{...weapon,refinement:12},scroll('weapon',4)]});
 const index=hero.inventory.findIndex(item=>item.id===weaponId);
 const outcome=commitRefinement(hero,bag(index),{},fixed(true),fixed(.99));
 assert.equal(outcome.ok,true);assert.equal(outcome.success,false);assert.equal(outcome.rank,11);
 assert.equal(hero.gold,1000);assert.equal(hero.inventory.find(item=>item.id===REFINEMENT_SCROLL_IDS.weapon).quantity,1);
 assert.equal(hero.inventory.find(item=>item.id===weaponId),outcome.item);assert.equal(outcome.item.affix,weapon.affix);
});

test('wrong ward cannot protect; the matching type and one stone are consumed on a funded attempt',()=>{
 const hero=createCharacter({gold:100000,inventory:[{...weapon,refinement:12},scroll('weapon',5),ward('armor',9),stone]});
 const options={useProtection:true,useLuckyStone:true};
 assert.equal(previewRefinement(hero,bag(0),options).reason,'protection');
 hero.inventory.push(ward('weapon',9));
 const result=commitRefinement(hero,bag(0),options,fixed(true),fixed(.99));
 assert.equal(result.rank,12);assert.equal(result.success,false);
 assert.equal(hero.gold,0);assert.deepEqual(hero.inventory.map(i=>i.id),[weaponId,'armorRefinementWard']);
});

test('stats scale linearly and only the three approved attributes change; backpack upgrades leave character HP unchanged',()=>{
 const upgraded={...weapon,refinement:13};
 const before=equipmentItemStats(weapon,'warrior'),after=equipmentItemStats(upgraded,'warrior');
 const beforeRange=weaponAttackRange(weapon,'warrior'),afterRange=weaponAttackRange(upgraded,'warrior');
 for(const key of ['attack','defense','maxHpBonus'])assert.ok(Math.abs(after[key]-before[key]*1.26)<.0002);
 for(const key of ['attackSpeedBonus','criticalChance','criticalDamageBonus','lifeSteal'])assert.equal(after[key],before[key]);
 assert.ok(Math.abs(afterRange.max-beforeRange.max*1.26)<.0002);
 assert.equal(itemName(upgraded),'+13 '+itemName(weapon));
 const torso=Object.keys(ITEM_DEFS).find(id=>ITEM_DEFS[id].slot==='chest'&&ITEM_DEFS[id].level===56&&(ITEM_DEFS[id].allowedClasses?.includes('warrior')??true));
 const hero=createCharacter({classId:'warrior',level:56,inventory:[{id:torso,refinement:9},scroll('armor',3)]});
 const oldMax=hero.maxHp,oldHp=hero.hp;
 assert.equal(commitRefinement(hero,bag(0),{},fixed(true),fixed(0)).rank,10);
 assert.equal(hero.maxHp,oldMax);assert.equal(hero.hp,oldHp);
 assert.equal(commitRefinement(hero,bag(0),{},fixed(true),fixed(.99)).rank,8);
 assert.equal(hero.maxHp,oldMax);assert.equal(hero.hp,oldHp);
});

test('equipped targets are rejected without rolling, spending materials or saving',()=>{
 const hero=createCharacter({gold:100000,level:56,equipment:{weapon:{...weapon,refinement:12}},inventory:[scroll('weapon',5),ward('weapon',9),stone]});
 const snapshot=JSON.stringify(hero);
 const opts={useProtection:true,useLuckyStone:true};
 assert.equal(previewRefinement(hero,eq('weapon'),opts).reason,'equipped');
 assert.equal(commitRefinement(hero,eq('weapon'),opts,()=>assert.fail('save must not run'),()=>assert.fail('no roll')).reason,'equipped');
 assert.equal(JSON.stringify(hero),snapshot);
});

test('failed save rolls back actual deductions in the bag; stale item and jewelry fail validation',()=>{
 const hero=createCharacter({gold:100000,level:56,inventory:[scroll('weapon',5),ward('weapon',9),stone,{id:'copperRing'},{...weapon,refinement:12}]});
 const snapshot=JSON.stringify(hero),oldInventory=hero.inventory;
 assert.equal(previewRefinement(hero,bag(0,{})).reason,'stale');
 assert.equal(previewRefinement(hero,bag(3)).reason,'invalid');
 const opts={useProtection:true,useLuckyStone:true};
 let tried=false;
 const failed=commitRefinement(hero,bag(4),opts,()=>{tried=true;assert.equal(hero.gold,0);assert.equal(hero.inventory.length,2);throw Error('quota');},fixed(0));
 assert.equal(tried,true);assert.equal(failed.reason,'storage');assert.equal(JSON.stringify(hero),snapshot);
 assert.equal(hero.inventory,oldInventory);
 assert.equal(commitRefinement(hero,bag(4),opts,fixed(false),fixed(0)).reason,'storage');
 assert.equal(JSON.stringify(hero),snapshot);
});

test('old saves keep unrefined items unmodified; same-ID gear preserves independent ranks and affixes across storage and reload',()=>{
 const store=new Map();
 global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 try{
  const hero=createCharacter({inventory:[weapon,{...weapon,refinement:7,affix:'critical20'},{...weapon,refinement:12}]});
  assert.equal(Save.write(hero,1),true);
  assert.deepEqual(Save.load(1).inventory.map(refinementRank),[0,7,12]);
  assert.equal(Object.hasOwn(Save.load(1).inventory[0],'refinement'),false);
  assert.equal(SharedStorage.transfer(hero,'deposit',1,1).ok,true);
  const stored=SharedStorage.load()[0];assert.equal(stored.refinement,7);assert.equal(stored.affix,'critical20');
  assert.equal(SharedStorage.transfer(hero,'withdraw',0,1).ok,true);
  assert.deepEqual(Save.load(1).inventory.map(refinementRank),[0,12,7]);
  assert.equal(Save.load(1).inventory[2].affix,'critical20');
  assert.equal(normalizeEquipmentItem({...weapon,refinement:55.3}).refinement,13);
  assert.equal(normalizeEquipmentItem({id:'copperRing',refinement:9}).refinement,undefined);
 }finally{delete global.localStorage;}
});
