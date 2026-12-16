import {relocatedCapitalResident} from '../js/world/capitalLocations.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS,NPC_LAYOUT_ANCHORS,RELEASE29_NPCS} from '../js/npc/npcData.js';
import {SETTLEMENT_TELEPORTERS} from '../js/npc/settlementTeleporters.js';
import {npcDisplayName,TELEPORT_SERVICE_NAMES,isTeleportService} from '../js/npc/npcNames.js';
import {NPC_ART} from '../js/assets/npcArt.js';
import {TOWNS} from '../js/world/towns.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {regionRoads,distanceToSegment,worldWalkable,describeChunk} from '../js/world/chunkGeometry.js';
import {NPC_TRAVEL_RECEIVERS,NPC_TRAVEL_LINKS} from '../js/world/npcTravelData.js';
import {npcTravelOptions,commitNpcTravel} from '../js/world/npcTravel.js';
import {mapPlaces,mapName} from '../js/world/mapPresentation.js';
import {questNavigation} from '../js/quests/questNavigation.js';
import {QUESTS,questDescription} from '../js/quests/quests.js';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';
const regions=['forest','north','ancient','desert'];
const senders=NPCS.filter(isTeleportService);
const heroAt=n=>createCharacter({name:'TownTravel',classId:'warrior',level:56,region:n.region,x:n.x,y:n.y,inventory:[{id:'wolfFang',count:7,rarity:'common'}],gold:345,quests:{forestWolves:{state:'active',progress:1},__trackingV1:{version:1,id:'forestWolves',disabled:false}}});

test('each of the eight real settlements has one additive or preserved pure teleporter, with additional destinations only at capitals',()=>{
 assert.equal(RELEASE29_NPCS.length,40);assert.equal(NPCS.length,55);assert.equal(SETTLEMENT_TELEPORTERS.length,4);assert.equal(senders.length,8);assert.equal(new Set(NPCS.map(n=>n.id)).size,55);
 assert.deepEqual(NPC_LAYOUT_ANCHORS.slice(0,40),RELEASE29_NPCS.map(relocatedCapitalResident),'historic layout anchors remain stable');
 assert.equal(NPC_TRAVEL_RECEIVERS.length,18);assert.deepEqual(NPC_TRAVEL_LINKS,{forest:['north','desert'],north:['forest','ancient'],ancient:['north','desert'],desert:['ancient','forest']});
 for(const town of Object.values(TOWNS)){const residents=senders.filter(n=>n.townId===town.id);assert.equal(residents.length,1,town.id);assert.equal(residents[0].region,town.region);assert.deepEqual(residents[0].roles,['teleporter']);assert.ok(!residents[0].shopCategories);assert.ok(!QUESTS.some(q=>q.npcId===residents[0].id));}
 for(const id of ['forest-teleporter','north-teleporter','ancient-teleporter','desert-teleporter'])assert.ok(senders.some(n=>n.id===id),'preserve '+id);
});
test('teleporter display names are service-only in RU EN ES across map and navigation, while saved NPC names remain intact',()=>{
 for(const language of ['ru','en','es'])for(const n of senders){assert.equal(npcDisplayName(n,language),TELEPORT_SERVICE_NAMES[language]);assert.equal(mapName(n,language),TELEPORT_SERVICE_NAMES[language]);const place=mapPlaces(getRegionContent(n.region)).find(p=>p.id===n.id);assert.ok(place);assert.equal(place.mapKind,'teleporter');assert.equal(mapName(place,language),TELEPORT_SERVICE_NAMES[language]);
 const to=NPC_TRAVEL_LINKS[n.region][0],q=QUESTS.find(q=>q.type==='explore'&&q.location?.region===to),hero=heroAt(n);hero.quests={[q.id]:{state:'active',progress:0},__trackingV1:{version:1,id:q.id,disabled:false}};const nav=questNavigation(hero,{language});assert.equal(nav.waypoint.id,n.id,'nearest sender is the one under the player');assert.equal(nav.waypoint.names[language],TELEPORT_SERVICE_NAMES[language]);}
 assert.equal(NPCS.find(n=>n.id==='forest-teleporter').name,'Телепорт','preserve the ECF AUR-144 service label; stable identity remains forest-teleporter');
 const q=QUESTS.find(q=>q.id==='task10-waystone-introduction');for(const language of ['ru','en','es']){assert.ok(questDescription(q,language).includes(TELEPORT_SERVICE_NAMES[language]));assert.doesNotMatch(questDescription(q,language),/Ним|Nima/);}
});
test('new residents occupy walkable safe clearings outside roads, buildings and other NPCs using real existing artwork',()=>{
 for(const n of SETTLEMENT_TELEPORTERS){const c=getRegionContent(n.region),town=c.towns.find(t=>t.id===n.townId);assert.ok(Math.hypot(n.x-town.x,n.y-town.y)<town.safeRadius,n.id+' safe area');assert.equal(worldWalkable(c,n.x,n.y,20),true,n.id+' walkable');assert.ok(NPC_ART[n.appearanceId],n.id+' uses a real existing NPC painting');assert.ok(c.npcs.filter(p=>p.id!==n.id).every(p=>Math.hypot(n.x-p.x,n.y-p.y)>=70),n.id+' NPC spacing');assert.ok(regionRoads(c).every(r=>distanceToSegment(n,r.from,r.to)>=r.width/2+24),n.id+' clear of through-road');assert.ok(c.camps.every(camp=>camp.spawns.every(m=>Math.hypot(m.x-n.x,m.y-n.y)>200)),n.id+' excludes monsters');
 }
});
test('adding settlement services does not clear a single original tree, house or collision in the affected town chunks',()=>{
 for(const n of SETTLEMENT_TELEPORTERS){const current=getRegionContent(n.region),legacy={...current,npcs:RELEASE29_NPCS.filter(p=>p.region===n.region).map(relocatedCapitalResident)},cx=Math.floor(n.x/512),cy=Math.floor(n.y/512);for(let y=cy-1;y<=cy+1;y++)for(let x=cx-1;x<=cx+1;x++){const a=describeChunk(legacy,x,y),b=describeChunk(current,x,y);assert.deepEqual(b.decorations,a.decorations,n.id+'/'+x+','+y+' no existing art rerolled');assert.deepEqual(b.obstacles,a.obstacles,n.id+'/'+x+','+y+' no existing collider dropped');}}
});
test('all eight settlement senders execute both ring choices and existing local arrivals with independent saved reloads',()=>{
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};let routes=0;
 for(const n of senders){const initial=heroAt(n),options=npcTravelOptions(initial,n);assert.equal(options.length,n.portalStructure?(['forest','north'].includes(n.region)?5:6):(['forest','north'].includes(n.region)?3:4),n.id);assert.deepEqual(options.filter(r=>r.region!==n.region).map(r=>r.region).sort(),[...NPC_TRAVEL_LINKS[n.region]].sort());
 for(const receiver of options){const h=heroAt(n),before=structuredClone(h);assert.equal(commitNpcTravel(h,n.id,receiver.id,()=>Save.write(h,1)).ok,true,n.id+'→'+receiver.id);const loaded=Save.load(1);assert.equal(loaded.region,receiver.region);assert.equal(loaded.x,receiver.x);assert.equal(loaded.y,receiver.y);assert.deepEqual(loaded.inventory,before.inventory);assert.deepEqual(loaded.equipment,before.equipment);assert.equal(loaded.gold,before.gold);assert.equal(loaded.quests.__trackingV1.id,'forestWolves');routes++;}}
 assert.equal(routes,35);
});
