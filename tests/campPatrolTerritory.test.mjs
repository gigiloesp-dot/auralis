import test from 'node:test';
import assert from 'node:assert/strict';
import {MonsterStream} from '../js/monsters/MonsterStream.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {leashRadius,monsterIntent} from '../js/monsters/monsterBehavior.js';
import {patrolCampRadius,patrolPointAllowed,patrolSegmentAllowed} from '../js/monsters/patrolTerritory.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {distanceToSegment,regionRoads,worldWalkable} from '../js/world/chunkGeometry.js';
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

test('outdoor reach doubles from the previous 1.5 multiplier; dungeon and detection/leash retain the old behavior',()=>{
 const outside=wolfAt(),inside={...outside,expandedPatrol:false};
 const a=monsterIntent(outside,hero,1000),b=monsterIntent(inside,hero,1000);
 assert.ok(a.patrol&&b.patrol);assert.ok(Math.abs(dist(outside,a)/dist(inside,b)-3)<1e-10);
 assert.equal(patrolCampRadius(outside),630);assert.equal(patrolCampRadius(inside),210);assert.equal(a.speed,b.speed);
 assert.equal(leashRadius(inside),leashRadius(outside));
 assert.equal(monsterIntent({...outside,x:780},p(1030,500),1100,{visible:true}).engaged,false);
 const region={...mock,camps:[{id:'a',x:500,y:500,radius:210,spawns:[{id:'m',x:500,y:500}]}]};
 assert.equal(new MonsterStream(region,hero).descriptors[0].expandedPatrol,true);
 assert.equal(new MonsterStream({...region,dungeon:true},hero).descriptors[0].expandedPatrol,undefined);
 assert.equal(new MonsterStream({...region,arena:true},hero).descriptors[0].expandedPatrol,undefined);
});

test('all four live regions add four safe, deterministic reinforcements per camp while retaining authored monsters and bosses',()=>{
 const expected={forest:[97,1067,1455],north:[94,1034,1410],ancient:[62,682,930],desert:[88,968,1320]};
 for(const id of regions){
  const c=getRegionContent(id),members=c.camps.flatMap(camp=>camp.spawns),stream=new MonsterStream(c,hero);
  const old=stream.descriptors.filter(d=>!d.outdoorReinforcement&&!d.bossType);
  const extra=stream.descriptors.filter(d=>d.outdoorReinforcement);
  assert.deepEqual([c.camps.length,old.length,old.length+extra.length],expected[id]);
  assert.deepEqual(stream.descriptors.slice(-c.bosses.length),c.bosses);
  assert.equal(new Set(stream.descriptors.map(m=>m.id)).size,stream.descriptors.length);
  assert.deepEqual(old.map(d=>[d.id,d.x,d.y]),members.map(d=>[d.id,d.x,d.y]));
  const roads=regionRoads(c),doors=DUNGEONS.filter(d=>d.region===id);
  for(const camp of c.camps){
   const added=extra.filter(d=>d.campId===camp.id);
   assert.equal(added.length,4,camp.id);
   for(const [i,d] of added.entries()){
    const kind=monsterKind(d),actor={...d,kind,homeX:d.x,homeY:d.y,alive:true},radius=movementProfile(kind).collisionRadius;
    assert.equal(d.id,camp.id+'-outdoor-reinforcement-'+i);assert.equal(d.speciesId,camp.speciesId);assert.equal(d.level,camp.level);
    assert.ok(dist(d,camp)>200&&dist(d,camp)<patrolCampRadius(actor)-8);
    assert.ok(worldWalkable(c,d.x,d.y,radius),d.id+' body clearance');
    assert.ok(c.towns.every(t=>dist(d,t.spawn)>Math.max(t.footprintRadius,t.safeRadius)+90+radius));
    assert.ok(dist(d,c.spawn)>410+radius);
    assert.ok([...c.portals,...c.receivers,...c.bosses].every(p=>dist(p,d)>260+radius));
    assert.ok(doors.every(p=>dist(p,d)>230+radius));
    assert.ok(roads.every(r=>distanceToSegment(d,r.from,r.to)>=r.width/2+radius+26));
    assert.ok(members.every(m=>dist(m,d)>=58+radius+movementProfile(monsterKind(m)).collisionRadius));
    assert.ok(extra.every(m=>m===d||dist(m,d)>=58+radius+movementProfile(monsterKind(m)).collisionRadius));
    const intent=monsterIntent(actor,hero,1000,{canOccupy:(x,y)=>patrolSegmentAllowed(c,actor,x,y,radius)});
    if(intent.patrol){
     assert.ok(dist(intent,camp)<=camp.radius*3-8);
     assert.ok(patrolSegmentAllowed(c,actor,intent.x,intent.y,radius));
    }
    const system={content:c,hero,monsters:[actor],canOccupy:()=>true};
    assert.deepEqual(MonsterSystem.prototype.respawnPoint.call(system,actor,5000),p(d.x,d.y),d.id+' respawns in the expanded region');
   }
  }
  for(const zone of ['dungeon','arena'])assert.deepEqual(new MonsterStream({...c,[zone]:true},hero).descriptors.map(d=>d.id),[...members,...c.bosses].map(d=>d.id));
 }
});

test('the patrol body cannot enter a town, another camp or bridge; a restored actor can walk out',()=>{
 const m=wolfAt(),within={...mock,camps:[{id:'b',x:760,y:500,radius:45}],towns:[{x:500,y:615,safeRadius:13,footprintRadius:45}]};
 assert.ok(!patrolPointAllowed(within,m,705,500,14));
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
 assert.equal(m.x,700);
 const chaser={...m,behaviorState:'chase',aggroUntil:0};
 const intent=monsterIntent(chaser,hero,1000);
 assert.equal(intent.returning,true);assert.equal(intent.x,m.homeX);assert.equal(intent.y,m.homeY);
 MonsterSystem.prototype.move.call(system,chaser,intent.x,intent.y,500);
 assert.equal(chaser.x,m.homeX);
 const respawn=MonsterSystem.prototype.respawnPoint.call(system,m,5000);
 assert.deepEqual(respawn,p(m.homeX,m.homeY));
 assert.equal(m.nextRespawnCheck,5500);
});
