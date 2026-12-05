import test from 'node:test';
import assert from 'node:assert/strict';
import {MonsterStream} from '../js/monsters/MonsterStream.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {leashRadius,monsterIntent} from '../js/monsters/monsterBehavior.js';
import {patrolCampRadius,patrolPointAllowed,patrolSegmentAllowed} from '../js/monsters/patrolTerritory.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {bridgeLayout} from '../js/world/regionalBridges.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const p=(x,y)=>({x,y});
const hero={x:9999,y:9999,hp:100};
const regions=['forest','north','ancient','desert'];
const wolf={speed:110};
const mock={id:'open',width:1800,height:1800,river:false,towns:[],bosses:[],camps:[]};
const wolfAt=(x=500,y=500)=>({id:'m',campId:'a',kind:wolf,x,y,homeX:x,homeY:y,campX:x,campY:y,campRadius:210,alive:true,nextPatrolAt:0,expandedPatrol:true});

test('outdoor reach increases exactly 50% for the same random choices; dungeon and detection/leash retain the old behavior',()=>{
 const outside=wolfAt(),inside={...outside,expandedPatrol:false};
 const a=monsterIntent(outside,hero,1000),b=monsterIntent(inside,hero,1000);
 assert.ok(a.patrol&&b.patrol);assert.ok(Math.abs(dist(outside,a)/dist(inside,b)-1.5)<1e-10);
 assert.equal(patrolCampRadius(outside),315);assert.equal(patrolCampRadius(inside),210);assert.equal(a.speed,b.speed);
 assert.equal(leashRadius(inside),leashRadius(outside));
 assert.equal(monsterIntent({...outside,x:780},p(1030,500),1100,{visible:true}).engaged,false);
 const region={...mock,camps:[{id:'a',x:500,y:500,radius:210,spawns:[{id:'m',x:500,y:500}]}]};
 assert.equal(new MonsterStream(region,hero).descriptors[0].expandedPatrol,true);
 assert.equal(new MonsterStream({...region,dungeon:true},hero).descriptors[0].expandedPatrol,undefined);
 assert.equal(new MonsterStream({...region,arena:true},hero).descriptors[0].expandedPatrol,undefined);
});

test('real world keeps every spawn ID, body, camp and home; no enlarged territory overlaps its neighbors',()=>{
 let total=0;
 for(const id of regions){
  const c=getRegionContent(id),members=c.camps.flatMap(camp=>camp.spawns.map(m=>({camp,m}))),stream=new MonsterStream(c,hero);
  for(const [i,{camp,m}] of members.entries()){
   const d=stream.descriptors[i],kind=monsterKind(d),actor={...d,kind,homeX:d.x,homeY:d.y,alive:true};
   assert.equal(d.id,m.id);assert.equal(d.x,m.x);assert.equal(d.y,m.y);assert.equal(d.campRadius,camp.radius);
   const radius=movementProfile(kind).collisionRadius;
   const intent=monsterIntent(actor,hero,1000,{canOccupy:(x,y)=>patrolSegmentAllowed(c,actor,x,y,radius)});
   if(intent.patrol){
    assert.ok(dist(intent,camp)<=camp.radius*1.5-8);
    assert.ok(patrolSegmentAllowed(c,actor,intent.x,intent.y,radius));
   }
   total++;
  }
  for(const [i,a] of c.camps.entries())for(const b of c.camps.slice(i+1)){
   assert.ok(dist(a,b)>1.5*(a.radius+b.radius)+50,a.id+'/'+b.id);
  }
 }
 assert.equal(total,3751);
});

test('the patrol body cannot enter a town, another camp or bridge; a restored actor can walk out',()=>{
 const m=wolfAt(),within={...mock,camps:[{id:'b',x:760,y:500,radius:45}],towns:[{x:500,y:615,safeRadius:13,footprintRadius:45}]};
 assert.ok(!patrolPointAllowed(within,m,695,500,14));
 assert.ok(!patrolPointAllowed(within,m,500,574,14));
 assert.ok(!patrolSegmentAllowed(within,m,500,716,14));
 assert.ok(patrolPointAllowed(within,m,500,554,14));
 assert.ok(patrolPointAllowed(within,m,500,576,14,p(500,582)));
 assert.ok(!patrolPointAllowed(within,m,500,589,14,p(500,582)));
 for(const id of regions){
  const c=getRegionContent(id),b=bridgeLayout(c)[0],m=wolfAt(b.x+80,b.y);
  assert.ok(!patrolPointAllowed(c,m,b.x,b.y,14),id);
 }
});

test('real movement expands only patrol while return and respawn still go home',()=>{
 const m=wolfAt(),system={content:mock,obstacles:[],hero,monsters:[m],canOccupy:()=>true};
 Object.assign(m,{campX:500,campRadius:75,behaviorState:'patrol'});
 MonsterSystem.prototype.move.call(system,m,700,500,200);
 assert.ok(m.x>600&&m.x<=612.5);
 const chaser={...m,behaviorState:'chase',aggroUntil:0};
 const intent=monsterIntent(chaser,hero,1000);
 assert.equal(intent.returning,true);assert.equal(intent.x,m.homeX);assert.equal(intent.y,m.homeY);
 MonsterSystem.prototype.move.call(system,chaser,intent.x,intent.y,500);
 assert.equal(chaser.x,m.homeX);
 const respawn=MonsterSystem.prototype.respawnPoint.call(system,m,5000);
 assert.deepEqual(respawn,p(m.homeX,m.homeY));
 assert.equal(m.nextRespawnCheck,5500);
});
