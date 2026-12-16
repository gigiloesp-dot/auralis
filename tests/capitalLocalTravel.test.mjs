import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS} from '../js/npc/npcData.js';
import {NPC_TRAVEL_RECEIVERS,CAPITAL_LOCAL_RECEIVERS} from '../js/world/npcTravelData.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {mapAreaLabels,mapPlaces,currentMapArea} from '../js/world/mapPresentation.js';
import {CATACOMB_PORTALS} from '../js/dungeons/catacombPortals.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {npcWalkableChecker,npcLineClear} from '../js/world/settlementNpcPatrols.js';
import {MonsterStream} from '../js/monsters/MonsterStream.js';
import {npcTravelOptions,npcTravelDestination} from '../js/world/npcTravel.js';
const unchanged={forest:['receiver-forest-city-north'],north:['receiver-north-ash-north'],ancient:['receiver-ancient-sanctum','receiver-ancient-crossroads'],desert:['receiver-desert-east','receiver-desert-west']};
const omitted={forest:'receiver-forest-city-south',north:'receiver-north-ash-south'};
const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const way=id=>CAPITAL_LOCAL_RECEIVERS.find(r=>r.id.endsWith(id));
test('only capitals offer the new local arrivals; specified legacy local choices disappear from all menus and world maps',()=>{
 for(const n of NPCS.filter(n=>n.roles.includes('teleporter'))){
  const at={...n,hp:100},choices=npcTravelOptions(at,n);
  const old=unchanged[n.region],special=omitted[n.region],added=CAPITAL_LOCAL_RECEIVERS.filter(r=>r.region===n.region);
  assert.equal(choices.filter(r=>r.home).length,2,n.id);
  const ids=choices.filter(r=>!r.home).map(r=>r.id).sort();
  assert.deepEqual(ids,(n.portalStructure?[...old,...added.map(r=>r.id)]:old).sort());
  for(const r of added)assert.equal(npcTravelDestination(at,n.id,r.id).ok,n.portalStructure===true);
  if(special)assert.equal(npcTravelDestination(at,n.id,special).ok,false);
  if(special)assert.ok(!mapPlaces(getRegionContent(n.region)).some(r=>r.id===special));
 }
});
test('all eight new arrivals are discoverable on the world map, dry and safely separated from doors and encounters',()=>{
 assert.equal(NPC_TRAVEL_RECEIVERS.length,18);
 for(const r of CAPITAL_LOCAL_RECEIVERS){
  const c=getRegionContent(r.region),doors=[...DUNGEONS,...CATACOMB_PORTALS].filter(d=>d.region===r.region);
  const safe=npcWalkableChecker({...c,dungeons:DUNGEONS.filter(d=>d.region===r.region)},32);
  assert.ok(safe(r),r.id);
  assert.ok(doors.every(d=>gap(d,r)>=200),r.id);
  const activeSpawns=new MonsterStream(c,r,()=>null,()=>null).descriptors;
  assert.ok(activeSpawns.every(p=>gap(p,r)>180),r.id+' all streamed spawns including outdoor reinforcements');
  assert.equal(mapPlaces(c).find(p=>p.id===r.id).mapKind,'receiver');
  for(const loc of ['ru','en','es'])assert.ok(r.names[loc].length>5,r.id);
 }
});
test('Troy and Fields of Frost are distinct and match their mapped names; landings honor area and visual directions',()=>{
 const troy=CATACOMB_PORTALS.find(p=>p.id==='catacomb-troy'),tf=way('troy-fields'),ff=way('frostfields'),c=getRegionContent('north');
 assert.ok(gap(troy,tf)<260);
 assert.ok(gap(tf,ff)>10000);
 assert.equal(currentMapArea(c,tf),tf.names.ru);
 assert.equal(currentMapArea(c,ff),ff.names.ru);
 const f=getRegionContent('forest'),pine=mapAreaLabels(f).find(p=>p.id==='westernpine'),edge=way('western-pine-edge');
 assert.ok(edge.x<pine.x&&edge.x-edge.y<pine.x-pine.y);
 assert.equal(currentMapArea(f,way('sunmeadow')),'Солнечная поляна');
 for(const id of ['stone-silence','ancestral-forest']){
  const r=way(id);assert.equal(currentMapArea(getRegionContent('ancient'),r),r.names.ru);
 }
 const towers=way('ancient-towers'),regular=DUNGEONS.find(d=>d.id==='dungeon14');
 assert.ok(towers.x-towers.y<regular.x-regular.y&&towers.x+towers.y<regular.x+regular.y&&gap(towers,regular)<450);
 const beast=way('beastia-approach'),deep=CATACOMB_PORTALS.find(p=>p.id==='catacomb-beast');
 assert.ok(beast.x+beast.y<deep.x+deep.y&&gap(beast,deep)<260);
});
