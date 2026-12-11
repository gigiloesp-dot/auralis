import {CATACOMBS,createCatacombContent} from './catacombData.js';
import {CATACOMB_PORTALS} from './catacombPortals.js';

const distance=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
const validFloor=floor=>Number.isInteger(floor)&&floor>=1&&floor<=5;
const definitions=CATACOMBS.map(def=>{
 const portal=CATACOMB_PORTALS.find(p=>p.id===def.id);
 return portal?Object.freeze({...def,...portal,names:def.names,farmCatacomb:true}):null;
}).filter(Boolean);
export const CATACOMB_ENTRANCES=Object.freeze(definitions);
export const catacombDefinition=id=>CATACOMB_ENTRANCES.find(d=>d.id===id);
export const isCatacombVisit=session=>session?.farmCatacomb===true;
const worldExit=d=>({region:d.region,x:d.returnX??d.x,y:d.returnY??d.y+80});

export function restoredCatacombContent(hero){
 const s=hero?.dungeonSession;
 if(!isCatacombVisit(s)||!catacombDefinition(s.dungeonId)||!validFloor(s.floor))return null;
 const content=createCatacombContent(s.dungeonId,s.floor);
 return hero.region===content.id?content:null;
}
export function enterCatacomb(hero,id){
 const def=catacombDefinition(id);
 if(!def)return {ok:false,reason:'invalid'};
 if(!(hero?.hp>0))return {ok:false,reason:'dead'};
 if(hero.dungeonSession)return {ok:false,reason:'inside'};
 if(hero.level<def.level)return {ok:false,reason:'level',requiredLevel:def.level};
 if(hero.region!==def.region||distance(hero,def)>160)return {ok:false,reason:'distance'};
 const content=createCatacombContent(id,1),returnLocation=worldExit(def);
 hero.dungeonSession={dungeonId:id,difficulty:'easy',floor:1,farmCatacomb:true,quickExit:false,returnLocation:{...returnLocation}};
 hero.returnLocation={...returnLocation};
 return {ok:true,content,destination:{region:content.id,...content.entry}};
}
export function catacombFloorActions(hero,content){
 if(!content?.farmCatacomb||!isCatacombVisit(hero?.dungeonSession))return [];
 const s=hero.dungeonSession;
 if(hero.region!==content.id||s.dungeonId!==content.dungeonId||s.floor!==content.floor)return [];
 return [
  ...content.floorLinks,
  ...(content.floor===1&&content.exit?[{...content.exit,direction:'leave'}]:[]),
  ...(content.floor===5&&s.quickExit===true&&content.quickExit?[{...content.quickExit,direction:'quick'}]:[])
 ];
}
export function nearbyCatacombAction(hero,content){
 const actions=catacombFloorActions(hero,content);
 return actions.filter(p=>distance(hero,p)<=(p.radius||85)).sort((a,b)=>distance(hero,a)-distance(hero,b))[0];
}
export function useCatacombAction(hero,content,direction){
 if(!(hero?.hp>0))return {ok:false,reason:'dead'};
 const action=catacombFloorActions(hero,content).find(p=>p.direction===direction);
 if(!action||distance(hero,action)>(action.radius||85))return {ok:false,reason:'distance'};
 if(direction==='leave'||direction==='quick')return leaveCatacomb(hero);
 const step=direction==='up'?1:direction==='down'?-1:0;
 if(!step||action.toFloor!==content.floor+step||!validFloor(action.toFloor))return {ok:false,reason:'invalid'};
 const target=createCatacombContent(content.dungeonId,action.toFloor);
 const reverse=target.floorLinks.find(p=>p.toFloor===content.floor);
 if(!reverse)return {ok:false,reason:'invalid'};
 hero.dungeonSession.floor=target.floor;
 return {ok:true,content:target,destination:{region:target.id,...(reverse.landing||target.entry)}};
}
export function leaveCatacomb(hero){
 const s=hero?.dungeonSession,def=isCatacombVisit(s)&&catacombDefinition(s.dungeonId);
 if(!def)return {ok:false,reason:'outside'};
 hero.dungeonSession=null;hero.returnLocation=null;
 return {ok:true,destination:worldExit(def)};
}
export function openCatacombQuickExit(hero,content,monster){
 const s=hero?.dungeonSession;
 if(!isCatacombVisit(s)||s.floor!==5||content?.floor!==5||s.dungeonId!==content.dungeonId
  ||!monster?.kind?.boss||hero.region!==content.id||!content.bosses.some(b=>b.id===monster.id))return false;
 s.quickExit=true;
 return true;
}
