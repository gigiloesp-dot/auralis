import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DUNGEONS,LEGACY_DUNGEONS} from '../js/dungeons/dungeonData.js';
import {canEnterDungeon,enterDungeon,leaveDungeon,dungeonContentForHero} from '../js/dungeons/dungeonSystem.js';
import {createCharacter} from '../js/characters/Character.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {regionRoads,worldWalkable,distanceToSegment,describeChunk,bridgeDescriptors} from '../js/world/chunkGeometry.js';
import {roadDisplayWidth} from '../js/world/render/RoadCurves.js';
import {terrainHazard} from '../js/world/climate.js';
import {mapPlaces} from '../js/world/mapPresentation.js';
import {QUESTS} from '../js/quests/quests.js';
import {resolveQuestObjective} from '../js/quests/questNavigation.js';
import {AUR205_TRAILS} from '../js/world/aur205TrailData.js';
import {approvedCrossingPaths} from '../js/world/approvedCrossings.js';

const routes=JSON.parse(readFileSync(new URL('./fixtures/overworld-dungeon-approaches.json',import.meta.url)));
const gap=(p,r)=>distanceToSegment(p,r.from,r.to)-roadDisplayWidth(r)/2;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rocksAndTrees={forest:/oak|pine|ruinHouse|ruinTower/,north:/snowPine|snowRock|cliff|charredTree/,ancient:/cypress|ruin|rock/,desert:/rock|tower|wall|palm|cactus/};
for(const region of ['forest','north','ancient','desert']){
 const entrances=DUNGEONS.filter(d=>d.region===region),content={...getRegionContent(region),dungeons:entrances},roads=regionRoads(content);
 test(region+': all entrances are secluded off the roads and reachable on foot',()=>{
  const existingTrails=AUR205_TRAILS[region].paths;
  assert.deepEqual(content.accessPaths,[...existingTrails.filter(p=>p.goalKind!=='dungeon'),...approvedCrossingPaths(region)]);
  assert.deepEqual(bridgeDescriptors(content),bridgeDescriptors({...content,accessPaths:[...existingTrails,...approvedCrossingPaths(region)]}));
  for(const d of entrances){
   assert.ok(Math.min(...roads.map(r=>gap(d,r)))>675,d.id+' distance from widened painted road edge');
   assert.ok(!content.accessApproaches.some(p=>p.goalId===d.id),d.id+' no trail stub remains');
   const points=routes[d.id].map(([x,y])=>({x,y}));
   assert.ok(Math.min(...roads.map(r=>distanceToSegment(points[0],r.from,r.to)))<.03,d.id+' reachable road start');
   assert.deepEqual(points.at(-1),{x:d.x,y:d.y});
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.ceil(distance(a,b)/8);
    for(let j=0;j<=n;j++){
     const x=a.x+(b.x-a.x)*j/n,y=a.y+(b.y-a.y)*j/n;
     assert.ok(worldWalkable(content,x,y,22),d.id+' unobstructed route at '+x+','+y);
     assert.equal(!!terrainHazard(content,x,y,roads),false,d.id+' approach has no required terrain damage');
    }
   }
   const nearby=[];for(let y=Math.floor((d.y-430)/512);y<=Math.floor((d.y+430)/512);y++)for(let x=Math.floor((d.x-430)/512);x<=Math.floor((d.x+430)/512);x++)nearby.push(...describeChunk(content,x,y).decorations);
   assert.ok(nearby.filter(p=>distance(p,d)<430&&rocksAndTrees[region].test(p.kind)).length>=2,d.id+' natural cover');
   const marker=mapPlaces(content).find(p=>p.id===d.id);
   assert.deepEqual({x:marker.x,y:marker.y},{x:d.x,y:d.y});
  }
 });
}
for(const [i,d] of DUNGEONS.entries())test(d.id+': current entry, quest and older in-dungeon save use the new clearing',()=>{
 const old=LEGACY_DUNGEONS[i];assert.deepEqual({...d,x:old.x,y:old.y},old);
 const h=createCharacter({level:56,region:d.region,x:old.x,y:old.y});
 assert.equal(canEnterDungeon(h,d.id).reason,'distance');
 const q=QUESTS.find(q=>q.type==='dungeon'&&q.target===d.id);
 assert.deepEqual([q.location.x,q.location.y],[d.x,d.y]);
 h.quests[q.id]={state:'active',progress:0};
 assert.deepEqual([resolveQuestObjective(h,q).x,resolveQuestObjective(h,q).y],[d.x,d.y]);
 Object.assign(h,{x:d.x,y:d.y});
 const entered=enterDungeon(h,d.id,'medium');assert.ok(entered.ok);Object.assign(h,entered.destination);
 const back={region:d.region,x:d.x,y:d.y+80};
 assert.deepEqual(h.returnLocation,back);
 const formerReturn={region:old.region,x:old.x,y:old.y+80};
 h.returnLocation=formerReturn;h.dungeonSession.returnLocation=formerReturn;
 const reloaded=createCharacter(JSON.parse(JSON.stringify(h)));
 assert.equal(dungeonContentForHero(reloaded).id,'dungeon:'+d.id+':medium');
 assert.deepEqual(leaveDungeon(reloaded),{ok:true,destination:back});
 assert.equal(reloaded.dungeonSession,null);assert.equal(reloaded.returnLocation,null);
});
