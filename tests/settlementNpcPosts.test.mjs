import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {settlementNpcLayoutContent,settlementNpcPatrols,npcLineClear,npcWalkableChecker} from '../js/world/settlementNpcPatrols.js';
import {capitalTownLife} from '../js/world/capitalTownLife.js';
import {npcTravelOptions,npcTravelDestination} from '../js/world/npcTravel.js';
import {merchantStock} from '../js/systems/trading.js';
import {describeChunk,CHUNK_SIZE,worldWalkable,regionRoads,distanceToSegment} from '../js/world/chunkGeometry.js';
import {ChunkWorld} from '../js/world/ChunkWorld.js';
import {NpcPanel} from '../js/ui/NpcPanel.js';
import {npcShopCategory} from '../js/npc/shopCategories.js';
import {createCharacter} from '../js/characters/Character.js';
import {acceptQuest,questProgress} from '../js/quests/quests.js';
import {resolveQuestObjective} from '../js/quests/questNavigation.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const screen=(a,b)=>Math.hypot((a.x-b.x-a.y+b.y)*Math.SQRT1_2,(a.x-b.x+a.y-b.y)*Math.SQRT1_2*.5);
const minGap=(npcs,plans,measure)=>Math.min(...npcs.flatMap((a,i)=>npcs.slice(i+1).map(b=>measure(plans.get(a.id).points[0],plans.get(b.id).points[0]))));
const withoutPosition=({x,y,...rest})=>rest;
const movedTowns={forestVillage:2,riverhaven:0,oakwatch:3,frostford:5,dawncamp:5,caravanOasis:5};

for(const region of ['forest','north','ancient','desert'])test(region+' widens busy service posts, keeps exact scenery and residents, and lets the player use the new posts',()=>{
 const c=getRegionContent(region),original=settlementNpcLayoutContent(c),plans=settlementNpcPatrols(c),prior=settlementNpcPatrols(original);
 assert.deepEqual(c.npcs.map(withoutPosition),original.npcs.map(withoutPosition),'all role data, identity and quest bindings remain unchanged');
 const life=capitalTownLife(c);
 assert.deepEqual(life,capitalTownLife(original),'same ordinary ambient people and routes');
 const priorNames=new Map(original.npcs.map(n=>[n.id,n]));
 const beforeChunks=new Map(),afterChunks=new Map();
 for(const t of c.towns){
  const all=c.npcs.filter(n=>n.townId===t.id);
  const active=all.filter(n=>!n.roles.includes('resident'));
  const check=Math.round(minGap(active,plans,dist))>=Math.round(minGap(active,prior,dist));
  assert.ok(check,t.id+' nearest world gap never decreases');
  if(movedTowns[t.id])assert.ok(minGap(active,plans,screen)>minGap(active,prior,screen),t.id+' smallest isometric gap increases');
  const moved=active.filter(n=>dist(n,priorNames.get(n.id))>0);
  assert.equal(moved.length,movedTowns[t.id]??0,t.id+' move service NPCs only where crowded');
  for(const n of all.filter(n=>n.roles.includes('resident')))assert.deepEqual(plans.get(n.id),prior.get(n.id));
  const clearCache=new Map(),walkable=npcWalkableChecker(c,12),clear=p=>{
   const k=p.x+','+p.y;
   if(!clearCache.has(k))clearCache.set(k,walkable(p));
   return clearCache.get(k);
  };
  const walkableWithinTown=p=>dist(t.spawn,p)<t.safeRadius&&clear(p);
  // Try the street from spawn, then connected side streets (every link samples actual collisions).
  const start=t.spawn,step=22,roads=regionRoads(c).filter(r=>distanceToSegment(t,r.from,r.to)<t.safeRadius+160);
  const approach=[start],seen=new Set([start.x+','+start.y]);
  for(let i=0;moved.length&&i<approach.length;i++){
   const a=approach[i];
   for(const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]]){
    const p={x:a.x+dx,y:a.y+dy},key=p.x+','+p.y;
    if(!seen.has(key)){seen.add(key);if(walkableWithinTown(p)&&npcLineClear(a,p,clear))approach.push(p);}
   }
  }
  for(const n of moved){
   assert.ok(worldWalkable(c,n.x,n.y,18),n.id+' has clearance to stand');
   assert.ok(roads.every(r=>distanceToSegment(n,r.from,r.to)>r.width*.5+12),n.id+' new anchor leaves road clear');
   const old=priorNames.get(n.id);
   for(const p of [old,n]){
    const x=Math.floor(p.x/CHUNK_SIZE),y=Math.floor(p.y/CHUNK_SIZE),k=x+','+y;
    if(!beforeChunks.has(k)){beforeChunks.set(k,describeChunk(original,x,y));afterChunks.set(k,describeChunk(c,x,y));}
    const a=beforeChunks.get(k),b=afterChunks.get(k);
    assert.deepEqual(b.decorations,a.decorations);
    assert.deepEqual(b.obstacles,a.obstacles);
    assert.deepEqual(b.bridges,a.bridges);
   }
   const at=plans.get(n.id).points[0];
   assert.ok(approach.some(p=>dist(p,at)<135&&npcLineClear(p,at,clear)),n.id+' reachable along walkable streets');
   const hero=createCharacter({name:'PostsQA',classId:'paladin',level:56,region,gold:100_000});
   const world=Object.assign(Object.create(ChunkWorld.prototype),{content:c,scene:{playNow:1}});
   const current=world.npcResidents().find(p=>p.id===n.id);
   Object.assign(hero,{x:current.x+1,y:current.y+1});
   const panel=Object.assign(Object.create(NpcPanel.prototype),{
    root:{hidden:true},button:{hidden:false},journal:{hidden:false},crafting:{reset(){}},
    scene:{hero,world,controls:{reset(){}},save(){return true;}},renderFromTop(){this.rendered=true;}
   });
   assert.equal(panel.nearest().id,n.id);
   panel.show();
   assert.ok(panel.rendered&&panel.opened&&!panel.root.hidden,n.id+' interaction opens');
   assert.equal(panel.npc.id,n.id);
   if(npcShopCategory(n)){assert.equal(panel.tab,'services');if(npcShopCategory(n)!=='consumables')assert.ok(merchantStock(hero,panel.npc).length>0);}
   if(n.roles.includes('teleporter')){
    assert.equal(panel.tab,'travel');
    for(const r of npcTravelOptions(hero,panel.npc))assert.deepEqual(npcTravelDestination(hero,n.id,r.id).destination,{region:r.region,x:r.x,y:r.y});
   }
   if(n.id==='desert-apothecary'){
    const q='task10-oasis-supplies';assert.ok(acceptQuest(hero,q,'desert-guide'));
    assert.equal(resolveQuestObjective(hero,q,{liveNpcs:world.npcResidents()}).x,current.x);
    panel.show();
    assert.equal(questProgress(hero,q).state,'completed');
   }
  }
 }
});
