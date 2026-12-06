import test from 'node:test';
import assert from 'node:assert/strict';
import {CATACOMB_PORTALS} from '../js/dungeons/catacombPortals.js';
import {CATACOMB_ENTRANCES} from '../js/dungeons/catacombSystem.js';
import {createCatacombContent} from '../js/dungeons/catacombData.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {distanceToSegment,regionRoads,worldWalkable} from '../js/world/chunkGeometry.js';
import {mapPlaces,mapName} from '../js/world/mapPresentation.js';
import {mapLegendEntries} from '../js/ui/mapLegend.js';

test('catacomb gates stand in isolated walkable clearings with off-road landings and one localized marker',()=>{
 assert.equal(CATACOMB_ENTRANCES.length,3);
 for(const gate of CATACOMB_PORTALS){
  const c=getRegionContent(gate.region),roads=regionRoads(c),oldGates=DUNGEONS.filter(d=>d.region===gate.region);
  assert.ok(roads.every(r=>distanceToSegment(gate,r.from,r.to)>r.width/2+40));
  assert.ok(c.camps.every(p=>Math.hypot(p.x-gate.x,p.y-gate.y)>600));
  assert.ok(oldGates.every(p=>Math.hypot(p.x-gate.x,p.y-gate.y)>450));
  assert.ok(worldWalkable(c,gate.x,gate.y,34));
  assert.ok(worldWalkable(c,gate.returnX,gate.returnY,28));
  for(let i=1;i<=5;i++)assert.ok(worldWalkable(c,gate.x+(gate.returnX-gate.x)*i/5,gate.y+(gate.returnY-gate.y)*i/5,18));
  const content={...c,dungeons:[...oldGates,{...gate}]},all=mapPlaces(content),markers=all.filter(p=>p.id===gate.id);
  assert.equal(markers.length,1);
  assert.equal(markers[0].mapKind,'catacomb');
  assert.match(mapName(markers[0],'ru'),/^Катакомбы /);
  assert.match(mapName(markers[0],'en'),/^Catacombs of /);
  assert.match(mapName(markers[0],'es'),/^Catacumbas de /);
  for(const lng of ['ru','en','es'])assert.ok(mapLegendEntries(content,lng).some(p=>p.kind==='catacomb'&&p.label));
 }
 assert.ok(!mapPlaces(getRegionContent('forest')).some(p=>p.mapKind==='catacomb'));
});

test('maps reveal only available floor portal directions, unlocking the quick exit after the boss',()=>{
 const kinds=(id,floor,quickExit)=>{
  const c=createCatacombContent(id,floor),hero={region:c.id,dungeonSession:{dungeonId:id,floor,quickExit,farmCatacomb:true}},places=mapPlaces(c,hero);
  assert.ok(!places.some(p=>p.mapKind==='exit'||p.mapKind==='catacomb'));
  const links=places.filter(p=>p.mapKind==='catacomb-floor');
  for(const link of links)for(const lng of ['ru','en','es'])assert.ok(mapName(link,lng));
  return links.map(p=>p.direction).sort();
 };
 for(const {id} of CATACOMB_PORTALS){
  assert.deepEqual(kinds(id,1,false),['leave','up']);
  for(const n of [2,3,4])assert.deepEqual(kinds(id,n,false),['down','up']);
  assert.deepEqual(kinds(id,5,false),['down']);
  assert.deepEqual(kinds(id,5,true),['down','quick']);
 }
});
