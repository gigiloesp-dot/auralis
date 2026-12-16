import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS} from '../js/npc/npcData.js';
import {NPC_TRAVEL_RECEIVERS as receivers} from '../js/world/npcTravelData.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {climateAt} from '../js/world/climate.js';
import {npcTravelOptions,commitNpcTravel} from '../js/world/npcTravel.js';

const senders=NPCS.filter(n=>n.roles.includes('teleporter'));
const heroAt=n=>({hp:10,region:n.region,x:n.x,y:n.y});
test('all settlement menus contain only authored arrivals and localized names',()=>{
 assert.equal(new Set(receivers.map(r=>r.id)).size,18);
 const used=new Set();
 for(const n of senders){
  const options=npcTravelOptions(heroAt(n),n);
  assert.equal(options.filter(r=>r.region===n.region).length,n.portalStructure?(['forest','north'].includes(n.region)?3:4):(['forest','north'].includes(n.region)?1:2),n.id);
  assert.equal(options.filter(r=>r.region!==n.region).length,2,n.id);
  for(const r of options){
   for(const lang of ['ru','en','es'])assert.ok(r.names[lang].trim(),r.id+' '+lang);
   assert.ok(r.arrivalOnly);used.add(r.id);
  }
 }
 assert.equal(used.size,18);
 for(const r of receivers.filter(r=>r.id.startsWith('receiver-forest-city-'))){
  const biome=climateAt(getRegionContent('forest'),r.x,r.y);
  assert.equal(biome.id,'abandoned-city');
  assert.ok(r.names.es.includes(biome.names.es));
 }
});
test('a stale travel choice with a newly authored NPC, spawn, boss, or out-of-map arrival is hidden and cannot move or save',()=>{
 const n=senders.find(n=>n.region==='forest'),h=heroAt(n);
 const r=npcTravelOptions(h,n).find(r=>r.region==='north'),c=getRegionContent(r.region);
 const changes=[
  ['npcs',[...c.npcs,{x:r.x,y:r.y}]],
  ['camps',[...c.camps,{spawns:[{x:r.x,y:r.y}]}]],
  ['bosses',[...c.bosses,{x:r.x,y:r.y}]],
  ['width',r.x-1]
 ];
 for(const [key,value] of changes){
  const previous=c[key],expected={...h};c[key]=value;
  try{
   assert.ok(!npcTravelOptions(h,n).some(a=>a.id===r.id),key);
   assert.equal(commitNpcTravel(h,n.id,r.id,()=>assert.fail('save on blocked arrival')).reason,'blocked',key);
   assert.deepEqual(h,expected,key);
  }finally{c[key]=previous;}
 }
 assert.ok(npcTravelOptions(h,n).includes(r));
});
test('a live monster reloaded in a different region aborts before any durable save',()=>{
 const n=senders.find(n=>n.region==='forest'),h=heroAt(n),before={...h};
 const r=npcTravelOptions(h,n).find(r=>r.region==='north'),calls=[];
 const result=commitNpcTravel(h,n.id,r.id,()=>assert.fail('save on occupied arrival'),{
  occupied(receiver){assert.equal(receiver.id,r.id);return h.region===r.region;},
  transition(){calls.push('load:'+h.region);},
  rollbackTransition(){calls.push('load:'+h.region);}
 });
 assert.deepEqual(result,{ok:false,reason:'blocked'});
 assert.deepEqual(calls,['load:north','load:forest']);
 assert.deepEqual(h,before);
});
test('a destination that required runtime relocation cannot silently save a different point',()=>{
 const n=senders.find(n=>n.region==='forest'),h=heroAt(n),before={...h};
 const r=npcTravelOptions(h,n)[0];
 const result=commitNpcTravel(h,n.id,r.id,()=>assert.fail('save on shifted arrival'),{
  transition(){h.x+=24;}
 });
 assert.deepEqual(result,{ok:false,reason:'blocked'});
 assert.deepEqual(h,before);
});
