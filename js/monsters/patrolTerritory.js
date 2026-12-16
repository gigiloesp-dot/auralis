import {bridgeCoordinates,bridgeLayout} from '../world/regionalBridges.js';

import {distanceToSegment,regionRoads} from '../world/chunkGeometry.js';

export const PATROL_RADIUS_FACTOR=3;
export const patrolRangeFactor=m=>m.expandedPatrol===true?PATROL_RADIUS_FACTOR:1;
export const patrolCampRadius=m=>Math.max(35,m.campRadius||75)*patrolRangeFactor(m);

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const patrolAreas=new WeakMap();

// Preselect nearby protected shapes once per camp. Limits are movement-only;
// none are used by aggro, encounter generation, resurrection or saving.
function nearbyPatrolAreas(content,m){
 let entries=patrolAreas.get(content);
 if(!entries){
  const territories=(content.camps||[]).map(c=>({id:c.id,x:c.x,y:c.y,radius:c.radius||75}));
  const towns=(content.towns||[]).map(t=>({...(t.spawn||t),radius:Math.max(t.safeRadius||0,t.footprintRadius||0)}));
  const gates=[
   ...(content.portals||[]).map(p=>({...p,radius:p.safeRadius||110})),
   ...(content.receivers||[]).map(p=>({...p,radius:120})),
   ...(content.dungeons||[]).map(p=>({...p,radius:150})),
   ...(content.bosses||[]).map(p=>({...p,radius:150})),
   ...(content.spawn?[{...content.spawn,radius:230}]:[])
  ];
  const roads=regionRoads(content).filter(r=>!r.secondary&&!r.accessTrail);
  entries={territories,towns,gates,roads,bridges:bridgeLayout(content),camps:new Map()};patrolAreas.set(content,entries);
 }
 let nearby=entries.camps.get(m.campId);
 if(nearby)return nearby;
 const center={x:m.campX,y:m.campY},radius=patrolCampRadius(m),bodyPadding=30;
 nearby={
  circles:[...entries.territories.filter(c=>c.id!==m.campId),...entries.towns,...entries.gates].filter(a=>distance(center,a)<=radius+a.radius+bodyPadding),
  roads:entries.roads.filter(r=>distanceToSegment(center,r.from,r.to)<=radius+r.width/2+bodyPadding),
  bridges:entries.bridges.filter(b=>distance(center,b)<=radius+b.halfLength+b.halfDeck+bodyPadding)
 };
 entries.camps.set(m.campId,nearby);return nearby;
}

export function patrolPointAllowed(content,m,x,y,body,from=m){
 if(!content||!m.expandedPatrol)return true;
 const nearby=nearbyPatrolAreas(content,m),p={x,y};
 // An authored spawn (or a monster restored after chasing) may already be
 // inside a footprint. Let it move out, but never let a patrol go deeper.
 for(const area of nearby.circles){
  const next=distance(p,area),start=distance(from,area);
  if(next<area.radius+body&&next<=start+1e-6)return false;
 }
 for(const road of nearby.roads){
  const next=distanceToSegment(p,road.from,road.to);
  if(next<road.width/2+body&&next<=distanceToSegment(from,road.from,road.to)+1e-6)return false;
 }
 for(const bridge of nearby.bridges){
  const intrusion=q=>{
   const {u,v}=bridgeCoordinates(bridge,q.x,q.y);
   return Math.min(bridge.halfLength+body-Math.abs(u),bridge.halfDeck+body-Math.abs(v));
  };
  const next=intrusion(p);
  if(next>0&&next>=intrusion(from)-1e-6)return false;
 }
 return true;
}


export function patrolSegmentAllowed(content,m,x,y,body){
 if(!content||!m.expandedPatrol)return true;
 const nearby=nearbyPatrolAreas(content,m);
 if(!nearby.circles.length&&!nearby.bridges.length&&!nearby.roads.length)return true;
 const dx=x-m.x,dy=y-m.y,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));
 let from=m;
 for(let i=1;i<=steps;i++){
  const p={x:m.x+dx*i/steps,y:m.y+dy*i/steps};
  if(!patrolPointAllowed(content,m,p.x,p.y,body,from))return false;
  from=p;
 }
 return true;
}
