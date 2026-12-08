import test from 'node:test';
import assert from 'node:assert/strict';
import {CAPITAL_LOCATIONS,CAPITAL_ARRIVAL_VERSION} from '../js/world/capitalLocations.js';
import {Save} from '../js/systems/save.js';
import {HERO_START,capitalTown,respawnAtTown} from '../js/world/towns.js';
import {WorldRuntime} from '../js/world/WorldRuntime.js';
import {MonsterStream} from '../js/monsters/MonsterStream.js';
import {VELARON_WOLF_CLEARING} from '../js/world/capitalMonsterSpawns.js';
import {createCharacter} from '../js/characters/Character.js';
import {getRegionContent,getTask10RegionContent} from '../js/world/regionContent.js';
import {biomeZones} from '../js/world/biomes.js';
import {regionRoads,worldWalkable} from '../js/world/chunkGeometry.js';
import {buildRoadRoundPlan,paintedRoadPlan} from '../js/world/render/RoadCurves.js';

for(const [region,c] of Object.entries(CAPITAL_LOCATIONS))test(region+' migrates old capital saves, preserving ordinary saved positions',()=>{
 const old={version:3,region,x:c.old.x+313,y:c.old.y+26,name:'OldCapital',gold:777,
  level:33,xp:13579,inventory:[{id:'potionHp',quantity:2}],quests:{forestWolves:{state:'active',progress:2}}};
 const upgraded=Save.normalize(old),hero=createCharacter(upgraded),point=p=>[p.x,p.y];
 assert.equal(upgraded.capitalArrivalVersion,CAPITAL_ARRIVAL_VERSION);
 assert.deepEqual(point(hero),point(c.center));
 assert.ok(worldWalkable(getRegionContent(region),hero.x,hero.y,18));
 assert.equal(upgraded.gold,777);assert.deepEqual(upgraded.quests,old.quests);
 assert.deepEqual(upgraded.inventory,Save.normalize({...old,...c.center}).inventory);
 assert.deepEqual(point(Save.normalize({...hero,...c.old})),point(c.old),'a later walk on the old road is not moved again');
 const away={...old,x:c.old.x+506,y:c.old.y};assert.deepEqual(point(Save.normalize(away)),point(away));
 const dungeon={...old,region:'dungeon1',dungeonSession:{dungeonId:'dungeon1'}};assert.deepEqual(point(Save.normalize(dungeon)),point(dungeon));
});
test('new characters start at Velaron; existing characters retain their coordinates',()=>{
 const fresh=Save.normalize(createCharacter());
 assert.deepEqual([fresh.region,fresh.x,fresh.y],['forest',HERO_START.x,HERO_START.y]);
 assert.deepEqual([fresh.x,fresh.y],[8367,12800]);
 const legacy=createCharacter(Save.normalize(createCharacter({x:1030,y:1140})));
 assert.deepEqual([legacy.region,legacy.x,legacy.y],['forest',1030,1140]);
});
test('resurrection from every map, dungeon and arena lands safely in Velaron',()=>{
 const content=getRegionContent('forest'),city=content.towns.find(t=>t.id===CAPITAL_LOCATIONS.forest.townId);
 assert.ok(worldWalkable(content,HERO_START.x,HERO_START.y,22));
 assert.ok(Math.hypot(HERO_START.x-city.x,HERO_START.y-city.y)<city.safeRadius);
 for(const region of ['forest','north','ancient','desert','arena','dungeon1-easy','catacombs-north:5']){
  const hero=createCharacter({region,level:25,x:5000,y:4000});
  hero.hp=0;hero.mp=0;hero.returnLocation={region:'north',x:2000,y:1800};
  if(region.includes('dungeon')||region.includes('catacombs'))hero.dungeonSession={dungeonId:region,floor:5};
  hero.worldState={monsters:{sample:{deadUntil:999}}};
  let loads=0,resets=0;
  WorldRuntime.prototype.respawn.call({scene:{hero,controls:{reset(){resets++;}}},content:{arena:region==='arena'},load(){loads++;}});
  assert.deepEqual([hero.region,hero.x,hero.y],['forest',city.spawn.x,city.spawn.y]);
  assert.equal(hero.hp,Math.round(hero.maxHp*.4));assert.equal(hero.mp,Math.round(hero.maxMp*.4));
  assert.equal(hero.dungeonSession,null);assert.equal(hero.returnLocation,null);
  assert.equal(loads,1);assert.equal(resets,1);
  assert.equal(hero.worldState.monsters.sample.deadUntil,999);
 }
 assert.equal(capitalTown('unknown').id,'riverhaven');
 const hero=createCharacter();respawnAtTown(hero,{region:'north',spawn:{x:1,y:2}});
 assert.deepEqual([hero.region,hero.x,hero.y],['north',1,2],'explicit script destinations are still supported');
});
test('Velaron starter wolves are walkable, stream properly and do not move the old camp',()=>{
 const content=getRegionContent('forest'),id='forest-starter-wolves';
 const camp=content.camps.find(c=>c.id===id),original=getTask10RegionContent('forest').camps.find(c=>c.id===id);
 assert.deepEqual([camp.x,camp.y,camp.radius],[original.x,original.y,original.radius]);
 assert.deepEqual(camp.spawns.map(s=>s.id),original.spawns.map(s=>s.id));
 const wolves=camp.spawns.filter(s=>s.patrolHome);
 assert.equal(wolves.length,6);
 const town=CAPITAL_LOCATIONS.forest.center;
 for(const wolf of wolves){
  assert.ok(worldWalkable(content,wolf.x,wolf.y,32));
  assert.ok(Math.hypot(wolf.x-town.x,wolf.y-town.y)>758);
  assert.equal(wolf.level,1);
 }
 // Check a continuous walking route from the town landing via the only gate.
 const route=[HERO_START,{x:8980,y:12800},{x:9130,y:12900},{x:9230,y:13040},{x:9190,y:13100},VELARON_WOLF_CLEARING];
 for(let i=1;i<route.length;i++)for(let step=0;step<=30;step++){
  const a=route[i-1],b=route[i],t=step/30;
  assert.ok(worldWalkable(content,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,16),'clear walking route to the wolves');
 }
 const stream=new MonsterStream(content,{...VELARON_WOLF_CLEARING},d=>({homeX:d.x,homeY:d.y,...d}),()=>{});
 stream.update();
 for(const wolf of wolves){
  const actor=stream.loaded.get(wolf.id);
  assert.equal(actor?.campId,id);
  assert.equal(actor.campX,VELARON_WOLF_CLEARING.x);
 }
});

test('same-material road joins, nonvertex crossings and trail shoulders round without moving any route',()=>{
 const p=(x,y)=>({x,y}),r=(from,to,id,secondary=false)=>({id,from,to,width:secondary?40:86,secondary});
 const through=r(p(-500,0),p(600,0),'main'),across=r(p(45,-470),p(45,590),'cross'),trail=r(p(290,0),p(290,320),'trail',true);
 const fork=r(p(0,800),p(330,1200),'fork'),arm=r(p(0,800),p(600,1030),'arm'),tail=r(p(0,800),p(-300,520),'tail');
 const roads=[through,across,trail,fork,arm,tail],original=structuredClone(roads),plan=buildRoadRoundPlan(roads);
 assert.equal(plan.get(trail).fillets.length,2);
 assert.equal([through,across].flatMap(a=>plan.get(a).fillets).length,4);
 assert.ok([fork,arm,tail].flatMap(a=>plan.get(a).fillets).length>=2);
 const shapes=paintedRoadPlan(roads,[],{x:0,y:0,width:512,height:512});
 assert.ok(shapes.some(x=>x.road===trail&&x.filletOnly),'fillets are indexed across streaming boundaries');
 assert.deepEqual(roads,original);
});

test('each map renders curved paved shoulders and its relocated capital approach keeps its original connection',()=>{
 for(const [region,c] of Object.entries(CAPITAL_LOCATIONS)){
  const content=getRegionContent(region),roads=regionRoads(content),plan=buildRoadRoundPlan(roads);
  const approach=roads.find(r=>r.id===region+'-capital-approach'),other=roads.filter(r=>!r.secondary);
  assert.ok(other.filter(r=>plan.get(r).fillets.length).length>=2,region);
  assert.deepEqual(approach.from,c.approach.at(-1));assert.ok(worldWalkable(content,approach.from.x,approach.from.y,18),region);
  if(region==='desert'){
   const town=content.towns.find(t=>t.id===c.townId),oasis=biomeZones(content).find(z=>z.id==='caravan-oasis');
   for(const lang of ['ru','en','es'])assert.notEqual(oasis.names[lang],town.names[lang]);
   const arms=roads.filter(r=>[r.from,r.to].some(p=>p.x===1600&&p.y===1800));
   assert.ok(arms.some(r=>!r.secondary&&plan.get(r).fillets.length),'paved fork shown in the screenshot is rounded');
  }
 }
});
