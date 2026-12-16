import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable,regionRoads,describeChunk,CHUNK_SIZE} from '../js/world/chunkGeometry.js';
import {npcWalkableChecker,npcLineClear} from '../js/world/settlementNpcPatrols.js';
import {capitalTownLife} from '../js/world/capitalTownLife.js';
import {npcTravelOptions,npcTravelDestination} from '../js/world/npcTravel.js';
import {eldorasPoint,ELDORAS_STAIR,ELDORAS_BRIDGE} from '../js/world/eldorasTown.js';
import {sarvelPoint,sarvelWaterPolygons} from '../js/world/sarvelTown.js';
import {projectSurface,unprojectSurface,walkingSurfaceHeight} from '../js/world/surface.js';
import {chunkWaterRipples} from '../js/world/render/SurfaceWaterMotion.js';

const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
for(const [region,key] of [['ancient','eldoras'],['desert','sarvel']])test(key+' preserves the roads, real NPC services, walkable travel home and a decorative outskirts castle',()=>{
 const c=getRegionContent(region),center=c[key],clear=npcWalkableChecker(c,17),town=c.towns.find(t=>t.id===c.capital.townId);
 assert.ok(c.capitalProps.length>=30);
 const castle=c.capitalProps.find(p=>p.decoration.style===key+'-castle')?.decoration;
 assert.ok(castle&&gap(castle,center)>800);
 assert.ok(c.npcs.every(n=>gap(n,castle)>160)&&c.portals.every(p=>gap(p,castle)>160));
 assert.ok(!worldWalkable(c,castle.x,castle.y,12));
 const roads=regionRoads(c).filter(r=>r.id===region+'-capital-approach'||r.id.startsWith(key+'-'));
 assert.ok(roads.length>50);
 for(const r of roads)assert.ok(npcLineClear(r.from,r.to,clear),r.id+' hides a collision');
 const services=c.npcs.filter(n=>n.townId===town.id),home=c.receivers.find(r=>r.home);
 assert.ok(services.length>=7&&clear(home)&&gap(home,town.spawn)<1);
 for(const npc of services)assert.ok(clear(npc)&&gap(npc,town.spawn)<town.safeRadius,npc.id);
 const portal=services.find(n=>n.roles.includes('teleporter')),hero={region,hp:100,x:portal.x,y:portal.y};
 for(const target of npcTravelOptions(hero,portal))assert.ok(npcTravelDestination(hero,portal.id,target.id).ok,target.id);
 for(const {decoration:d} of c.capitalProps){
  assert.equal(describeChunk(c,Math.floor(d.x/CHUNK_SIZE),Math.floor(d.y/CHUNK_SIZE)).decorations.filter(p=>p.id===d.id).length,1,d.id);
 }
 assert.ok(capitalTownLife(c).walkers>=2);
});
test('Eldoras is genuinely elevated and the stairs, gallery and bridge are walkable in projection',()=>{
 const c=getRegionContent('ancient'),to=(...p)=>eldorasPoint(c.eldoras,...p);
 const clear=npcWalkableChecker(c,15),{top,bottom,center}=ELDORAS_STAIR,b=ELDORAS_BRIDGE;
 const route=[to(0,0),to(center,bottom),to(center,top),to(-45,-425),to(b.center,-451),to(b.center,b.back)];
 assert.ok(route.slice(1).every((p,i)=>npcLineClear(route[i],p,clear)));
 assert.ok(walkingSurfaceHeight(c,route[3].x,route[3].y)>68);
 assert.ok(walkingSurfaceHeight(c,route[0].x,route[0].y)<1);
 for(const p of route){
  const at=projectSurface(p.x,p.y,c),other=unprojectSurface(at.x,at.y,c);
  assert.ok(gap(p,other)<2.5);
 }
});
test('Sarvel basin and canals have moving water as well as solid shores and three usable bridges',()=>{
 const c=getRegionContent('desert'),to=(...p)=>sarvelPoint(c.sarvel,...p);
 assert.equal(sarvelWaterPolygons(c.sarvel).length,5);
 const basin=to(-116,-294);
 assert.ok(!worldWalkable(c,basin.x,basin.y,12));
 const [cx,cy]=[basin.x,basin.y].map(v=>Math.floor(v/CHUNK_SIZE));
 assert.ok(chunkWaterRipples(c,describeChunk(c,cx,cy)).some(r=>r.kind==='pool'));
 const bridges=c.capitalProps.map(d=>d.decoration).filter(d=>d.style==='sarvel-bridge');
 assert.equal(bridges.length,3);
 const clear=npcWalkableChecker(c,14);
 for(const d of bridges)assert.ok(clear(d),d.id);
 for(const p of [to(248, -274),to(384,-274),to(-146,23)])assert.ok(clear(p));
 for(const p of [to(310,-274),to(-146,113)])assert.ok(!clear(p));
});
