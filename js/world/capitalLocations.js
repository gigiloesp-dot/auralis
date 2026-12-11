import {CITADEL,riverhavenResident} from './riverhavenCitadel.js';
// Centred on the four approved map circles, moved just far enough to clear
// encounter leashes and water. Legacy anchors remain readable for old saves.
const capitals={
 forest:{townId:'riverhaven',old:[5250,5200],center:[8260,12800],approach:[[8975,12800],[9289,13080],[10376.8,13376],[11200,13600]]},
 north:{townId:'frostford',old:[1500,1800],center:[14580,17000],approach:[[13852,16685],[13082.4,16352],[12500,16100]]},
 ancient:{townId:'dawncamp',old:[1600,1800],center:[7870,13300],approach:[[6751.63,11365.27],[7256.38,9392.12],[8100.09,7918.67]]},
 desert:{townId:'caravanOasis',old:[1600,1800],center:[1780,9700],approach:[[2707.64,9588.51],[3580.02,9180.63],[4210.57,8792.59]]}
};
const point=([x,y])=>Object.freeze({x,y});
export const CAPITAL_LOCATIONS=Object.freeze(Object.fromEntries(Object.entries(capitals).map(([region,c])=>
 [region,Object.freeze({townId:c.townId,old:point(c.old),center:point(c.center),approach:Object.freeze(c.approach.map(point))})])));
// A one-time upgrade for characters saved in the footprint of a former
// capital. New saves can still walk and log out on the old road normally.
export const CAPITAL_ARRIVAL_VERSION=1;
export function migrateCapitalPosition(data){
 const c=Object.hasOwn(CAPITAL_LOCATIONS,data.region)?CAPITAL_LOCATIONS[data.region]:null;
 if(data.capitalArrivalVersion===CAPITAL_ARRIVAL_VERSION||!c||data.dungeonSession||
   Math.hypot(data.x-c.old.x,data.y-c.old.y)>505)return {x:data.x,y:data.y};
 return c.center;
}
export const capitalLanding=c=>c.townId==='riverhaven'?{x:c.center.x+CITADEL.lowerSpawn[0],y:c.center.y+CITADEL.lowerSpawn[1]}:c.center;
const capitalByTown=new Map(Object.values(CAPITAL_LOCATIONS).map(c=>[c.townId,c]));
const shift=(p,c)=>({...p,x:p.x+c.center.x-c.old.x,y:p.y+c.center.y-c.old.y});
export function relocatedCapitalResident(npc){
 const c=capitalByTown.get(npc.townId);
 return c?Object.freeze(c.townId==='riverhaven'?riverhavenResident({riverhavenCitadel:c.center},shift(npc,c)):shift(npc,c)):npc;
}
export function relocatedCapitalReceiver(receiver){
 const c=CAPITAL_LOCATIONS[receiver.region];
 return receiver.home&&c?Object.freeze({...receiver,...capitalLanding(c)}):receiver;
}
const toward=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function rounded(points){
 const result=[points[0]];
 for(let i=1;i<points.length-1;i++){
  const p=points[i],left=points[i-1],right=points[i+1];
  const trim=q=>Math.min(.2,135/Math.hypot(p.x-q.x,p.y-q.y));
  const a=toward(p,left,trim(left)),b=toward(p,right,trim(right));
  result.push(a);
  for(let j=1;j<=6;j++){const t=j/6;result.push(toward(toward(a,p,t),toward(p,b,t),t));}
 }
 result.push(points.at(-1));return result;
}
export function relocateCapital(content,npcs,receivers){
 const c=CAPITAL_LOCATIONS[content.id];if(!c)return content;
 const slots=content.towns.map(t=>t.id===c.townId?{
  ...t,...c.center,spawn:capitalLanding(c),safeRadius:content.id==='forest'?758:360,footprintRadius:505,
  futurePlots:t.futurePlots?.map(p=>shift(p,c))
 }:t);
 const original=content.roads.filter(r=>!r.id?.startsWith(c.townId+'-extension-lane-'));
 const houses=content.settlementHouses?.filter(h=>h.townId!==c.townId);
 const points=rounded([c.center,...c.approach]).reverse();
 const road={id:content.id+'-capital-approach',width:100,curved:true,points,from:points[0],to:c.center};
 const spawn=content.spawn.x===c.old.x&&content.spawn.y===c.old.y?c.center:content.spawn;
 // The hunt trail used to cut straight through the old settlement.
 // Detour outside the west bank and keep the original junction and destination.
 const accessPaths=content.id==='forest'?content.accessPaths?.map(path=>path.id==='aur205-forest-spot-034'?{
  ...path,points:rounded([path.points[0],{x:7845,y:13590},{x:7410,y:13455},{x:7400,y:12400},path.points.at(-1)])
 }:path):content.accessPaths;
 return {...content,towns:slots,npcs,receivers,roads:[...original,road],accessPaths,settlementHouses:houses,spawn,relocatedCapital:c.townId};
}
