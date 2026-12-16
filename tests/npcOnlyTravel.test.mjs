import {relocatedCapitalResident} from '../js/world/capitalLocations.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS,NPC_LAYOUT_ANCHORS,RELEASE29_NPCS} from '../js/npc/npcData.js';
import {NPC_TRAVEL_LINKS,NPC_TRAVEL_RECEIVERS} from '../js/world/npcTravelData.js';
import {npcTravelOptions,npcTravelDestination,commitNpcTravel} from '../js/world/npcTravel.js';
import {WorldRuntime} from '../js/world/WorldRuntime.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {activeGroundPassages,mapPlaces} from '../js/world/mapPresentation.js';
import {mapLegendEntries} from '../js/ui/mapLegend.js';
import {arrivalAppearance} from '../js/world/arrivalAppearance.js';
import {climateAt} from '../js/world/climate.js';
import {QUESTS} from '../js/quests/quests.js';
import {questNavigation,regionRoute} from '../js/quests/questNavigation.js';
import {createCharacter} from '../js/characters/Character.js';
const regions=['forest','north','ancient','desert'];
const sender=region=>NPCS.find(n=>n.region===region&&n.roles.includes('teleporter'));
const character=(region='forest')=>{const n=sender(region);return createCharacter({region,classId:'warrior',level:56,x:n.x,y:n.y,inventory:[{id:'wolfFang',quantity:7,rarity:'common'}],gold:123,quests:{forestWolves:{state:'active',progress:2},__trackingV1:{version:1,id:'forestWolves',disabled:false}}});};

test('four existing senders remain exclusive and expose only two ring regions plus their approved local zones',()=>{
 assert.equal(NPCS.length,55);assert.equal(RELEASE29_NPCS.length,40);assert.deepEqual(NPC_LAYOUT_ANCHORS.slice(0,40),RELEASE29_NPCS.map(relocatedCapitalResident));assert.equal(NPC_TRAVEL_RECEIVERS.length,18);
 for(const region of regions){const n=sender(region);assert.deepEqual(n.roles,['teleporter']);assert.ok(!n.shopCategories);assert.ok(!QUESTS.some(q=>q.npcId===n.id));const options=npcTravelOptions(character(region),n);assert.deepEqual(options.filter(r=>r.region!==region).map(r=>r.region).sort(),[...NPC_TRAVEL_LINKS[region]].sort());assert.equal(options.filter(r=>r.region===region).length,['forest','north'].includes(region)?3:4);assert.ok(options.every(r=>r.arrivalOnly));assert.ok(!options.some(r=>r.region===region&&r.home));}
});
test('old regional gateways are neither rendered nor usable senders while combat-instance passages remain',()=>{
 for(const region of regions){const c=getRegionContent(region),old=structuredClone(c.portals);assert.deepEqual(activeGroundPassages(c),[]);const places=mapPlaces(c);for(const p of c.portals)assert.ok(!places.some(m=>m.id===p.id));assert.deepEqual(c.portals,old,'IDs and landing coordinates remain save-compatible');assert.equal(places.filter(p=>p.mapKind==='receiver').length,['forest','north'].includes(region)?4:5);assert.equal(places.filter(p=>p.mapKind==='teleporter').length,{forest:3,north:2,ancient:2,desert:1}[region]);assert.ok(!mapLegendEntries(c).some(e=>e.kind==='portal'));for(const gate of c.portals){let loads=0;const runtime={content:c,portal:gate,scene:{hero:{hp:100,x:gate.x,y:gate.y},panelsOpen:()=>false},load(){loads++;}};assert.equal(WorldRuntime.prototype.travel.call(runtime),false);assert.equal(loads,0);}}
 const trial={id:'arena-entry',x:200,y:300,toRegion:'arena',toX:250,toY:600};const c={...getRegionContent('forest'),portals:[...getRegionContent('forest').portals,trial]};assert.deepEqual(activeGroundPassages(c),[trial]);let destination;const h={hp:100,x:200,y:300};const runtime={content:c,portal:{...trial,toRegion:'north'},scene:{hero:h,panelsOpen:()=>false},load(d){destination=d;}};assert.equal(WorldRuntime.prototype.travel.call(runtime),true);assert.equal(destination.region,'arena','forged/stale object cannot turn an arena entrance into regional travel');
});
test('every cross-region arrow uses the existing NPC even when the hero stands on a closer old gateway',()=>{
 for(const from of regions)for(const to of regions){const route=regionRoute(from,to);assert.equal(route[0],from);assert.equal(route.at(-1),to);for(let i=1;i<route.length;i++)assert.ok(NPC_TRAVEL_LINKS[route[i-1]].includes(route[i]));if(from===to)continue;const q=QUESTS.find(q=>q.type==='explore'&&q.location?.region===to);assert.ok(q,to);const h=character(from),gate=getRegionContent(from).portals[0];Object.assign(h,{x:gate.x,y:gate.y,quests:{[q.id]:{state:'active',progress:0},__trackingV1:{version:1,id:q.id,disabled:false}}});const nav=questNavigation(h);assert.equal(nav.waypoint.kind,'teleporter');const nearest=NPCS.filter(n=>n.region===from&&n.roles.includes('teleporter')).sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y)||a.id.localeCompare(b.id))[0];assert.equal(nav.waypoint.id,nearest.id);assert.equal(nav.waypoint.x,nearest.x);assert.ok(NPC_TRAVEL_LINKS[from].includes(nav.waypoint.nextRegion));assert.ok(!NPC_TRAVEL_RECEIVERS.some(r=>r.id===nav.waypoint.id));}
});
test('occupied arrivals reject without moving the player or invoking any write',()=>{
 const h=character(),before=structuredClone(h),n=sender('forest'),r=npcTravelOptions(h,n)[0];let saves=0;assert.equal(npcTravelDestination(h,n.id,r.id,{occupied:()=>true}).reason,'blocked');assert.equal(commitNpcTravel(h,n.id,r.id,()=>{saves++;return true;},{occupied:()=>true}).reason,'blocked');assert.equal(saves,0);assert.deepEqual(h,before);
});
test('staged loading precedes exactly one durable commit and preserves all inventory and selected-quest fields',()=>{
 const h=character(),n=sender('forest'),r=npcTravelOptions(h,n).find(r=>r.region==='north'),before=structuredClone(h),events=[];const result=commitNpcTravel(h,n.id,r.id,()=>{events.push('save');return true;},{transition(){events.push('load');assert.equal(h.region,'north');}});assert.equal(result.ok,true);assert.deepEqual(events,['load','save']);assert.deepEqual(h,{...before,region:r.region,x:r.x,y:r.y});
});
test('a thrown staged load never saves the destination and restores the complete hero before rebuilding the source',()=>{
 const h=character(),n=sender('forest'),r=npcTravelOptions(h,n)[0],before=structuredClone(h),events=[];
 const result=commitNpcTravel(h,n.id,r.id,()=>{events.push('save');return true;},{transition(){h.inventory=[];h.quests={};h.unexpectedField='partial';throw Error('load');},rollbackTransition(){events.push('recover');assert.deepEqual(h,before);h.extraRecoveryField=true;}});
 assert.deepEqual(result,{ok:false,reason:'transition'});assert.deepEqual(events,['recover']);assert.deepEqual(h,before);
});
test('failed persistence recovers the source world and cannot mutate points, items, metadata or the original slot',()=>{
 for(const fail of [()=>false,()=>{throw Error('quota');}]){const h=character(),before=structuredClone(h),n=sender('forest'),r=npcTravelOptions(h,n)[0];let sourceRebuild=0;const result=commitNpcTravel(h,n.id,r.id,fail,{transition(){h.gold=999;h.inventory=[];h.quests={};},rollbackTransition(){sourceRebuild++;assert.equal(h.region,'forest');}});assert.equal(result.reason,'storage');assert.equal(sourceRebuild,1);assert.deepEqual(h,before);}
});
test('WorldRuntime suppresses incidental load saves until success, and suppresses recovery writes on failure',()=>{
 for(const failure of ['none','load','save']){
  const h=character(),before=structuredClone(h),n=sender('forest'),r=npcTravelOptions(h,n).find(r=>r.region==='north'),writes=[],loads=[];const s={hero:h,playNow:0,monsters:{persistCooldowns(){}},controls:{reset(){}},questTracker:{update(){}},save(){if(failure==='save')return false;writes.push(h.region);return true;}};
  const runtime={scene:s,load(){loads.push(h.region);s.save();if(h.region==='north'&&failure==='load')throw Error('after building target');}};
  const result=WorldRuntime.prototype.travelFromNpc.call(runtime,n.id,r.id);
  if(failure==='none'){assert.equal(result.ok,true);assert.deepEqual(writes,['north']);assert.deepEqual(loads,['north']);}else{assert.equal(result.ok,false);assert.deepEqual(writes,[]);assert.deepEqual(loads,['north','forest']);assert.deepEqual(h,before);}
 }
});
test('each arrival appearance uses existing art for its actual biome and never advertises a return trigger',()=>{
 for(const r of NPC_TRAVEL_RECEIVERS){const c=getRegionContent(r.region),style=arrivalAppearance(c,r);assert.equal(style.biome,climateAt(c,r.x,r.y).id);assert.ok(style.texture&&style.frame);assert.ok(style.glow>0&&style.scale>0);assert.equal(style.interactive,undefined);if(style.biome==='volcanic')assert.equal(style.frame,'lavaRock');else if(r.region==='north')assert.equal(style.frame,'snowRock');}
});
