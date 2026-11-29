import {NPCS} from '../npc/npcData.js';
import {NPC_TRAVEL_LINKS,NPC_TRAVEL_RECEIVERS} from './npcTravelData.js';
import {getRegionContent} from './regionContent.js';
import {worldWalkable} from './chunkGeometry.js';
import {DUNGEONS} from '../dungeons/dungeonData.js';
export const isNpcTeleporter=n=>!!n&&(n.roles||[n.role]).includes('teleporter');
export function npcTravelOptions(hero,npc){
 if(!isNpcTeleporter(npc)||!hero||hero.region!==npc.region||!(hero.hp>0)||hero.dungeonSession||hero.region==='arena')return [];
 return NPC_TRAVEL_RECEIVERS.filter(r=>r.region===npc.region?!r.home:r.home&&NPC_TRAVEL_LINKS[npc.region]?.includes(r.region));
}
export function npcTravelDestination(hero,npcId,receiverId,{occupied=()=>false}={}){
 const npc=NPCS.find(n=>n.id===npcId);
 if(!isNpcTeleporter(npc)||!hero||!Number.isFinite(hero.x)||!Number.isFinite(hero.y)||Math.hypot(hero.x-npc.x,hero.y-npc.y)>150)return {ok:false,reason:'invalid'};
 const receiver=npcTravelOptions(hero,npc).find(r=>r.id===receiverId);if(!receiver)return {ok:false,reason:'invalid'};
 const content={...getRegionContent(receiver.region),dungeons:DUNGEONS.filter(d=>d.region===receiver.region)};
 // Stable authored arrivals are never moved to invented replacement points.
 // A busy or obstructed landing is rejected and can be retried from the NPC.
 if(!worldWalkable(content,receiver.x,receiver.y,18)||content.npcs?.some(n=>Math.hypot(n.x-receiver.x,n.y-receiver.y)<36)||content.camps?.some(c=>c.spawns.some(m=>Math.hypot(m.x-receiver.x,m.y-receiver.y)<54))||occupied(receiver))return {ok:false,reason:'blocked'};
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
 try{transition?.();phase='storage';if(persist()!==false)return result;}
 catch{reason=phase==='transition'?'transition':'storage';}
 restore(hero,before);let recoveryFailed=false;
 try{rollbackTransition?.();}catch{recoveryFailed=true;}finally{restore(hero,before);}
 return {ok:false,reason,...(recoveryFailed?{recoveryFailed:true}:{})};
}
