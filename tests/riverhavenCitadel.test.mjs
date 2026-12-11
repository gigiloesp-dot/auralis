import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {CITADEL as A,citadelBlocks,citadelMapGeometry} from '../js/world/riverhavenCitadel.js';
import {citadelCameraWeight,citadelFor} from '../js/world/riverhavenCitadel.js';
import {worldWalkable,describeChunk,regionRoads} from '../js/world/chunkGeometry.js';
import {walkingSurfaceHeight,projectSurface,projectTerrain,unprojectSurface} from '../js/world/surface.js';
import {npcWalkableChecker,npcLineClear,settlementNpcPatrols} from '../js/world/settlementNpcPatrols.js';
import {capitalTownLife} from '../js/world/capitalTownLife.js';
import {NPC_TRAVEL_RECEIVERS} from '../js/world/npcTravelData.js';
import {nearestTown} from '../js/world/towns.js';
import {NPCS} from '../js/npc/npcData.js';
const c=getRegionContent('forest'),{x,y}=c.riverhavenCitadel;
const xy=(u,v)=>({x:x+u,y:y+v});
const block=(u,v,r=12)=>citadelBlocks(c,x+u,y+v,r);
test('a water ring blocks entry on all sides except one central stone crossing',()=>{
 const sides=[];
 for(let v=-360;v<=360;v+=5)if(!block(590,v))sides.push(v);
 assert.ok(sides.length>15&&sides.every(v=>Math.abs(v)+12<=A.gate));
 for(let v=-390;v<=390;v+=13)assert.ok(block(-590,v));
 for(let u=-500;u<=500;u+=13)for(const v of [-485,485])assert.ok(block(u,v));
 for(let u=435;u<=690;u+=8)assert.ok(worldWalkable(c,x+u,y,15),String(u));
 assert.equal(c.capitalProps.filter(p=>p.decoration.kind==='capitalGate').length,1);
 assert.equal(c.capitalProps.find(p=>p.decoration.kind==='capitalGate').obstacle.r,0);
 assert.ok(citadelMapGeometry(c).moat.length===8);
 for(const id of ['north','ancient','desert'])assert.equal(citadelFor(getRegionContent(id)),undefined);
});
test('only the staircase links two real heights; the bridge does not lift the ground',()=>{
 const h=(u,v=0)=>walkingSurfaceHeight(c,x+u,y+v);
 assert.equal(h(125),0);assert.equal(h(-180),A.levelHeight);
 assert.ok(h(-38)>0&&h(-38)<A.levelHeight);
 let previous=0;
 for(let u=A.stairFoot;u>=A.upperEdge;u-=2){
  const at=h(u);assert.ok(at>=previous&&at-previous<1);previous=at;
  assert.ok(worldWalkable(c,x+u,y,15),String(u));
 }
 assert.ok(block(-60,A.stairHalf-4));assert.ok(block(A.upperEdge,250));
 const bridge=xy(608,0);assert.ok(projectSurface(bridge.x,bridge.y,c).y<projectTerrain(bridge.x,bridge.y,c).y);
 const upper=xy(-225,-59),p=projectSurface(upper.x,upper.y,c),q=unprojectSurface(p.x,p.y,c);
 assert.ok(Math.hypot(q.x-upper.x,q.y-upper.y)<1.5);
});
test('all seven service posts and landing are fixed, reachable and preserve NPC ids',()=>{
 const town=c.towns.find(t=>t.id==='riverhaven'),clear=npcWalkableChecker(c,14),plan=settlementNpcPatrols(c);
 const home=NPC_TRAVEL_RECEIVERS.find(r=>r.region==='forest'&&r.home);
 assert.deepEqual(town.spawn,{x:home.x,y:home.y});assert.deepEqual(nearestTown({region:'forest',...town.spawn}).spawn,town.spawn);
 assert.ok(clear(town.spawn)&&walkingSurfaceHeight(c,...Object.values(town.spawn))===0);
 const chain=[town.spawn],seen=new Set();const step=20;
 for(let i=0;i<chain.length;i++){
  const p=chain[i];for(const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]]){
   const q={x:p.x+dx,y:p.y+dy},k=q.x+','+q.y;
   if(seen.has(k)||Math.abs(q.x-x)>A.right-10||Math.abs(q.y-y)>A.bottom-10)continue;
   seen.add(k);if(clear(q)&&npcLineClear(p,q,clear))chain.push(q);
  }
 }
 const npcs=c.npcs.filter(n=>n.townId==='riverhaven');
 assert.equal(npcs.length,7);
 for(const n of npcs){
  assert.ok(clear(n)&&plan.get(n.id).kind==='stand',n.id);
  if(n.id!=='vip-merchant-forest')assert.deepEqual([NPCS.find(q=>q.id===n.id).x,NPCS.find(q=>q.id===n.id).y],[n.x,n.y],n.id);
  assert.ok(chain.some(p=>Math.hypot(n.x-p.x,n.y-p.y)<75&&npcLineClear(p,n,clear)),n.id);
 }
 const life=capitalTownLife(c);assert.ok(life.walkers>=2&&life.residents.length<=6);
 const residentClear=npcWalkableChecker(c);
 for(const n of life.residents){
  const route=life.routes.get(n.id);assert.ok(route.points.slice(1).every((p,i)=>npcLineClear(route.points[i],p,residentClear)),n.id);
 }
 const approach=regionRoads(c).filter(r=>r.id==='forest-capital-approach');
 for(const {from,to} of approach)for(let i=0;i<=12;i++)assert.ok(clear({x:from.x+(to.x-from.x)*i/12,y:from.y+(to.y-from.y)*i/12}));
 for(const {decoration:d} of c.capitalProps){
  assert.ok(describeChunk(c,Math.floor(d.x/512),Math.floor(d.y/512)).decorations.some(p=>p.id===d.id));
 }
});

test('scenic framing is local to the approach and upper courtyard and leaves other maps unchanged',()=>{
 assert.equal(citadelCameraWeight(c,x+655,y),1);
 assert.ok(citadelCameraWeight(c,x-300,y)>.6);
 assert.equal(citadelCameraWeight(c,x+655,y+300),0);
 assert.equal(citadelCameraWeight(c,x+1100,y),0);
 assert.equal(citadelCameraWeight(getRegionContent('north'),x+655,y),0);
});

test('the relocated fountain is central and walkable on all sides without obstructing the gate-to-stair lane',()=>{
 const fountain=c.capitalProps.find(p=>p.decoration.style==='citadel-fountain').decoration;
 assert.ok(Math.abs(fountain.x-(x+(A.right+A.stairFoot)/2))<35);
 assert.ok(Math.abs(fountain.y-y)<75);
 for(let i=0;i<32;i++){
  const t=i*Math.PI/16;
  assert.ok(worldWalkable(c,fountain.x+Math.cos(t)*86,fountain.y+Math.sin(t)*86,14));
 }
 for(let u=A.stairFoot;u<A.right;u+=10)assert.ok(worldWalkable(c,x+u,y,15));
});


test('gate guards and nearby service NPCs stand outside the projected arch and away from the bridge lane',()=>{
 const service=c.npcs.filter(n=>['tovis','forest-weaponsmith'].includes(n.id));
 const life=capitalTownLife(c),guards=life.residents.filter(n=>life.routes.get(n.id)?.kind==='stand');
 assert.equal(service.length,2);assert.equal(guards.length,2);
 for(const n of [...service,...guards]){
  assert.ok(Math.abs((n.x-x-A.right)-(n.y-y))*Math.SQRT1_2>160,n.id);
  assert.ok(worldWalkable(c,n.x,n.y,14),n.id);
 }
});

test('native isometric buildings keep their original aspect and anchor to the nearest ground corner',async()=>{
 const {velaronSolidFrame}=await import('../js/world/render/VelaronSpriteArt.js');
 const diamond=[{x:50,y:0},{x:120,y:35},{x:60,y:65},{x:0,y:30}];
 for(const kind of ['hall','market','cottage-teal','cottage-clay']){
  const frame=velaronSolidFrame(kind,diamond,{width:500,height:420});
  assert.equal(frame.height,frame.width*420/500);
  assert.ok(frame.x<diamond[2].x&&frame.x+frame.width>diamond[2].x);
  assert.ok(frame.y+frame.height>=diamond[2].y&&frame.y+frame.height<diamond[2].y+4);
 }
 assert.equal(velaronSolidFrame('gatehouse',diamond,{width:500,height:420}),null);
});

test('fixed services and guards occupy separate visible positions on both levels',()=>{
 const posts=c.npcs.filter(n=>n.townId==='riverhaven');
 const life=capitalTownLife(c);
 const all=[...posts,...life.residents.filter(n=>life.routes.get(n.id)?.kind==='stand')];
 assert.equal(all.length,9);
 assert.equal(posts.filter(n=>walkingSurfaceHeight(c,n.x,n.y)>0).length,4);
 for(const [i,n] of all.entries())for(const k of all.slice(i+1)){
  const a=projectSurface(n.x,n.y,c),b=projectSurface(k.x,k.y,c);
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>110,n.id+' / '+k.id);
 }
});
