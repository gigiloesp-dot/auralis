import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent,getTask10RegionContent} from '../js/world/regionContent.js';
import {capitalLanding,CAPITAL_LOCATIONS} from '../js/world/capitalLocations.js';
import {settlementNpcPatrols, npcPatrolLocked} from '../js/world/settlementNpcPatrols.js';
import {questDefinition,QUESTS} from '../js/quests/quests.js';
import {nearestTown} from '../js/world/towns.js';
import {CAPITAL_TOWN_IDS} from '../js/world/capitalLayout.js';
import {describeChunk,CHUNK_SIZE,regionRoads,worldWalkable,distanceToSegment} from '../js/world/chunkGeometry.js';
import {capitalTownLife} from '../js/world/capitalTownLife.js';
import {lineClear} from '../js/combat/geometry.js';
import {NPC_TRAVEL_RECEIVERS} from '../js/world/npcTravelData.js';
import {isNpcTeleporter,npcTravelOptions} from '../js/world/npcTravel.js';
import {SARVEL_CAMP_OFFSETS} from '../js/world/sarvelTown.js';
import {npcWalkableChecker,npcLineClear} from '../js/world/settlementNpcPatrols.js';
import {resolveQuestObjective} from '../js/quests/questNavigation.js';
import {createCharacter} from '../js/characters/Character.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';

const capitalDimensions=({x,y,halfSize:s})=>[x-s,y-s,x+s,y+s];
const rail=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
for(const [id,townId] of Object.entries(CAPITAL_TOWN_IDS))test(id+' capital moves off the road with its residents, arrivals and a clear branch',()=>{
 const c=getRegionContent(id),original=getTask10RegionContent(id),town=c.towns.find(t=>t.id===townId),{capitalProps,capital}=c;
 const legacy={...c,capital:null,capitalProps:[],capitalClearedScenery:new Set()};
 const [left,top,right,bottom]=capitalDimensions(capital);
 const spec=CAPITAL_LOCATIONS[id],approach=c.roads.find(r=>r.id===id+'-capital-approach'),otherTowns=ts=>ts.filter(t=>t.id!==townId);
 assert.deepEqual(otherTowns(c.towns),otherTowns(original.towns));
 const restoredCamps=c.camps.slice(0,original.camps.length).map(camp=>{
  const by=id==='desert'&&SARVEL_CAMP_OFFSETS[camp.id];
  if(!by)return camp;
  const undo=p=>({...p,x:p.x-by.x,y:p.y-by.y});
  return {...undo(camp),spawns:camp.spawns.map(undo)};
 });
 assert.deepEqual(restoredCamps,original.camps);
 assert.deepEqual(c.bosses,original.bosses);
 assert.deepEqual(c.portals,original.portals);
 assert.deepEqual(town.spawn,capitalLanding(spec));
 assert.equal(nearestTown({region:id,...spec.center}).id,townId);
 assert.deepEqual(nearestTown({region:id,...spec.center}).spawn,capitalLanding(spec));
 assert.ok(worldWalkable(c,spec.old.x,spec.old.y,18),'old road remains walkable');
 if(id==='north')assert.deepEqual(c.npcLayoutAnchors.filter(n=>n.role!=='vipMerchant'),original.npcs.map(n=>n.townId!==townId?n:{
  ...n,x:n.x+spec.center.x-spec.old.x,y:n.y+spec.center.y-spec.old.y
 }));
 assert.ok(c.npcs.filter(n=>n.townId===townId).every(n=>worldWalkable(c,n.x,n.y,12)));
 assert.ok(!c.settlementHouses?.some(h=>h.townId===townId));
 assert.ok(c.camps.every(e=>Math.hypot(e.x-capital.x,e.y-capital.y)>=(e.radius||210)+800));
 assert.ok(c.bosses.every(e=>Math.hypot(e.x-capital.x,e.y-capital.y)>=1080));
 const home=NPC_TRAVEL_RECEIVERS.find(r=>r.region===id&&r.home);
 assert.deepEqual(town.spawn,{x:home.x,y:home.y});
 assert.ok(worldWalkable(c,home.x,home.y,18));
 assert.equal(c.receivers.length,['forest','north'].includes(id)?4:5);
 assert.deepEqual(c.roads.filter(r=>r!==approach&&!/^(brastok|eldoras|sarvel)-/.test(r.id||'')),original.roads.filter(r=>!r.id.startsWith(townId+'-extension-lane-')));
 const major=regionRoads(original).filter(r=>!r.secondary);
 assert.ok(major.some(r=>distanceToSegment(approach.from,r.from,r.to)<.02));
 assert.ok(major.every(r=>distanceToSegment(town.spawn,r.from,r.to)>750));
 for(const r of regionRoads(c).filter(r=>r.id===approach.id)){
  const steps=Math.max(1,Math.ceil(Math.hypot(r.from.x-r.to.x,r.from.y-r.to.y)/18));
  for(let i=0;i<=steps;i++){const p=rail(r.from,r.to,i/steps);assert.ok(worldWalkable(c,p.x,p.y,18),JSON.stringify(p));}
 }
 const oldChunk=describeChunk(c,Math.floor(spec.old.x/CHUNK_SIZE),Math.floor(spec.old.y/CHUNK_SIZE));
 assert.ok(!oldChunk.decorations.some(d=>d.id?.startsWith(townId+'-capital-')||d.id?.startsWith(townId+'-extension-house-')));
 assert.ok(!oldChunk.npcs.some(n=>n.townId===townId));
 for(const q of QUESTS.filter(q=>q.type==='explore'&&q.target===townId))assert.deepEqual([q.location.x,q.location.y],[town.spawn.x,town.spawn.y],q.id);
 assert.ok(capital.halfSize>=480);
 if(id==='north'){
  assert.equal(capitalProps.filter(p=>p.decoration.kind==='capitalWall'&&p.decoration.style!=='brastok-palisade').length,0);
  assert.ok(capitalProps.some(p=>p.decoration.style==='brastok-hall'));
  return; // building footprints, two exits up the hill and teleport: brastokTown.test.mjs
 }

 if(id==='ancient'||id==='desert'){
  assert.ok(capitalProps.filter(p=>p.decoration.kind==='capitalHouse').length>=10);
  assert.ok(capitalProps.some(p=>p.decoration.style===(id==='ancient'?'eldoras-castle':'sarvel-castle')));
  return; // southernCapitals.test verifies the replacement layouts and services.
 }
 assert.ok(capitalProps.filter(p=>p.decoration.kind==='capitalWall').length>=25);
 assert.ok(capitalProps.filter(p=>p.decoration.kind==='capitalHouse').length>=(id==='forest'?8:10));
 const castles=capitalProps.filter(p=>p.decoration.id.endsWith('-capital-castle'));
 assert.equal(castles.length,1);
 assert.equal(castles[0].decoration.style,{forest:'citadel-keep',north:'snow-hold',ancient:'old-citadel',desert:'sand-fort'}[id]);
 const cottages=capitalProps.filter(p=>p.decoration.style.startsWith('cottage-'));
 assert.ok(cottages.length>=(id==='forest'?7:10)&&cottages.every(p=>p.decoration.height<.56*castles[0].decoration.height));
 if(id==='ancient')assert.ok(new Set(capitalProps.filter(p=>p.decoration.style==='fallen').map(p=>p.decoration.height)).size>=4);
 assert.equal(new Set(capitalProps.map(p=>p.decoration.id)).size,capitalProps.length);
 const newObstacles=capitalProps.map(p=>p.obstacle).filter(o=>o.r);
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
 assert.ok(gates.size>=1,'walkable gate on the new approach');
 for(const {obstacle:o,decoration:d} of capitalProps){
  if(o.r){assert.deepEqual(o.polygons[0],d.groundFootprint);assert.ok(!worldWalkable(c,o.x,o.y,12),o.id);}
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
   assert.equal(links.length,npc.portalStructure?(['forest','north'].includes(id)?5:6):(['forest','north'].includes(id)?3:4),npc.id);
   assert.equal(links.filter(d=>d.home).length,2,npc.id);
   assert.equal(links.filter(d=>d.region===id).length,npc.portalStructure?(['forest','north'].includes(id)?3:4):(['forest','north'].includes(id)?1:2),npc.id);
   for(const d of links.filter(d=>d.home)){
    const landing=capitalLanding(CAPITAL_LOCATIONS[d.region]);
    assert.deepEqual([d.x,d.y],[landing.x,landing.y],d.id);
   }
  }
 }
});

test('walking routes lengthen without moving fixed posts or crossing scenery',()=>{
 let pacing=0;
 for(const id of Object.keys(CAPITAL_LOCATIONS)){
  const c=getRegionContent(id),plans=settlementNpcPatrols(c);
  for(const n of [...c.npcs,...capitalTownLife(c).residents]){
   const plan=plans.get(n.id)||capitalTownLife(c).routes.get(n.id);if(npcPatrolLocked(n)){
    assert.equal(plan.kind,'stand');assert.deepEqual(plan.points,[n]);continue;
   }
   if(plan.kind==='pace'){pacing++;assert.ok(Math.hypot(plan.points[1].x-plan.points[0].x,plan.points[1].y-plan.points[0].y)>=(n.ambient?24:44),n.id);}
   if(plan.kind==='stand')continue;
   for(let j=1;j<plan.points.length;j++){
    const a=plan.points[j-1],b=plan.points[j],steps=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/5));
    for(let i=0;i<=steps;i++){const p=rail(a,b,i/steps);assert.ok(worldWalkable(c,p.x,p.y,9),n.id);}
   }
  }
 }
 assert.ok(pacing>=7);
});

test('the only two moved desert camps keep their hunt identities and extend existing paths',()=>{
 const c=getRegionContent('desert'),original=getTask10RegionContent('desert'),clear=npcWalkableChecker(c,17);
 const center=c.sarvel,dist=p=>Math.hypot(p.x-center.x,p.y-center.y);
 for(const id of Object.keys(SARVEL_CAMP_OFFSETS)){
  const prev=original.camps.find(a=>a.id===id),camp=c.camps.find(a=>a.id===id);
  assert.ok(dist(camp)>=dist(prev)+190,id);
  assert.ok(camp.spawns.every(p=>clear(p)&&dist(p)>1000),id);
  const trail=c.accessPaths.find(p=>p.goalId===id),end=trail.points.at(-1),approach=c.accessApproaches.find(p=>p.goalId===id);
  assert.deepEqual(approach.point,end);
  assert.deepEqual(approach.center,{x:camp.x,y:camp.y});
  assert.ok(npcLineClear(trail.points.at(-2),end,clear)&&npcLineClear(end,camp,clear),id);
  const quest=QUESTS.find(q=>q.targetCampId===id),hero=createCharacter({...center,region:'desert',level:quest.level,quests:{[quest.id]:{state:'active',progress:0}}});
  const target=resolveQuestObjective(hero,quest);
  assert.deepEqual([target.id,target.x,target.y],[camp.id,camp.x,camp.y],id);
 }
});
