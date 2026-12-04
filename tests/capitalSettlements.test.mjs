import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent,getTask10RegionContent} from '../js/world/regionContent.js';
import {CAPITAL_TOWN_IDS} from '../js/world/capitalLayout.js';
import {describeChunk,CHUNK_SIZE,regionRoads,worldWalkable} from '../js/world/chunkGeometry.js';
import {lineClear} from '../js/combat/geometry.js';
import {NPC_TRAVEL_RECEIVERS} from '../js/world/npcTravelData.js';
import {isNpcTeleporter,npcTravelOptions} from '../js/world/npcTravel.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';

const capitalDimensions=({x,y,halfSize:s})=>[x-s,y-s,x+s,y+s];
const rail=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
for(const [id,townId] of Object.entries(CAPITAL_TOWN_IDS))test(id+' capital keeps inherited arrivals and opens its stone wall on every existing road',()=>{
 const c=getRegionContent(id),original=getTask10RegionContent(id),town=c.towns.find(t=>t.id===townId),{capitalProps,capital}=c;
 const legacy={...c,capital:null,capitalProps:[],capitalClearedScenery:new Set()};
 const [left,top,right,bottom]=capitalDimensions(capital);
 assert.deepEqual(c.towns,original.towns); // includes old respawn and scroll arrival XY
 const home=NPC_TRAVEL_RECEIVERS.find(r=>r.region===id&&r.home);
 assert.deepEqual(town.spawn,{x:home.x,y:home.y});
 assert.ok(worldWalkable(c,home.x,home.y,18));
 assert.equal(c.receivers.length,3);
 assert.deepEqual(c.roads,original.roads);
 assert.ok(capital.halfSize>=480);
 assert.ok(capitalProps.filter(p=>p.decoration.kind==='capitalWall').length>=25);
 assert.ok(capitalProps.filter(p=>p.decoration.kind==='capitalHouse').length>=10);
 const castles=capitalProps.filter(p=>p.decoration.id.endsWith('-capital-castle'));
 assert.equal(castles.length,1);
 assert.equal(castles[0].decoration.style,{forest:'moss-keep',north:'snow-hold',ancient:'old-citadel',desert:'sand-fort'}[id]);
 const cottages=capitalProps.filter(p=>p.decoration.style.startsWith('cottage-'));
 assert.ok(cottages.length>=10&&cottages.every(p=>p.decoration.height<.56*castles[0].decoration.height));
 if(id==='north')assert.ok(capitalProps.some(p=>p.decoration.style==='timber'));
 if(id==='forest'||id==='ancient')assert.ok(new Set(capitalProps.filter(p=>p.decoration.style==='fallen').map(p=>p.decoration.height)).size>=4);
 assert.equal(new Set(capitalProps.map(p=>p.decoration.id)).size,capitalProps.length);
 const newObstacles=capitalProps.map(p=>p.obstacle);
 const gates=new Set();
 for(const r of regionRoads(c)){
  assert.ok(lineClear(r.from,r.to,newObstacles,r.width/2+18),r.id);
  if(r.accessTrail)continue;
  for(const [axis,edge,low,high] of [['x',left,top,bottom],['x',right,top,bottom],['y',top,left,right],['y',bottom,left,right]]){
   const delta=r.to[axis]-r.from[axis];
   if(!delta)continue;
   const t=(edge-r.from[axis])/delta;
   const p=rail(r.from,r.to,t),other=p[axis==='x'?'y':'x'];
   if(t<0||t>1||other<low||other>high)continue;
   if(!worldWalkable(legacy,p.x,p.y,18))continue; // do not claim a formerly blocked baseline route
   assert.ok(worldWalkable(c,p.x,p.y,18),r.id+' '+axis+':'+edge);
   gates.add(axis+':'+edge);
  }
 }
 assert.ok(gates.size>=2,'walkable road gates on at least two sides');
 for(const {obstacle:o,decoration:d} of capitalProps){
  assert.deepEqual(o.polygons[0],d.groundFootprint);
  assert.ok(!worldWalkable(c,o.x,o.y,12),o.id);
  const chunk=describeChunk(c,Math.floor(o.x/CHUNK_SIZE),Math.floor(o.y/CHUNK_SIZE));
  assert.equal(chunk.decorations.filter(prop=>prop.id===d.id).length,1,d.id);
 }
 for(const n of [
  ...c.npcs,...c.receivers,...DUNGEONS.filter(d=>d.region===id),...c.bosses,...c.camps.flatMap(camp=>[camp,...camp.spawns])
 ].filter(n=>n.x>=left-160&&n.x<=right+160&&n.y>=top-160&&n.y<=bottom+160)){
  if(worldWalkable(legacy,n.x,n.y,18))assert.ok(worldWalkable(c,n.x,n.y,18),n.id);
 }
});

test('interregional NPC travel still offers the exact two neighboring capitals and two local links',()=>{
 for(const id of Object.keys(CAPITAL_TOWN_IDS)){
  const c=getRegionContent(id);
  for(const npc of c.npcs.filter(isNpcTeleporter)){
   const links=npcTravelOptions({region:id,hp:100,x:npc.x,y:npc.y},npc);
   assert.equal(links.length,4,npc.id);
   assert.equal(links.filter(d=>d.home).length,2,npc.id);
   assert.equal(links.filter(d=>d.region===id).length,2,npc.id);
   for(const d of links.filter(d=>d.home)){
    const capital=getRegionContent(d.region).capital;
    assert.deepEqual([d.x,d.y],[capital.x,capital.y],d.id);
   }
  }
 }
});
