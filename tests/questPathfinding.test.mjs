import test from 'node:test';
import assert from 'node:assert/strict';
import {questCollisionProbe,questRouteSearch,QuestRouteGuide} from '../js/quests/questPathfinding.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {bridgeLayout,bridgePoint,channelX} from '../js/world/regionalBridges.js';
import {describeChunk,CHUNK_SIZE,worldWalkable} from '../js/world/chunkGeometry.js';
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
