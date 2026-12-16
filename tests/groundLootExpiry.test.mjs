import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';
import {GROUND_LOOT_LIFETIME_MS,createGroundDrops,groundLootState,expireGroundLoot,normalizeGroundLoot,materializeGroundDrops,nearbyGroundDrops,pickupGroundDrop,pickupNearbyGroundDrops} from '../js/loot/groundLoot.js';
import {GroundLootSystem} from '../js/loot/GroundLootSystem.js';
const AT=1800000000000;
const items=[{id:'rustySword',rarity:'rare',quantity:1},{id:'chest_0',rarity:'epic',quantity:1},{id:'wolfFang',rarity:'common',quantity:3},{id:'hpPotion',rarity:'common',quantity:2}];
const hero=extra=>createCharacter({x:1000,y:1000,potions:{hp:0,mp:0},...extra});
const corpse=(id='expiry')=>({id,key:'forest:'+id,x:1000,y:1000});
function seed(h,at=AT,extra={}){const r=createGroundDrops(h,corpse(),items,at,{now:at,...extra});for(const id of r.ids)Object.assign(groundLootState(h).drops[id],{x:h.x,y:h.y});return r;}
function clock(fn){const original=Date.now;let now=AT;Date.now=()=>now;try{return fn(value=>{now=value;});}finally{Date.now=original;}}
function storage(){const data=new Map();globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};return data;}

test('AUR195 every ground category survives 59999ms and expires exactly at60000ms',()=>{
 assert.equal(GROUND_LOOT_LIFETIME_MS,60000);const h=hero(),r=seed(h),state=groundLootState(h);
 assert.equal(nearbyGroundDrops(h,180,{now:AT+59999}).length,4);
 assert.deepEqual(expireGroundLoot(h,AT+59999),{drops:[],pending:[]});assert.equal(Object.keys(state.drops).length,4);
 const removed=expireGroundLoot(h,AT+60000);assert.deepEqual(removed.drops,r.ids);assert.deepEqual(removed.pending,[]);assert.equal(Object.keys(state.drops).length,0);assert.deepEqual(h.inventory,[]);assert.deepEqual(h.potions,{hp:0,mp:0});assert.equal(state.events['forest:expiry'],AT);
});

test('AUR195 stale open-window single and bulk actions cannot pick up expired rewards',()=>{
 const h=hero(),r=seed(h);assert.equal(nearbyGroundDrops(h,180,{now:AT+59999}).length,4);
 assert.equal(pickupGroundDrop(h,r.ids[0],{now:AT+60000}).reason,'expired');assert.deepEqual(pickupNearbyGroundDrops(h,{now:AT+60000}),{picked:[],failed:[]});assert.deepEqual(h.inventory,[]);assert.deepEqual(h.potions,{hp:0,mp:0});
 const fresh=hero(),ids=seed(fresh).ids;assert.equal(pickupGroundDrop(fresh,ids[0],{now:AT+59999}).ok,true);assert.equal(fresh.inventory.length,1);expireGroundLoot(fresh,AT+60000);assert.equal(fresh.inventory[0].id,'rustySword');
});

test('AUR195 full bag,partial remainder,equipment and shared storage keep their independent ownership',()=>{
 const bag=Array.from({length:60},()=>({id:'rustySword',rarity:'common',quantity:1})),h=hero({inventory:bag,equipment:{weapon:{id:'rustySword',rarity:'common',quantity:1}},potions:{hp:98,mp:0}}),r=seed(h);
 const inventory=JSON.stringify(h.inventory),equipment=JSON.stringify(h.equipment);h.storage={items:[{id:'wolfFang',rarity:'common',quantity:8}]};const shared=JSON.stringify(h.storage);
 assert.equal(pickupGroundDrop(h,r.ids[0],{now:AT+59999}).reason,'full');h.inventory.pop();assert.equal(pickupGroundDrop(h,r.ids[3],{now:AT+59999,allowPartial:true}).remaining,1);const remainder=groundLootState(h).drops[r.ids[3]];assert.equal(remainder.createdAt,AT);
 h.inventory.push(bag[0]);assert.equal(JSON.stringify(h.inventory),inventory);expireGroundLoot(h,AT+60000);assert.equal(Object.keys(groundLootState(h).drops).length,0);assert.equal(h.potions.hp,99);assert.equal(JSON.stringify(h.inventory),inventory);assert.equal(JSON.stringify(h.equipment),equipment);assert.equal(JSON.stringify(h.storage),shared);
});

test('AUR195 actual three-slot save and reload preserves source age and removes offline expired drops',()=>clock(setNow=>{
 storage();for(const slot of [1,2,3]){
  setNow(AT);const h=hero(),r=seed(h);assert.equal(Save.write(h,slot),true);
  setNow(AT+59999);const before=createCharacter(Save.load(slot));assert.equal(Object.keys(groundLootState(before).drops).length,4);assert.ok(Object.values(groundLootState(before).drops).every(d=>d.createdAt===AT));assert.equal(Save.write(before,slot),true);
  setNow(AT+60000);const after=createCharacter(Save.load(slot));assert.equal(Object.keys(groundLootState(after).drops).length,0);assert.equal(createGroundDrops(after,corpse(),items,AT).reason,'duplicate');assert.equal(pickupGroundDrop(after,r.ids[0]).reason,'missing');assert.equal(Save.write(after,slot),true);
  const again=createCharacter(Save.load(slot));assert.equal(Object.keys(groundLootState(again).drops).length,0);assert.deepEqual(again.inventory,[]);assert.equal(groundLootState(again).events['forest:expiry'],AT);
 }
}));

test('AUR195 region switches and unloaded chunks neither reset age nor retain another region past expiry',()=>{
 const h=hero(),r=seed(h);h.region='north';h.x=15000;h.y=15000;assert.equal(nearbyGroundDrops(h,180,{now:AT+59999}).length,0);assert.equal(Object.keys(groundLootState(h).drops).length,4);
 const restored=normalizeGroundLoot(JSON.parse(JSON.stringify(groundLootState(h))),{now:AT+60000});assert.equal(Object.keys(restored.drops).length,0);assert.equal(restored.nextId,5);assert.equal(restored.events['forest:expiry'],AT);h.worldState.groundLoot=restored;h.region='forest';h.x=1000;h.y=1000;assert.equal(pickupGroundDrop(h,r.ids[0],{now:AT+60000}).reason,'missing');
});

test('AUR195 obstructed pending placements expire from original death and never receive a fresh lifetime',()=>{
 const h=hero(),r=seed(h,AT,{walkable:()=>false}),state=groundLootState(h);assert.equal(r.reason,'placement');const [key,job]=Object.entries(state.pending)[0];
 assert.equal(normalizeGroundLoot(state,{now:AT+59999}).pending[key].deathAt,AT);
 const fresh=hero(),late=materializeGroundDrops(fresh,job,{now:AT+59999});assert.equal(late.ok,true);assert.ok(Object.values(groundLootState(fresh).drops).every(d=>d.createdAt===AT));expireGroundLoot(fresh,AT+60000);assert.equal(Object.keys(groundLootState(fresh).drops).length,0);
 assert.equal(materializeGroundDrops(h,job,{now:AT+60000}).reason,'expired');assert.deepEqual(expireGroundLoot(h,AT+60000).pending,[key]);assert.equal(Object.keys(state.drops).length,0);assert.equal(createGroundDrops(h,corpse(),items,AT,{now:AT+60000}).reason,'duplicate');
 const old=hero();assert.equal(createGroundDrops(old,corpse(),items,AT,{now:AT+60000}).reason,'expired');assert.deepEqual(groundLootState(old).pending,{});assert.equal(createGroundDrops(old,corpse(),items,AT,{now:AT+60000}).reason,'duplicate');
});

test('AUR195 expired death cannot reroll but a legitimate later death has its own60second lifetime',()=>{
 const h=hero();seed(h);expireGroundLoot(h,AT+60000);assert.equal(createGroundDrops(h,corpse(),items,AT,{now:AT+60001}).reason,'duplicate');
 const next=createGroundDrops(h,corpse(),items,AT+61000,{now:AT+61000});assert.equal(next.ok,true);assert.equal(next.ids.length,4);assert.ok(Object.values(groundLootState(h).drops).every(d=>d.createdAt===AT+61000));assert.equal(expireGroundLoot(h,AT+120999).drops.length,0);assert.equal(expireGroundLoot(h,AT+121000).drops.length,4);
});

test('AUR195 live system removes markers and all-region pending jobs using wallclock not paused play time',()=>clock(setNow=>{
 const h=hero(),r=seed(h),state=groundLootState(h);state.pending.other={region:'north',x:1000,y:1000,deathAt:AT,items:[items[0]]};let saves=0,destroyed=0;
 const scene={playNow:0,project:(x,y)=>({x,y}),save:()=>{saves++;return true;},panelsOpen:()=>false},system=new GroundLootSystem(scene,h);for(const id of r.ids)system.markers.set(id,{root:{destroy:()=>destroyed++}});
 setNow(AT+60000);system.update(true);assert.equal(destroyed,4);assert.equal(system.markers.size,0);assert.equal(Object.keys(state.pending).length,0);assert.equal(Object.keys(state.drops).length,0);assert.equal(saves,1);assert.equal(scene.playNow,0);system.destroy();
}));

test('AUR195 bulk pickup rechecks wallclock after each durable transfer',()=>clock(setNow=>{
 const h=hero();seed(h);setNow(AT+59999);let saves=0;const result=pickupNearbyGroundDrops(h,{save:()=>{saves++;setNow(AT+60000);return true;}});assert.equal(saves,1);assert.equal(result.picked.length,1);assert.equal(h.inventory.length,1);assert.equal(Object.keys(groundLootState(h).drops).length,0);assert.ok(result.failed.every(x=>['expired','missing'].includes(x.reason)));assert.deepEqual(h.potions,{hp:0,mp:0});
}));
