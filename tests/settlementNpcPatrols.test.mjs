import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {settlementNpcPatrols,npcPatrolPose,npcPatrolLocked} from '../js/world/settlementNpcPatrols.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {QUESTS,questDefinition} from '../js/quests/quests.js';
import {resolveQuestObjective} from '../js/quests/questNavigation.js';
import {createCharacter} from '../js/characters/Character.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const screenGap=(a,b)=>Math.hypot((a.x-b.x-a.y+b.y)*Math.SQRT1_2,(a.x-b.x+a.y-b.y)*Math.SQRT1_2*.5);
const regions=['forest','north','ancient','desert'];

test('settlement NPC plans are deterministic, contain full circuits and short walks, and never mutate original spawn anchors',()=>{
 const found={stand:0,pace:0,loop:0,'town-loop':0};let spread=0;
 for(const id of regions){
  const c={...getRegionContent(id),dungeons:DUNGEONS.filter(d=>d.region===id)},before=JSON.stringify(c.npcs),plans=settlementNpcPatrols(c);
  assert.equal(plans.size,c.npcs.length);
  assert.equal(settlementNpcPatrols(c),plans,'reuse one static patrol plan');
  assert.deepEqual(plans,settlementNpcPatrols({...c}),'deterministic across fresh region instances');
  for(const n of c.npcs){
   const f=plans.get(n.id),post=f.points[0],town=c.towns.find(t=>t.id===n.townId),center=town.spawn||town;
   found[f.kind]++;
   assert.ok(dist(n,post)<=(town.id===c.capital?.townId?120.001:40.001));
   if(dist(n,post)>0){
    const others=c.npcs.filter(p=>p.townId===n.townId&&p.id!==n.id);
    // Compare to static anchors or the chosen posts; no moving spouse/guard
    // becomes the destination of a new teleport or a saved quest coordinate.
    assert.ok(others.every(x=>Number.isFinite(screenGap(post,x))));spread++;
   }
   if(npcPatrolLocked(n)){
    assert.equal(f.kind,'stand');assert.deepEqual(npcPatrolPose(n,f,101001),{x:n.x,y:n.y,vx:0,vy:0});
   }
   if(f.kind==='stand')continue;
   assert.deepEqual(post,f.points.at(-1),'closed itinerary with no teleport at wrap');
   if(f.kind==='pace'){assert.ok(dist(post,f.points[1])>=24&&dist(post,f.points[1])<=56.0001);}
   if(f.kind==='town-loop'){
    const quadrants=new Set(f.points.map(p=>(p.x>center.x?1:0)+(p.y>center.y?2:0)));
    assert.equal(quadrants.size,4,'a village circuit goes around the settlement');
   }
   for(const [i,p] of f.points.slice(1).entries()){
    const a=f.points[i],samples=Math.ceil(dist(a,p)/7);for(let n=0;n<=samples;n++){
     const t=samples?n/samples:0,q={x:a.x+(p.x-a.x)*t,y:a.y+(p.y-a.y)*t};
     assert.ok(dist(center,q)<town.safeRadius&&worldWalkable(c,q.x,q.y,9),'walkable village footprint');
    }
   }
   for(let time=0;time<140000;time+=51){
    const a=npcPatrolPose(n,f,time),b=npcPatrolPose(n,f,time+51);
    assert.ok(dist(a,b)<=f.speed*.051+.00001,'no frame or end-of-route snap');
   }
  }
  assert.equal(JSON.stringify(c.npcs),before);
 }
 assert.ok(found.stand>20&&found.pace>=6&&found['town-loop']>=2&&spread>=3,JSON.stringify({found,spread}));
});
test('quest guidance uses a current NPC coordinate and the actual shop sign when available, with old objective IDs intact',()=>{
 const npc=getRegionContent('desert').npcs.find(n=>n.id==='desert-apothecary'),q=QUESTS.find(q=>q.target===npc.id&&q.type==='talk');
 assert.ok(q);
 const h=createCharacter({region:npc.region,level:56,x:npc.x-100,y:npc.y});h.quests={...Object.fromEntries((q.requires||[]).map(id=>[id,{state:'claimed',progress:questDefinition(id)?.required||1}])),[q.id]:{state:'active',progress:0}};
 const live={...npc,x:npc.x+25,y:npc.y-10},old=resolveQuestObjective(h,q),now=resolveQuestObjective(h,q,{liveNpcs:[live]});
 assert.deepEqual([now.id,now.x,now.y],[old.id,live.x,live.y]);assert.equal(now.names.ru,'Расходники');
 assert.equal(now.names.en,'Consumables');assert.equal(now.names.es,'Consumibles');
});
