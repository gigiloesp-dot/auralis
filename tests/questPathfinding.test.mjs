import test from 'node:test';
import assert from 'node:assert/strict';
import {questCollisionProbe,questRouteSearch,QuestRouteGuide} from '../js/quests/questPathfinding.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {bridgeLayout,bridgePoint,channelX} from '../js/world/regionalBridges.js';
import {describeChunk,CHUNK_SIZE,worldWalkable} from '../js/world/chunkGeometry.js';
import {recoverPosition} from '../js/world/recoverPosition.js';
import {createDungeonContent} from '../js/dungeons/dungeonData.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const run=(steps)=>{let r=steps.next();while(!r.done)r=steps.next();return r.value;};
const guideAim=(guide,c,p,g,key)=>{for(let i=0;i<2000;i++){const aim=guide.aim(c,p,g,key,i*16);if(aim)return aim;if(guide.failed)return null;}return null;};
function assertRoute(c,p,route,probe,g){
 assert.ok(route?.length,'there must be a complete safe path');let a=p;
 for(const b of route){assert.ok(probe.clear(a,b),'no segment cuts through collision');assert.ok(worldWalkable(c,b.x,b.y),'node agrees with real walkability');a=b;}
 assert.ok(dist(a,g)<=32,'route reaches the objective or its clear interaction area');
}
test('AUR-207 steers around the banks and onto actual bridge corridors in all four real regions',()=>{
 for(const id of ['forest','north','ancient','desert']){
  const c=getRegionContent(id),p=questCollisionProbe(c),bridge=bridgeLayout(c)[0];
  const from=bridgePoint(bridge,-bridge.halfLength-80,80),goal={...bridgePoint(bridge,bridge.halfLength+80,96),radius:80};
  assert.ok(p.clearPoint(from)&&p.clearPoint(goal),id+' valid bank positions');
  assert.equal(p.clear(from,goal),false,id+' blocks the direct line');
  const route=run(questRouteSearch(c,from,goal,{probe:p}));
  assertRoute(c,from,route,p,goal);
  assert.ok(route.some(n=>Math.abs(n.x-channelX(c,n.y))<45&&Math.abs(n.y-bridge.y)<150),id+' real crossing rather than a river shortcut');
  const guide=new QuestRouteGuide(),aim=guideAim(guide,c,from,goal,'cross');
  assert.ok(aim&&p.clear(from,aim)&&dist(aim,goal)>20,id+' points to a next step, not through the water');
 }
});
test('AUR-207 routes around a real tree footprint and recomputes when the tracked stage or player location changes',()=>{
 const c=getRegionContent('forest'),p=questCollisionProbe(c);
 const ox=Math.floor(c.spawn.x/CHUNK_SIZE),oy=Math.floor(c.spawn.y/CHUNK_SIZE);
 let pair;
 for(let cy=oy;cy<=oy+2&&!pair;cy++)for(let cx=ox;cx<=ox+3&&!pair;cx++)for(const tree of describeChunk(c,cx,cy).obstacles){
  if(!['oak','pine','cypress'].includes(tree.kind))continue;
  const from={x:tree.x-72,y:tree.y},goal={x:tree.x+66,y:tree.y,radius:36};
  if(p.clearPoint(from)&&p.clearPoint(goal)&&!p.clear(from,goal)){pair={from,goal};break;}
 }
 assert.ok(pair,'expected a real reachable tree');
 const {from,goal}=pair,guide=new QuestRouteGuide();
 const route=run(questRouteSearch(c,from,goal,{probe:p}));assertRoute(c,from,route,p,goal);assert.ok(route.length>1);
 const first=guideAim(guide,c,from,goal,'hunt');assert.ok(first&&p.clear(from,first));assert.notDeepEqual(first,goal);
 const changed={x:from.x-12,y:from.y,radius:30};assert.ok(p.clear(from,changed));
 const stage=guide.aim(c,from,changed,'return',1);assert.deepEqual(stage,changed);assert.equal(guide.key,'return');
 const displaced={x:from.x+34,y:from.y+170};if(p.clearPoint(displaced)){
  const next=guideAim(guide,c,displaced,goal,'return');
  assert.ok(next&&p.clear(displaced,next));
 }
});
test('AUR-207 favors authored lanes but permits a short safe shortcut, and refuses an unreachable target',()=>{
 const fake={id:'fixture',arena:true,river:false,width:1600,height:1000,roads:[
  {from:{x:80,y:500},to:{x:600,y:380},width:58},
  {from:{x:600,y:380},to:{x:1120,y:500},width:58}
 ]},probe={clear:()=>true};
 const from={x:80,y:500},target={x:1120,y:500,radius:50};
 const route=run(questRouteSearch(fake,from,target,{probe}));
 assert.ok(route.some(p=>p.y<410),'slight clear road detour preferred to a long off-road line');
 const nearby={x:160,y:500,radius:25};
 assert.deepEqual(run(questRouteSearch(fake,from,nearby,{probe})),[nearby]);
 const wall={clear:(a,b)=>Math.max(a.x,b.x)<700};
 assert.equal(run(questRouteSearch(fake,from,target,{probe:wall,maxSearch:300})),null);
});
test('AUR-207 follows real dungeon corridor corners instead of aiming through the wall',()=>{
 const c=createDungeonContent('dungeon1','easy'),p=questCollisionProbe(c),from=c.entry,goal={...c.bosses[0],radius:90};
 assert.equal(p.clear(from,goal),false);
 const route=run(questRouteSearch(c,from,goal,{probe:p}));
 assertRoute(c,from,route,p,goal);
 assert.ok(route.length>5);
});

test('AUR-207 does not retain a stale aim when the hero drifts across its clear sightline',()=>{
 const c={id:'fixture',arena:true,river:false,width:1600,height:1000,roads:[]},guide=new QuestRouteGuide(),start={x:100,y:100},target={x:600,y:100,radius:36};
 guide.reset(c);
 guide.probe={clear:(a)=>a.y<104};
 guide.key='test';guide.start=start;guide.goal=target;guide.route=[{x:140,y:100},{x:185,y:100}];
 const first=guide.aim(c,start,target,'test',1);assert.ok(first);
 const moved={x:100,y:106};
 assert.ok(dist(start,moved)<9);
 assert.equal(guide.aim(c,moved,target,'test',2),null,'losing current clear sightline drops cached steering immediately');
});

test('AUR-217 reported forest crossing waits for a verified first step rather than pointing across an obstacle',async()=>{
 const {questNavigation}=await import('../js/quests/questNavigation.js');
 const c=getRegionContent('forest'),hero={x:7019,y:6900,level:56,region:'forest',quests:{forest_contract_3:{state:'active',progress:0}}};
 const probe=questCollisionProbe(c),g=new QuestRouteGuide(),offDeck={x:hero.x,y:hero.y};
 assert.equal(probe.clearPoint(offDeck),false,'AUR-216: old position is beside the deck');
 Object.assign(hero,recoverPosition(offDeck,(x,y)=>worldWalkable(c,x,y),c.spawn));
 assert.ok(dist(hero,offDeck)>0&&dist(hero,offDeck)<=36,'legacy save recovers to a nearby safe position');
 const nav=questNavigation(hero,{content:c});
 assert.equal(nav.title,'Охрана тропы: 3');
 assert.equal(nav.arrived,false);
 assert.equal(probe.clearPoint(hero),true);
 assert.equal(probe.clear(hero,nav.waypoint),false);
 assert.equal(g.aim(c,hero,nav.waypoint,nav.questId,0),null);
 assert.ok(g.job);
 const first=guideAim(g,c,hero,nav.waypoint,nav.questId);
 assert.ok(first&&probe.clear(hero,first));
 assert.notDeepEqual(first,nav.waypoint);
});

test('AUR-217 short-lived fallback must be clear and is discarded on stage switch or expiration',()=>{
 const c={id:'fixture',arena:true,river:false,width:1600,height:1000,roads:[]},guide=new QuestRouteGuide();
 const start={x:100,y:100},target={x:600,y:100,radius:36};
 guide.reset(c);
 const safe={x:158,y:100};
 guide.probe={clear:(a,b)=>a.y<104&&b===safe};
 guide.key='hunt';guide.start=start;guide.goal=target;guide.route=[safe];
 assert.deepEqual(guide.aim(c,start,target,'hunt',10),safe);
 guide.startSearch(start,target,'hunt');
 assert.deepEqual(guide.pendingAim(start,20),safe);
 assert.equal(guide.pendingAim(start,661),null);
 assert.equal(guide.pendingAim({x:100,y:106},20),null);
 guide.remember(safe,30);
 guide.startSearch(start,target,'turn-in');
 assert.equal(guide.pendingAim(start,31),null);
});

test('AUR-217 moving past the old restart threshold does not starve a sliced plan',()=>{
 const c=getRegionContent('forest'),g=new QuestRouteGuide(),start={x:7019,y:6900},target={x:7557,y:4072,radius:210};
 assert.equal(g.aim(c,start,target,'hunt',0),null);
 const original=g.job;
 assert.equal(g.aim(c,{x:7140,y:6900},target,'hunt',16),null);
 assert.equal(g.job,original,'index/search survives motion and can reconnect to the current position when ready');
});

test('Oakheart bounty gets a verified preview before all-route processing at all three reported forest points',async()=>{
 const {questNavigation}=await import('../js/quests/questNavigation.js');
 const c=getRegionContent('forest'),probe=questCollisionProbe(c);
 for(const [x,y] of [[8931,8794],[16208,4341],[16161,4445]]){
  const hero={x,y,level:32,region:'forest',quests:{forest_bounty_4:{state:'active',progress:0}}};
  if(!worldWalkable(c,x,y))Object.assign(hero,recoverPosition(hero,(x,y)=>worldWalkable(c,x,y),c.spawn));
  const n=questNavigation(hero,{content:c}),goal=n.waypoint;
  assert.equal(n.title,'Награда за голову: Сердце дубравы');
  assert.deepEqual([goal.kind,goal.id,goal.x,goal.y],['boss','forest-world-4',555,6667]);
  const guide=new QuestRouteGuide(),first=guideAim(guide,c,hero,goal,n.questId);
  assert.ok(first&&guide.job,'route stays in active planning when the first indication is shown');
  assert.ok(guide.preview?.length&&probe.clear(hero,first)&&dist(hero,first)<=90);
  assert.equal(probe.clear(hero,goal),false);
  const old=guide.job;Object.assign(hero,{x:first.x,y:first.y});
  const next=guide.aim(c,hero,goal,n.questId,33);
  if(next)assert.equal(probe.clear(hero,next),true);
  assert.equal(guide.job,old,'following a preview does not restart the work');
 }
});

test('long navigation appends a collision-checked continuation without clearing the active route',()=>{
 const c={id:'fixture',arena:true,river:false,width:3000,height:1000,roads:[]};
 const g=new QuestRouteGuide(),start={x:100,y:100},goal={x:1700,y:100,radius:36};
 g.reset(c);while(!g.roads.ready)g.roads.build().next();
 const route=[{x:140,y:100},{x:800,y:100}];
 g.key='bounty';g.start=start;g.goal=goal;g.route=route;
 // The current waypoint remains usable while the tail is worked on.
 assert.deepEqual(g.aim(c,start,goal,'bounty',0),route[0]);
 assert.equal(g.route,route);
 for(let i=0;i<200&&route.length===2;i++)g.extend(start,goal);
 assert.equal(g.route,route);
 assert.ok(route.length>2);
 assert.deepEqual(route.at(-1),goal);
 for(let i=2;i<route.length;i++)assert.equal(g.probe.clear(route[i-1],route[i]),true);
 g.startSearch(start,{...goal,y:200},'turn-in');
 assert.equal(g.route,null);
 assert.equal(g.continuation,null);
 assert.equal(g.hasSteered,false);
});

test('a reached provisional waypoint is not reacquired while waiting for the search',()=>{
 const c={id:'fixture',arena:true,river:false,width:3000,height:1000,roads:[]};
 const g=new QuestRouteGuide(),start={x:100,y:100},mid={x:140,y:100},goal={x:1700,y:100,radius:36};
 g.reset(c);g.key='bounty';g.start=start;g.goal=goal;g.preview=[mid];g.job=(function*(){while(true)yield;})();
 assert.equal(g.aim(c,start,goal,'bounty',0),mid);
 assert.equal(g.aim(c,{x:137,y:100},goal,'bounty',16),null);
 assert.equal(g.aim(c,{x:169,y:100},goal,'bounty',33),null,'do not point backwards to the consumed preview');
 const next={x:194,y:100};
 g.job=(function*(){yield {preview:[mid,next]};while(true)yield;})();
 assert.equal(g.aim(c,{x:169,y:100},goal,'bounty',50),next,'the next forward step can still join the same prefix');
});
