import test from 'node:test';
import assert from 'node:assert/strict';
import {RELEASE21_DUNGEONS,DIFFICULTIES,createDungeonContent} from '../js/dungeons/dungeonData.js';
import {dungeonFloorContains} from '../js/world/chunkGeometry.js';

const center=r=>({x:r.x+r.width/2,y:r.y+r.height/2});
function checkRoad(content,road){
 for(let i=1;i<road.points.length;i++){
  const a=road.points[i-1],b=road.points[i];
  assert.ok(a.x===b.x||a.y===b.y,road.id+' is orthogonal');
  const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/4);
  for(let n=0;n<=steps;n++){
   const t=n/steps;
   assert.ok(dungeonFloorContains(content,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,18),road.id+' retains body-width floor');
  }
 }
}
test('12 legacy dungeons have individually shaped side galleries, 2 approach links and 1 branching pocket',()=>{
 const shapes=new Set(),topologies=new Set();
 for(const d of RELEASE21_DUNGEONS){
  const c=createDungeonContent(d.id),find=id=>c.roads.find(r=>r.id===id),west=find('side-link-west'),east=find('side-link-east'),spur=find('side-pocket-access'),[gallery,pocket]=c.sideRooms,junction=center(gallery);
  assert.ok(west&&east&&spur);
  const a=c.rooms.findIndex(r=>JSON.stringify(center(r))===JSON.stringify(west.points[0]));
  const b=c.rooms.findIndex(r=>JSON.stringify(center(r))===JSON.stringify(east.points.at(-1)));
  assert.ok(a>=0&&b>a&&b<c.rooms.length-d.bossCount,'side route branches before the first boss');
  assert.deepEqual(west.points.at(-1),junction);assert.deepEqual(east.points[0],junction);
  assert.deepEqual(spur.points[0],junction);assert.deepEqual(spur.points.at(-1),center(pocket));
  topologies.add([spur.points.length,!!find('side-link-middle'),!!find('side-pocket-east-access')].join(':'));
  const legacyBottom=Math.max(...c.rooms.map(r=>r.y+r.height));
  assert.ok(junction.y>legacyBottom+96,'the central loop crosses open floor beyond the old route');
  assert.ok(!dungeonFloorContains(c,junction.x,pocket.y+pocket.height+4,0),'pocket is a dead end bounded by solid wall');
  assert.ok(c.height>pocket.y+pocket.height);
  assert.equal(c.camps.length,c.rooms.length-1,'side galleries do not change encounter IDs');
  c.roads.forEach(road=>checkRoad(c,road));
  shapes.add([a,b,junction.y-legacyBottom,gallery.width,gallery.height,pocket.width,pocket.height].join(':'));
  for(const difficulty of Object.keys(DIFFICULTIES)){
   const mode=createDungeonContent(d.id,difficulty);
   assert.deepEqual(mode.rooms,c.rooms);assert.deepEqual(mode.roads,c.roads);
   assert.deepEqual(mode.walkableRects,c.walkableRects);assert.deepEqual(mode.entry,c.entry);assert.deepEqual(mode.exit,c.exit);
   assert.deepEqual(mode.bosses.map(({id,x,y})=>[id,x,y]),c.bosses.map(({id,x,y})=>[id,x,y]));
   assert.deepEqual(mode.camps.flatMap(c=>c.spawns.map(({id,x,y})=>[id,x,y])),c.camps.flatMap(c=>c.spawns.map(({id,x,y})=>[id,x,y])));
  }
 }
 assert.equal(shapes.size,12);
 assert.equal(topologies.size,4);
});

test('all 15 farm floors preserve the old circuit and gain region-specific alternate walkable paths',async()=>{
 const {CATACOMBS,CATACOMB_FLOOR_COUNT,createCatacombContent}=await import('../js/dungeons/catacombData.js');
 const shapes=new Set();
 for(const d of CATACOMBS)for(let floor=1;floor<=CATACOMB_FLOOR_COUNT;floor++){
  const c=createCatacombContent(d.id,floor),[ring,,stairs,chord,wing]=c.roads;
  assert.equal(ring.points,c.loopWaypoints);assert.deepEqual(ring.points[0],ring.points.at(-1));
  assert.equal(c.camps.length,20);
  assert.equal(c.sideRooms.length,1);
  const onRing=p=>ring.points.slice(1).some((b,i)=>{
   const a=ring.points[i];
   return ((a.x===b.x&&a.x===p.x)||(a.y===b.y&&a.y===p.y))
    &&p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y);
  });
  assert.ok(onRing(chord.points[0])&&onRing(chord.points.at(-1)),'the branch rejoins the ring at both ends');
  assert.ok(chord.points.every(p=>p.y<stairs.points[0].y),'no branch skips the stair or boss access');
  c.roads.forEach(road=>checkRoad(c,road));
  shapes.add([chord.points.length,wing.points.length,onRing(wing.points[0])].join(':'));
 }
 assert.equal(shapes.size,3);
});

test('Viper and Gala all tiers add a detour to an adjacent room, not a bypass to the boss',()=>{
 const length=road=>road.points.slice(1).reduce((n,b,i)=>n+Math.hypot(b.x-road.points[i].x,b.y-road.points[i].y),0);
 for(const id of ['viper-keep','gala-sanctum'])for(const difficulty of Object.keys(DIFFICULTIES)){
  const c=createDungeonContent(id,difficulty),base=c.roads[0],[gallery,spur]=c.roads.slice(-2);
  assert.deepEqual(gallery.points[0],base.points[0]);assert.deepEqual(gallery.points.at(-1),base.points.at(-1));
  assert.ok(length(gallery)>length(base),'detour is not a guard or boss shortcut');
  assert.deepEqual(spur.points.at(-1),center(c.sideRooms[0]));
  assert.ok(c.sideRooms[0].y>=0&&c.sideRooms[0].y+c.sideRooms[0].height<c.height);
  c.roads.forEach(road=>checkRoad(c,road));
 }
});
