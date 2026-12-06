import test from 'node:test';
import assert from 'node:assert/strict';
import {equipmentItemStats,equipmentRarity,equipmentStats,itemDefinition,itemName,equipItem,normalizeEquipmentItem} from '../js/equipment/items.js';
import {allowedGearRarities,LEGENDARY_AFFIXES} from '../js/equipment/rarity.js';
import {ARMOR_TIERS,LEVEL_TIERS,GENERATED_ITEMS} from '../js/equipment/catalog.js';
import {rollMonsterLoot} from '../js/monsters/loot.js';
import {createGroundDrops,groundLootState,pickupGroundDrop} from '../js/loot/groundLoot.js';
import {SharedStorage} from '../js/systems/storage.js';
import {merchantStock,buyEquipment} from '../js/systems/trading.js';
import {Save} from '../js/systems/save.js';
import {createCharacter} from '../js/characters/Character.js';

const item=(id,rarity,props)=>({id,rarity,...props});
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.00011,`expected ${expected}; got ${actual}`);
const reset=()=>{const map=new Map();globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};

test('level 56 catalogue extends existing IDs, three old naming locales, and no new helmets',()=>{
 assert.deepEqual(LEVEL_TIERS.slice(9),[48,52,56]);assert.deepEqual(ARMOR_TIERS.slice(9),[48,52,56]);
 for(const classId of ['archer','warrior','assassin','mage','paladin','cannoneer'])for(const [i,level]of LEVEL_TIERS.entries())assert.equal(GENERATED_ITEMS[`weapon_${classId}_${i}`].level,level);
 assert.equal(itemName({id:'weapon_archer_11'}),'Дуга затмения');assert.equal(itemName({id:'weapon_archer_11'},'es'),'Arco del eclipse');
 assert.equal(itemName({id:'chest_11'},'en'),'Solar Eclipse Chest armor');
 assert.equal(itemDefinition({id:'helmet_11'}),null);
});
test('rarity branches are restricted by slot and item level, without altering materials',()=>{
 assert.deepEqual(allowedGearRarities(itemDefinition({id:'chest_6'})),['common','epic','legendary']);
 assert.deepEqual(allowedGearRarities(itemDefinition({id:'weapon_archer_5'})),['common','uncommon','epic']);
 assert.deepEqual(allowedGearRarities(itemDefinition({id:'ring_11'})),['epic']);
 for(const [id,before,after]of [['chest_1','uncommon','epic'],['weapon_archer_1','rare','epic'],['weapon_archer_1','legendary','epic'],['amulet_9','legendary','epic'],['wolfFang','rare','rare']])assert.equal(equipmentRarity(item(id,before)),after);
});
test('10% rises by each supported step; affixes are separate from base stats',()=>{
 const w=(r,a)=>equipmentItemStats(item('weapon_archer_11',r,a),'archer');
 const base=w('common'),green=w('uncommon'),purple=w('epic'),gold=w('legendary',{affix:'critical20'});
 for(const key of ['attack','defense','maxHpBonus'])for(const [before,after]of [[base,green],[green,purple],[purple,gold]])close(after[key],before[key]*1.1);
 assert.equal(base.attackSpeedBonus,0);assert.equal(green.attackSpeedBonus,.01);
 assert.equal(green.criticalChance,0);assert.equal(purple.criticalChance,1);
 assert.equal(gold.criticalDamageBonus,.20);assert.equal(gold.lifeSteal,0);
 const a=(r,p)=>equipmentItemStats(item('chest_11',r,p),'archer');
 const first=a('common'),second=a('epic'),third=a('legendary',{affix:'vampirism2'});
 for(const key of ['defense','maxHpBonus']){close(second[key],first[key]*1.1);close(third[key],second[key]*1.1);}
 assert.equal(second.attackSpeedBonus,.005);assert.equal(second.criticalChance,.5);
 assert.equal(third.lifeSteal,.03);assert.equal(third.criticalDamageBonus,0);
});
test('class scaling is strictly ordered, and only the active equipped variant contributes',()=>{
 const order=['paladin','warrior','assassin','archer','mage','cannoneer'];
 const defense=order.map(c=>equipmentItemStats(item('chest_9','common'),c).defense);
 assert.ok(defense.every((d,i)=>!i||d<defense[i-1]));
 const attack=['cannoneer','mage','archer','assassin','warrior','paladin'].map(c=>equipmentItemStats(item(`weapon_${c}_9`,'common'),c).attack);
 assert.equal(attack[0],attack[1]);assert.ok(attack.slice(2).every((a,i)=>a<attack[i+1]));
 const h=createCharacter({classId:'archer',level:56,inventory:[item('weapon_archer_11','legendary',{affix:'critical10'})]});
 assert.equal(equipmentStats(h).criticalDamageBonus,0);const ref=h.inventory[0];assert.equal(equipItem(h,0).ok,true);assert.equal(h.equipment.weapon,ref);
 assert.equal(equipmentStats(h).criticalDamageBonus,.10);
});
test('gold monster reward rolls exactly one of four, is restricted to level requirements 30+, and persists across ground, bag, storage, and equip',()=>{
 reset();const h=createCharacter({level:56,classId:'archer',x:1000,y:1000});const world={boss:true,bossType:'world',level:56,loot:'none'};
 const sample=last=>{const r=[.99,.99,.99,.99,0,0,0,last];return rollMonsterLoot(h,world,()=>r.shift()??.99)[0];};
 const rolls=[0,.25,.5,.75].map(sample);
 assert.deepEqual(rolls.map(x=>x.affix),Object.keys(LEGENDARY_AFFIXES));assert.ok(rolls.every(i=>i.rarity==='legendary'&&itemDefinition(i).level>=30));
 const drop=rolls[3],time=Date.now(),corpse={id:'boss-test',x:1000,y:1000};
 const [id]=createGroundDrops(h,corpse,[drop],time,{now:time}).ids;assert.ok(id);assert.equal(Save.write(h,1),true);
 const loaded=createCharacter(Save.load(1));assert.equal(groundLootState(loaded).drops[id].item.affix,drop.affix);
 assert.equal(pickupGroundDrop(loaded,id,{now:time,save:()=>Save.write(loaded,1)}).ok,true);
 assert.equal(SharedStorage.transfer(loaded,'deposit',0,1).ok,true);
 assert.equal(SharedStorage.load()[0].affix,drop.affix);
 assert.equal(SharedStorage.transfer(loaded,'withdraw',0,1).ok,true);
 assert.equal(equipItem(loaded,0).ok,true);assert.equal(Save.write(loaded,1),true);
 assert.equal(Save.load(1).equipment.weapon.affix,drop.affix);
 assert.equal(equipmentStats(loaded).lifeSteal,.03);
 assert.equal(normalizeEquipmentItem(item('weapon_archer_11','legendary',{affix:'vampirism2'}),{rng:()=>0}).affix,drop.affix);
 assert.equal(normalizeEquipmentItem(item('chest_3','legendary',{affix:'vampirism2'})).affix,undefined);
});
test('merchant gold obeys level gates and does not reroll on reopen or repurchase; desert merchants stock level 56',()=>{
 const h=createCharacter({level:56,classId:'archer',gold:1e9});
 const vendor=(slot,maxLevel)=>({roles:['specialMerchant'],shopCategories:[slot],minLevel:1,maxLevel});
 assert.ok(merchantStock(h,vendor('weapon',25)).every(o=>o.rarity!=='legendary'));
 const shop=vendor('weapon',56),gold=merchantStock(h,shop).find(x=>x.rarity==='legendary');
 assert.equal(itemDefinition(gold).level,56);assert.ok(gold.affix);assert.equal(merchantStock(h,shop).find(x=>x.offerId===gold.offerId).affix,gold.affix);
 assert.equal(buyEquipment(h,shop,gold.offerId).ok,true);assert.equal(h.inventory.at(-1).affix,gold.affix);
 const armors=merchantStock(h,vendor('armor',56));assert.ok(armors.find(x=>x.id==='chest_11'));
 assert.ok(armors.filter(x=>['ring','amulet'].includes(itemDefinition(x).slot)).every(x=>x.rarity==='epic'));
});

test('actual Desert smiths offer the new tier when its level comes into stock',async()=>{
 const {getRegionContent}=await import('../js/world/regionContent.js');
 const npcs=getRegionContent('desert').npcs;
 const by=id=>npcs.find(n=>n.id===id);
 for(const [tier,level]of [[9,48],[10,52],[11,56]]){
  const h={level,classId:'archer'};
  for(const [npc,id]of [[by('desert-weaponsmith'),`weapon_archer_${tier}`],[by('desert-armorsmith'),`chest_${tier}`]]){
   assert.ok(npc);const stock=merchantStock(h,npc);const ordinary=stock.find(r=>r.id===id&&r.rarity==='common'),purple=stock.find(r=>r.id===id&&r.rarity==='epic');
   assert.ok(ordinary&&purple,id);assert.equal(purple.price,ordinary.price*4);
   assert.ok(stock.every(o=>o.rarity!=='legendary'));
  }
 }
});
