import {NPCS} from '../npc/npcData.js';
import {NPC_TRAVEL_LINKS,NPC_TRAVEL_RECEIVERS,visibleLocalReceiver} from './npcTravelData.js';
import {CAPITAL_LOCATIONS} from './capitalLocations.js';
import {getRegionContent} from './regionContent.js';
import {worldWalkable} from './chunkGeometry.js';
import {DUNGEONS} from '../dungeons/dungeonData.js';
export const isNpcTeleporter=n=>!!n&&(n.roles||[n.role]).includes('teleporter');
function permittedReceivers(hero,npc){
 if(!isNpcTeleporter(npc)||!hero||hero.region!==npc.region||!(hero.hp>0)||hero.dungeonSession||hero.region==='arena')return [];
 const inCapital=CAPITAL_LOCATIONS[npc.region]?.townId===npc.townId;
 return NPC_TRAVEL_RECEIVERS.filter(r=>r.region===npc.region?visibleLocalReceiver(r,inCapital):r.home&&NPC_TRAVEL_LINKS[npc.region]?.includes(r.region));
}
function safeAuthoredArrival(receiver){
 const content={...getRegionContent(receiver.region),dungeons:DUNGEONS.filter(d=>d.region===receiver.region)};
 const near=(actor,radius)=>Math.hypot(actor.x-receiver.x,actor.y-receiver.y)<radius;
 return worldWalkable(content,receiver.x,receiver.y,18)
  &&!content.npcs?.some(n=>near(n,36))
  &&!content.bosses?.some(boss=>near(boss,54))
  &&!content.camps?.some(c=>c.spawns.some(m=>near(m,54)));
}
export function npcTravelOptions(hero,npc){
 return permittedReceivers(hero,npc).filter(safeAuthoredArrival);
}
export function npcTravelDestination(hero,npcId,receiverId,{occupied=()=>false}={}){
 const npc=NPCS.find(n=>n.id===npcId);
 if(!isNpcTeleporter(npc)||!hero||!Number.isFinite(hero.x)||!Number.isFinite(hero.y)||Math.hypot(hero.x-npc.x,hero.y-npc.y)>150)return {ok:false,reason:'invalid'};
 const receiver=permittedReceivers(hero,npc).find(r=>r.id===receiverId);if(!receiver)return {ok:false,reason:'invalid'};
 // Stable authored arrivals are never moved to invented replacement points.
 // A busy or obstructed landing is rejected and can be retried from the NPC.
 if(!safeAuthoredArrival(receiver)||occupied(receiver))return {ok:false,reason:'blocked'};
 return {ok:true,receiver,destination:{region:receiver.region,x:receiver.x,y:receiver.y}};
}
const clone=value=>globalThis.structuredClone?structuredClone(value):JSON.parse(JSON.stringify(value));
const restore=(hero,before)=>{for(const key of Object.keys(hero))if(!Object.hasOwn(before,key))delete hero[key];Object.assign(hero,clone(before));};
// The optional world transition is staged before the one durable save. If it
// throws, no target-position checkpoint is written. Both failures restore the
// entire character (including inventory, tracked quest and instance return).
export function commitNpcTravel(hero,npcId,receiverId,persist,{transition,rollbackTransition,occupied}={}){
 const result=npcTravelDestination(hero,npcId,receiverId,{occupied});if(!result.ok)return result;
 let before;try{before=clone(hero);}catch{return {ok:false,reason:'invalid'};}
 Object.assign(hero,result.destination);let phase='transition',reason='storage';
 try{
  transition?.();
  // A monster from a previously visited area may restore to a moved
  // position when its destination map is loaded. The engine may also have
  // recovered the hero away from an obstruction. Save neither landing.
  if(transition&&(hero.region!==result.receiver.region||hero.x!==result.receiver.x||hero.y!==result.receiver.y||occupied?.(result.receiver)))reason='blocked';
  else{phase='storage';if(persist()!==false)return result;}
 }
 catch{reason=phase==='transition'?'transition':'storage';}
 restore(hero,before);let recoveryFailed=false;
 try{rollbackTransition?.();}catch{recoveryFailed=true;}finally{restore(hero,before);}
 return {ok:false,reason,...(recoveryFailed?{recoveryFailed:true}:{})};
}
