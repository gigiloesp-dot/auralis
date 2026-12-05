import test from 'node:test';
import assert from 'node:assert/strict';
import {CAPITAL_LOCATIONS,CAPITAL_ARRIVAL_VERSION} from '../js/world/capitalLocations.js';
import {Save} from '../js/systems/save.js';
import {createCharacter} from '../js/characters/Character.js';
import {getRegionContent} from '../js/world/regionContent.js';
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
test('new characters still start in the first quest village',()=>{
 const fresh=Save.normalize(createCharacter({x:1030,y:1140}));
 assert.deepEqual([fresh.region,fresh.x,fresh.y],['forest',1030,1140]);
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
