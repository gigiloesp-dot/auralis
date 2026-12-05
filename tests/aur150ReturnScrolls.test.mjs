import {getRegionContent} from '../js/world/regionContent.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {TOWNS} from '../js/world/towns.js';
import {NPCS} from '../js/npc/npcData.js';
import {ITEM_DEFS,itemDefinition,itemName,addItem,INVENTORY_CAPACITY} from '../js/equipment/items.js';
import {RETURN_SCROLL_PRICE,RETURN_SCROLL_STACK,returnScrollId} from '../js/equipment/returnScrollItems.js';
import {merchantReturnScroll,buyReturnScroll,merchantStock,commitTrade} from '../js/systems/trading.js';
import {returnScrollDestination,commitReturnScroll} from '../js/world/returnScrollTravel.js';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';
import {itemIconKind} from '../js/ui/itemIcons.js';

const towns=Object.values(TOWNS),shop=town=>NPCS.find(n=>n.townId===town.id&&merchantReturnScroll(n));
const item=(town,quantity=1)=>({id:returnScrollId(town.id),rarity:'common',quantity});
test('all eight towns have merchants selling only their own scroll for70; local names and icons are consistent',()=>{
 assert.equal(RETURN_SCROLL_PRICE,70);assert.equal(RETURN_SCROLL_STACK,50);
 const ru=['Лесную деревню','Речную гавань','Дубовую стражу','Морозный брод','Высокий перевал','Лагерь рассвета','Древнее святилище','Караванный оазис'];
 for(const [i,town] of towns.entries()){
  const n=shop(town),p=item(town);
  assert.ok(n,town.id);
  for(const resident of NPCS.filter(n=>n.townId===town.id))assert.deepEqual(merchantReturnScroll(resident),resident===n?{id:p.id,rarity:'common',price:70}:null,resident.id);
  assert.equal(merchantReturnScroll({...n,region:'arena'}),null);
  assert.equal(itemDefinition(p).returnTownId,town.id);
  assert.equal(itemName(p,'ru'),'Свиток возврата в '+ru[i]);
  assert.equal(itemName(p,'en'),'Scroll of Return to '+town.names.en);
  assert.ok(itemName(p,'es').includes(town.names.es));
  assert.equal(itemIconKind(p,ITEM_DEFS[p.id]),'returnScroll');
 }
 const d=NPCS.find(n=>n.id==='desert-apothecary');
 assert.deepEqual(merchantStock({classId:'warrior',level:56},d),[]);
});
test('buy, save/load and normalize keep 50 per same-city stack and separate destinations',()=>{
 const [a,b]=towns,h=createCharacter({x:1030,y:1140,region:'forest',gold:10000,inventory:[]});
 for(let i=0;i<53;i++)assert.equal(buyReturnScroll(h,shop(a)).price,70);
 assert.ok(buyReturnScroll(h,shop(b)).ok);
 assert.deepEqual(h.inventory,[item(a,50),item(a,3),item(b)]);
 assert.equal(h.gold,10000-54*70);
 assert.ok(addItem(h,{id:'wolfFang',quantity:100}));
 assert.equal(h.inventory.at(-1).quantity,100,'unrelated stacks remain at 100');
 const prior=globalThis.localStorage,m=new Map();globalThis.localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 try{
  assert.ok(Save.write(h,1));assert.deepEqual(createCharacter(Save.load(1)).inventory,h.inventory);
  const old=createCharacter({x:1,y:1,inventory:[{id:'wolfFang',quantity:77}]});assert.equal(old.inventory[0].quantity,77);
  const imported=createCharacter({x:1,y:1,inventory:[item(a,117),item(b,4)]});assert.deepEqual(imported.inventory,[item(a,50),item(a,50),item(a,17),item(b,4)]);
 }finally{globalThis.localStorage=prior;}
});
test('out-of-combat scrolls return to the exact purchase town from another region, spending one and retaining quest and HP',()=>{
 for(const t of towns){
  const origin=t.region==='forest'?'north':'forest';
  const h=createCharacter({x:2600,y:2400,region:origin,inventory:[item(t,2)],hp:72,mp:42,gold:321});h.quests={forestWolves:{state:'active',progress:2}};
  const landing=getRegionContent(t.region).towns.find(p=>p.id===t.id).spawn,before=structuredClone(h.quests);let saves=0;
  assert.ok(commitReturnScroll(h,0,()=>{saves++;assert.deepEqual([h.region,h.x,h.y,h.inventory[0].quantity],[t.region,landing.x,landing.y,1]);return true;}).ok);
  assert.deepEqual([h.gold,h.hp,h.mp,saves],[321,72,42,1]);assert.deepEqual(h.quests,before);
 }
});
test('combat, occupied or bad arrivals, failed save and failed shop do not waste a scroll or money',()=>{
 const t=towns[1],h=createCharacter({x:1030,y:1140,region:'forest',inventory:[item(t,2)],gold:100});
 const unchanged=structuredClone(h);
 for(const [options,reason] of [[{inCombat:true},'combat'],[{occupied:()=>true},'blocked'],[{transition:()=>{h.x+=12;}},'blocked']]){
  assert.deepEqual(commitReturnScroll(h,0,()=>{throw Error('must not save');},options),{ok:false,reason});
  assert.deepEqual(h,unchanged);
 }
 assert.equal(commitReturnScroll(h,0,()=>false).reason,'storage');assert.deepEqual(h,unchanged);
 assert.equal(commitTrade(h,()=>buyReturnScroll(h,shop(t)),()=>false).reason,'storage');assert.deepEqual(h,unchanged);
 h.gold=69;assert.equal(buyReturnScroll(h,shop(t)).reason,'funds');h.gold=70;
 h.inventory=Array.from({length:INVENTORY_CAPACITY},()=>item(t,50));
 assert.equal(buyReturnScroll(h,shop(t)).reason,'full');assert.equal(h.gold,70);
 assert.equal(returnScrollDestination({...h,region:'arena'},0).reason,'blocked');
});
