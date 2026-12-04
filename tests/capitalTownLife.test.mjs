import test from 'node:test';
import assert from 'node:assert/strict';
import {capitalTownLife} from '../js/world/capitalTownLife.js';
import {CAPITAL_LOCATIONS} from '../js/world/capitalLocations.js';
import {npcWalkableChecker,npcLineClear,npcPatrolPose,settlementNpcPatrols} from '../js/world/settlementNpcPatrols.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {NPC_ART} from '../js/assets/npcArt.js';
import {npcWalkRig} from '../js/characters/npcGait.js';

for(const [id,spec] of Object.entries(CAPITAL_LOCATIONS))test(id+' capital has a mixed crowd, safe castle laps, and residents by the gate',()=>{
 const c=getRegionContent(id),life=capitalTownLife(c),clear=npcWalkableChecker(c),old=c.npcs.filter(n=>n.townId===spec.townId);
 assert.ok(Math.abs(life.moving/life.total-.6)<.038);
 assert.equal(life.total,old.length+life.residents.length);
 assert.equal([...life.chunks.values()].flat().length,life.residents.length);
 for(const n of life.residents){
  const route=life.routes.get(n.id);
  assert.ok(n.ambient&&NPC_ART[n.appearanceId]&&npcWalkRig(n.appearanceId));
  assert.ok(clear(n)&&!c.npcs.some(q=>q.id===n.id));
  assert.ok(route.points.slice(1).every((p,i)=>npcLineClear(route.points[i],p,clear)));
  if(route.speed)assert.ok(Array.from({length:6},(_,i)=>npcPatrolPose(n,route,i*3000)).some(p=>Math.hypot(n.x-p.x,n.y-p.y)>20));
 }
 const chat=life.residents.filter(n=>life.routes.get(n.id).kind==='chat');
 assert.equal(chat.length,2);
 for(const [i,n] of chat.entries()){
  assert.ok(Math.hypot(n.x-chat[1-i].x,n.y-chat[1-i].y)>40);
  assert.deepEqual(n.facingAt,{x:chat[1-i].x,y:chat[1-i].y});
  assert.equal(npcPatrolPose(n,life.routes.get(n.id),15000).vx,0);
  const toward=spec.approach[0],dx=toward.x-spec.center.x,dy=toward.y-spec.center.y,len=Math.hypot(dx,dy);
  const forward=((n.x-spec.center.x)*dx+(n.y-spec.center.y)*dy)/len;
  assert.ok(forward>175&&forward<465,'pair toward the same gate as the approach');
 }
 const keep=c.capitalProps.find(q=>q.decoration.id===spec.townId+'-capital-castle').decoration;
 const loops=[...life.routes.values()].filter(q=>q.kind==='castle-loop');
 assert.equal(loops.length,2);
 for(const loop of loops){
  assert.deepEqual(loop.points[0],loop.points.at(-1));
  assert.ok(loop.points.some(p=>p.x<keep.x-80)&&loop.points.some(p=>p.x>keep.x+80));
  assert.ok(loop.points.some(p=>p.y<keep.y-80)&&loop.points.some(p=>p.y>keep.y+80));
 }
 for(const n of old.filter(q=>q.roles.includes('teleporter')||q.roles.includes('storage')))assert.deepEqual(settlementNpcPatrols(c).get(n.id).points,[n]);
});
