import test from 'node:test';
import assert from 'node:assert/strict';
import {CATACOMB_PORTALS} from '../js/dungeons/catacombPortals.js';
import {CATACOMB_ENTRANCES} from '../js/dungeons/catacombSystem.js';
import {createCatacombContent} from '../js/dungeons/catacombData.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {CHUNK_SIZE,describeChunk,distanceToSegment,regionRoads,riverBlocked,worldWalkable} from '../js/world/chunkGeometry.js';
import {blocksPoint} from '../js/combat/geometry.js';
import {mapPlaces,mapName} from '../js/world/mapPresentation.js';
import {mapLegendEntries} from '../js/ui/mapLegend.js';

const survey={north:[2065,15085],ancient:[1170,9300],desert:[17230,4950]};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('each of the three marked clearings has a connected, obstacle-free road and the live gate pin',()=>{
 assert.equal(CATACOMB_ENTRANCES.length,3);
 for(const gate of CATACOMB_PORTALS){
  const c=getRegionContent(gate.region),oldGates=DUNGEONS.filter(d=>d.region===gate.region);
  const content={...c,dungeons:oldGates,catacombEntrances:[gate]},roads=regionRoads(content);
  const approach=c.accessPaths.filter(r=>r.goalKind==='catacomb');
  assert.equal(approach.length,1);
  const [{points,goalId}]=approach;
  assert.equal(goalId,gate.id);
  const [x,y]=survey[gate.region];
  assert.ok(dist(gate,{x,y})<75);
  assert.deepEqual(points.at(-1),{x:gate.x,y:gate.y});
  assert.ok(roads.some(r=>!r.secondary&&!r.accessTrail&&distanceToSegment(points[0],r.from,r.to)<.03));
  assert.ok(c.camps.every(p=>dist(p,gate)>425));
  assert.ok(c.bosses.every(p=>dist(p,gate)>550));
  assert.ok(oldGates.every(p=>dist(p,gate)>410));
  assert.ok(worldWalkable(content,gate.x,gate.y,34));
  assert.ok(worldWalkable(content,gate.returnX,gate.returnY,28));
  assert.ok(distanceToSegment({x:gate.returnX,y:gate.returnY},points.at(-2),gate)<.03);
  const chunks=new Map(),radius=24;
  const walkable=(x,y)=>{
   if(riverBlocked(content,x,y,radius))return false;
   for(let j=Math.floor((y-radius-120)/CHUNK_SIZE);j<=Math.floor((y+radius+120)/CHUNK_SIZE);j++)
    for(let i=Math.floor((x-radius-120)/CHUNK_SIZE);i<=Math.floor((x+radius+120)/CHUNK_SIZE);i++){
     const key=i+':'+j;if(!chunks.has(key))chunks.set(key,describeChunk(content,i,j));
     if(chunks.get(key).obstacles.some(o=>blocksPoint(o,x,y,radius)))return false;
    }
   return true;
  };
  for(let n=1;n<points.length;n++){
   const a=points[n-1],b=points[n],steps=Math.max(1,Math.ceil(dist(a,b)/12));
   for(let i=0;i<=steps;i++){
    const x=a.x+(b.x-a.x)*i/steps,y=a.y+(b.y-a.y)*i/steps;
    assert.ok(walkable(x,y),gate.region+' blocked at '+x+','+y);
   }
  }
  const markers=mapPlaces(content).filter(p=>p.id===gate.id);
  assert.equal(markers.length,1);assert.equal(markers[0].mapKind,'catacomb');
  assert.equal(markers[0].x,gate.x);assert.equal(markers[0].y,gate.y);
  assert.match(mapName(markers[0],'ru'),/^Катакомбы /);
  assert.match(mapName(markers[0],'en'),/^Catacombs of /);
  assert.match(mapName(markers[0],'es'),/^Catacumbas de /);
  for(const lng of ['ru','en','es'])assert.ok(mapLegendEntries(content,lng).some(p=>p.kind==='catacomb'&&p.label));
 }
 const forest=getRegionContent('forest');
 assert.ok(!mapPlaces(forest).some(p=>p.mapKind==='catacomb'));
 assert.ok(!forest.accessPaths.some(r=>r.goalKind==='catacomb'));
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
