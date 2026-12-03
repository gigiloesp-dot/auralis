import test from 'node:test';
import assert from 'node:assert/strict';
import {blocksPoint,lineClear,clearDashPosition,moveWithCollision} from '../js/combat/geometry.js';
import {buildingObstacle,BUILDING_CHUNK_REACH} from '../js/world/buildingFootprints.js';
import {recoverPosition} from '../js/world/recoverPosition.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {riverBlocked,worldWalkable,describeChunk,CHUNK_SIZE} from '../js/world/chunkGeometry.js';
import {bridgeLayout,bridgePoint,bridgeCoordinates,bridgeHeight,inBridgePassage,bridgeRailBlocked,channelHalfWidth,channelX,channelOutline,oasisBridge} from '../js/world/regionalBridges.js';
import {surfaceHeight,terrainSurfaceHeight,projectSurface,unprojectSurface,surfaceMesh} from '../js/world/surface.js';
import {project} from '../js/world/projection.js';
import {environmentFrame} from '../js/assets/environmentArt.js';
import {desertFrame} from '../js/assets/desertArt.js';
import {climateFrame} from '../js/assets/climateArt.js';
import {MONSTER_TYPES} from '../js/monsters/monsters.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';

const near=(actual,expected,tolerance=1e-4)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);
const square={x:100,y:100,r:100,minX:90,minY:90,maxX:110,maxY:110,polygons:[[{x:90,y:90},{x:110,y:90},{x:110,y:110},{x:90,y:110}]]};

test('all3751 live monster homes clear actual neighboring foundations and water at their calibrated body radii',()=>{
 let homes=0,camps=0,neighborChunks=0;const residentIds=new Set(),radii=new Set();
 for(const id of ['forest','north','ancient','desert']){
  const c={...getRegionContent(id),dungeons:DUNGEONS.filter(d=>d.region===id)},chunks=new Map(),reach=id==='forest'?BUILDING_CHUNK_REACH:120;
  const chunk=(cx,cy)=>{const key=cx+','+cy;if(!chunks.has(key))chunks.set(key,describeChunk(c,cx,cy));return chunks.get(key);};
  for(const camp of c.camps){camps++;for(const spawn of camp.spawns){
   const radius=movementProfile(MONSTER_TYPES[spawn.type]).collisionRadius;assert.ok(Number.isFinite(radius)&&radius>0,spawn.id+' calibrated radius');radii.add(radius);
   assert.equal(residentIds.has(spawn.id),false,spawn.id+' unique');residentIds.add(spawn.id);
   assert.ok(spawn.x>=radius&&spawn.y>=radius&&spawn.x<=c.width-radius&&spawn.y<=c.height-radius,spawn.id+' bounds');
   assert.equal(riverBlocked(c,spawn.x,spawn.y,radius),false,spawn.id+' water');
   const ownX=Math.floor(spawn.x/CHUNK_SIZE),ownY=Math.floor(spawn.y/CHUNK_SIZE);
   for(let cy=Math.max(0,Math.floor((spawn.y-radius-reach)/CHUNK_SIZE));cy<=Math.min(Math.ceil(c.height/CHUNK_SIZE)-1,Math.floor((spawn.y+radius+reach)/CHUNK_SIZE));cy++)for(let cx=Math.max(0,Math.floor((spawn.x-radius-reach)/CHUNK_SIZE));cx<=Math.min(Math.ceil(c.width/CHUNK_SIZE)-1,Math.floor((spawn.x+radius+reach)/CHUNK_SIZE));cx++){
    if(cx!==ownX||cy!==ownY)neighborChunks++;
    for(const obstacle of chunk(cx,cy).obstacles)assert.equal(blocksPoint(obstacle,spawn.x,spawn.y,radius),false,`${spawn.id} foundation ${cx},${cy}/${obstacle.kind}`);
   }
   homes++;
  }}
 }
 assert.equal(camps,341);assert.equal(homes,3751);assert.equal(residentIds.size,3751);
 assert.ok(neighborChunks>3751,'audit includes neighboring owning chunks');assert.ok(radii.size>1,'audit uses species body profiles');
});

test('foundation collision uses convex ground sections, body radius and swept lines rather than broad circles',()=>{
 assert.equal(blocksPoint(square,100,100),true);
 assert.equal(blocksPoint(square,140,100),false,'broad radius is not a collider');
 assert.equal(blocksPoint(square,112,100,3),true);
 assert.equal(blocksPoint(square,114,100,3),false);
 assert.equal(blocksPoint(square,112,112,3),true,'rounded corner body contact');
 assert.equal(blocksPoint(square,113,113,3),false);
 assert.equal(lineClear({x:80,y:100},{x:120,y:100},[square]),false,'outside endpoints still sweep through foundation');
 assert.equal(lineClear({x:80,y:114},{x:120,y:114},[square],3),true);
 assert.equal(lineClear({x:80,y:112},{x:120,y:112},[square],3),false);
 assert.equal(lineClear({x:100,y:100},{x:100,y:100},[square]),false);
 const sections={...square,maxX:150,polygons:[square.polygons[0],square.polygons[0].map(p=>({x:p.x+40,y:p.y}))]};
 assert.equal(blocksPoint(sections,120,100,3),false,'disjoint foundation sections leave a gap');
 assert.equal(blocksPoint(sections,140,100),true);
 assert.equal(blocksPoint({x:0,y:0,r:10},12,0,3),true,'legacy circular obstacles retain radius');
 assert.equal(lineClear({x:-20,y:12},{x:20,y:12},[{x:0,y:0,r:10}],3),false);
});

test('walking and dashing stop at the same polygon while legacy circles remain supported',()=>{
 const start={x:50,y:100},target={x:200,y:100},dash=clearDashPosition(start,target,[square],3);
 assert.ok(dash.x<=87&&dash.x>=83);assert.equal(dash.y,100);
 assert.equal(blocksPoint(square,dash.x,dash.y,3),false);
 const walker={...start};moveWithCollision(walker,target.x,target.y,150,[square],3);
 assert.ok(walker.x<=87&&walker.x>=83);assert.equal(walker.y,100);
 const circle=clearDashPosition(start,target,[{x:100,y:100,r:10}],3);
 assert.ok(circle.x<=87&&circle.x>=83);
 assert.deepEqual(start,{x:50,y:100});
});

test('building foundation vertices follow the actual sprite frame anchor, scale and surface in all regions',()=>{
 const cases=[['forest','house',environmentFrame,512,[80,405]],['north','ruin',environmentFrame,512,[55,412]],['ancient','ruinHouse',climateFrame,384,[45,285]],['desert','house',desertFrame,512,[55,403]]];
 for(const [id,kind,frameFor,size,vertex]of cases){
  const c=getRegionContent(id),decoration={x:5400,y:4200,kind,scale:1.75},before=structuredClone(decoration),legacy={x:5400,y:4200,r:30,kind,flightBlocked:true};
  const obstacle=buildingObstacle(c,decoration,legacy),frame=frameFor(kind),anchor=projectSurface(decoration.x,decoration.y,c),p=projectSurface(obstacle.polygons[0][0].x,obstacle.polygons[0][0].y,c);
  near(p.x,anchor.x+(vertex[0]-frame.originX*size)*frame.scale*decoration.scale);
  near(p.y,anchor.y+(vertex[1]-frame.originY*size)*frame.scale*decoration.scale);
  assert.equal(obstacle.flightBlocked,true);assert.deepEqual(decoration,before);
  for(const polygon of obstacle.polygons){
   const center={x:polygon.reduce((n,p)=>n+p.x,0)/polygon.length,y:polygon.reduce((n,p)=>n+p.y,0)/polygon.length};
   assert.equal(blocksPoint(obstacle,center.x,center.y),true,id+'/'+kind);
   for(const p of polygon){assert.ok(p.x>=obstacle.minX&&p.x<=obstacle.maxX&&p.y>=obstacle.minY&&p.y<=obstacle.maxY);assert.ok(Math.hypot(p.x-decoration.x,p.y-decoration.y)<=obstacle.r+1e-8);}
  }
  assert.ok(obstacle.r<=BUILDING_CHUNK_REACH);
 }
 const c=getRegionContent('forest'),legacy={x:10,y:20,r:22,kind:'oak'};
 assert.equal(buildingObstacle(c,{x:10,y:20,scale:1,kind:'oak'},legacy),legacy,'untraced props keep legacy collider');
});

test('position recovery is bounded, deterministic and does not mutate loaded save state',()=>{
 const point={x:100,y:200,hp:7,inventory:['sword']},fallback={x:2000,y:3000},before=structuredClone(point);
 assert.deepEqual(recoverPosition(point,()=>true,fallback),{x:100,y:200});
 assert.deepEqual(recoverPosition(point,(x,y)=>x===124&&y===200,fallback),{x:124,y:200});
 const checked=[];const result=recoverPosition(point,(x,y)=>{checked.push({x,y});return false;},fallback);
 assert.deepEqual(result,fallback);assert.equal(checked.length,1+35*24+1+10*24);
 assert.ok(checked.every(p=>Math.hypot(p.x-point.x,p.y-point.y)<=420+1e-8||Math.hypot(p.x-fallback.x,p.y-fallback.y)<=120+1e-8));
 assert.deepEqual(recoverPosition(point,(x,y)=>x===fallback.x+12&&y===fallback.y,fallback),{x:fallback.x+12,y:fallback.y});
 assert.deepEqual(point,before);assert.deepEqual(fallback,{x:2000,y:3000});
});

for(const id of ['forest','north','ancient','desert'])test(`${id}: modeled bridge deck, channel, rails and touch inversion agree`,()=>{
 const c=getRegionContent(id),bridges=bridgeLayout(c);assert.ok(bridges.length>0);
 for(const b of bridges){
  const mid=bridgePoint(b,0),coordinates=bridgeCoordinates(b,mid.x,mid.y);near(coordinates.u,0);near(coordinates.v,0);
  assert.ok(channelHalfWidth(c,b.y)>0);near(channelX(c,b.y),b.x,1);
  assert.equal(riverBlocked(c,mid.x,mid.y,23),false);assert.equal(inBridgePassage(c,mid.x,mid.y,23),true);
  const rail=bridgePoint(b,0,b.halfDeck);assert.equal(bridgeRailBlocked(c,rail.x,rail.y,12),true);assert.equal(riverBlocked(c,rail.x,rail.y,12),true);
  const water=[-100,100,-150,150,-200,200].map(offset=>({x:channelX(c,b.y+offset),y:b.y+offset})).find(p=>channelHalfWidth(c,p.y)>(c.river?.halfWidth??24)+.01&&!inBridgePassage(c,p.x,p.y,12));
  assert.ok(water,'wide channel has exposed water outside all neighboring decks');assert.equal(riverBlocked(c,water.x,water.y,12),true,'channel away from deck blocks walking');
  for(const u of [-b.halfLength,-b.halfLength*.5,0,b.halfLength*.5,b.halfLength])for(const v of [-b.halfDeck+23,0,b.halfDeck-23]){
   const p=bridgePoint(b,u,v),screen=projectSurface(p.x,p.y,c),back=unprojectSurface(screen.x,screen.y,c);
   const walking=p; // Exact mathematical body/deck boundary must survive floating-point transforms.
   assert.equal(riverBlocked(c,walking.x,walking.y,23),false,'walking body clears deck and approaches');
   near(back.x,p.x,.001);near(back.y,p.y,.001);
   near(surfaceHeight(c,p.x,p.y),terrainSurfaceHeight(c,p.x,p.y)+bridgeHeight(c,p.x,p.y));
  }
  near(bridgeHeight(c,mid.x,mid.y),b.peak);
  const chunk={x:Math.floor(b.x/512)*512,y:Math.floor(b.y/512)*512,width:512,height:512},mesh=surfaceMesh(c,chunk);
  for(const p of mesh.vertices){const flat=project(chunk.x+p.u,chunk.y+p.v,c.height);near(p.y,flat.y-terrainSurfaceHeight(c,chunk.x+p.u,chunk.y+p.v));}
 }
 assert.ok(channelOutline(c).length>4);
 assert.equal(channelHalfWidth({...c,dungeon:true},bridges[0].y),0);assert.equal(channelHalfWidth({...c,arena:true},bridges[0].y),0);
 assert.deepEqual(bridgeLayout({...c,dungeon:true}),[]);assert.deepEqual(bridgeLayout({...c,arena:true}),[]);
});

test('desert river:false still has a finite oasis channel and a traversable raised bridge',()=>{
 const c={...getRegionContent('desert'),river:false},oasis=oasisBridge(c);assert.ok(oasis);
 assert.equal(bridgeLayout(c).length,1);assert.ok(channelHalfWidth(c,oasis.y)>0);
 assert.equal(channelHalfWidth(c,oasis.y+379),0);assert.equal(channelHalfWidth(c,oasis.y-379),0);
 assert.equal(riverBlocked(c,oasis.x,oasis.y,23),false);
 assert.ok(bridgeHeight(c,oasis.x,oasis.y)>0);
 const outline=channelOutline(c);assert.ok(outline.length>4);assert.ok(outline.every(p=>Math.abs(p.y-oasis.y)<=378));
 assert.equal(oasisBridge({...c,dungeon:true}),null);assert.equal(oasisBridge({...c,arena:true}),null);
});

test('north parallel road crossings share one deck without putting a rail across the second original road',()=>{
 const c=getRegionContent('north'),p={x:8187.6,y:8405.271071428571},bridges=bridgeLayout(c);
 assert.equal(bridges.length,4,'shared road crossing retains one visible bridge');
 const shared=bridges[0],local=bridgeCoordinates(shared,p.x,p.y);
 assert.ok(shared.halfDeck>43,'shared deck covers the offset second lane');
 assert.ok(Math.abs(local.v)+18<shared.halfDeck,'walking body fits on the enlarged shared deck');
 assert.equal(riverBlocked(c,p.x,p.y,18),false);
 assert.equal(worldWalkable(c,p.x,p.y,18),true);
 assert.deepEqual(bridges.slice(1).map(b=>b.halfDeck),[43,36,27],'unshared crossings retain their approved widths');
});

for(const id of ['forest','north','ancient','desert'])test(`${id}: published-v32 water rail rules preserve dry-bank road approaches`,()=>{
 const c=getRegionContent(id);let railPoints=0,dryBankPoints=0;
 for(const b of bridgeLayout(c))for(const u of [-.8*b.halfLength,.8*b.halfLength])for(const v of [-b.halfDeck,b.halfDeck]){
  const p=bridgePoint(b,u,v);
  if(!bridgeRailBlocked(c,p.x,p.y,18))continue; // Another shared passage can legitimately cover a rail point.
  railPoints++;const dry=Math.abs(p.x-channelX(c,p.y))>=channelHalfWidth(c,p.y)+18;
  assert.equal(riverBlocked(c,p.x,p.y,18),!dry,'preserve v32 channel collision domain and accessible bank approaches');
  if(dry)dryBankPoints++;
 }
 assert.ok(railPoints>0,'fixture exercises physical rails');
 assert.ok(dryBankPoints>0,'fixture exercises rails beyond the channel collision band');
});
