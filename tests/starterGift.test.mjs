import test from 'node:test';
import assert from 'node:assert/strict';
import {CLASSES} from '../js/characters/classes.js';
import {createCharacter} from '../js/characters/Character.js';
import {equipItem,itemDefinition,INVENTORY_CAPACITY} from '../js/equipment/items.js';
import {Save} from '../js/systems/save.js';
import {STARTER_GIFT_LEVELS,claimStarterGift,nextStarterGift} from '../js/systems/starterGift.js';
import {starterGiftIcon,starterGiftText} from '../js/ui/starterGiftPresentation.js';

const item=id=>({id,quantity:1,rarity:'common'});
const ok=()=>true;

test('all six classes receive existing level-one gear and 5 of each potion, without auto-equipping',()=>{
 for(const classId of Object.keys(CLASSES)){
  const oldGear={amulet:{...item('amulet_0'),rarity:'epic'}};
  const h=createCharacter({classId,equipment:oldGear,potions:{hp:0,mp:2}});
  const r=claimStarterGift(h,0,ok);
  assert.equal(r.ok,true);
  assert.deepEqual(h.equipment,oldGear);
  assert.deepEqual(h.inventory,['chest_0','gloves_0','pants_0','boots_0','weapon_'+classId+'_0',...(classId==='paladin'?['paladinStarterShield']:[])].map(item));
  assert.deepEqual(h.potions,{hp:5,mp:7});
  for(const entry of r.reward.items)assert.equal(itemDefinition(entry).level,1);
  assert.equal(equipItem(h,4).ok,true);
  assert.equal(h.equipment.weapon.id,'weapon_'+classId+'_0');
  assert.equal(nextStarterGift(h).level,5);
 }
});
test('rewards follow all five level gates and add only the correct gold, potions and gear',()=>{
 const h=createCharacter({classId:'archer',gold:100,potions:{hp:1,mp:2}});
 for(const [stage,level] of STARTER_GIFT_LEVELS.entries()){
  assert.equal(nextStarterGift(h).level,level);
  if(stage){
   h.level=level-1;assert.deepEqual(claimStarterGift(h,stage,ok),{ok:false,reason:'level'});
  }
  h.level=level;
  assert.equal(claimStarterGift(h,stage,ok).ok,true);
  assert.deepEqual(claimStarterGift(h,stage,ok),{ok:false,reason:'invalid'});
 }
 assert.equal(nextStarterGift(h),null);
 assert.deepEqual(h.potions,{hp:31,mp:32});
 assert.equal(h.gold,10100);
 assert.deepEqual(h.inventory.slice(-2),[item('ring_2'),item('weapon_archer_3')]);
});
test('bag and potion capacity checks are atomic and retain pending rewards',()=>{
 let called=0;
 const persist=()=>{called++;return true;};
 const h=createCharacter({classId:'archer',inventory:Array.from({length:INVENTORY_CAPACITY},()=>item('chest_0'))});
 const bag=h.inventory;
 assert.equal(nextStarterGift(h).level,1);
 assert.deepEqual(claimStarterGift(h,0,persist),{ok:false,reason:'bag'});
 assert.equal(h.inventory,bag);assert.equal(called,0);
 h.inventory.splice(-5);h.potions={hp:97,mp:1};const potions=h.potions;
 assert.deepEqual(claimStarterGift(h,0,persist),{ok:false,reason:'potions'});
 assert.equal(h.potions,potions);assert.equal(called,0);
 h.potions.hp=94;assert.equal(claimStarterGift(h,0,persist).ok,true);
 assert.equal(h.inventory.length,60);assert.equal(h.potions.hp,99);
});
test('storage fault restores previous objects and cursor, retries and persists through an actual save reload',()=>{
 const map=new Map();
 globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const h=createCharacter({classId:'archer',level:20,name:'ReturningHero',inventory:[item('wolfFang')],gold:7});
 assert.equal(Save.write(h,1),true);
 assert.equal(nextStarterGift(createCharacter(Save.load(1))).level,1);
 const bag=h.inventory,potions=h.potions;
 const failed=claimStarterGift(h,0,()=>{throw new Error('quota');});
 assert.deepEqual(failed,{ok:false,reason:'save'});assert.equal(h.inventory,bag);assert.equal(h.potions,potions);assert.equal(h.starterGiftClaimed,undefined);
 assert.ok(claimStarterGift(h,0,()=>Save.write(h,1)).ok);
 let restored=createCharacter(Save.load(1));assert.equal(nextStarterGift(restored).level,5);
 assert.equal(restored.inventory.filter(i=>i.id==='weapon_archer_0').length,1);
 for(let stage=1;stage<5;stage++)assert.ok(claimStarterGift(restored,stage,()=>Save.write(restored,1)).ok);
 restored=createCharacter(Save.load(1));assert.equal(nextStarterGift(restored),null);assert.equal(restored.starterGiftClaimed,5);
 assert.equal(nextStarterGift(createCharacter({classId:'warrior'})).level,1);
});
test('personal chest title changes at each milestone in all locales',()=>{
 for(const lang of ['ru','en','es']){
  const t=starterGiftText(lang);for(const n of STARTER_GIFT_LEVELS)assert.match(t.name(n),new RegExp('\\b'+n+'\\b'));
  assert.ok(t.open&&t.locked&&t.all);
 }
 assert.match(starterGiftIcon,/starter-bronze/);
});
