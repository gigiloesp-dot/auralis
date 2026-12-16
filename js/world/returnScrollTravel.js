import {itemDefinition,itemCount} from '../equipment/items.js';
import {TOWNS} from './towns.js';
import {getRegionContent} from './regionContent.js';
import {worldWalkable} from './chunkGeometry.js';
import {DUNGEONS} from '../dungeons/dungeonData.js';

export function returnScrollDestination(hero,index,{inCombat=false,occupied=()=>false}={}){
 if(!hero||!(hero.hp>0)||!Number.isInteger(index)||index<0)return {ok:false,reason:'invalid'};
 const item=hero.inventory?.[index],id=itemDefinition(item)?.returnTownId,record=Object.hasOwn(TOWNS,id)?TOWNS[id]:null;
 if(!record)return {ok:false,reason:'invalid'};
 if(inCombat)return {ok:false,reason:'combat'};
 // Instance exit/reward rules are separate from outdoor city travel.
 if(hero.dungeonSession||hero.region==='arena'||!Object.values(TOWNS).some(t=>t.region===hero.region))return {ok:false,reason:'blocked'};
 const base=getRegionContent(record.region),town=base.towns.find(t=>t.id===id);
 if(!town)return {ok:false,reason:'invalid'};
 const {x,y}=town.spawn,destination={region:town.region,x,y};
 const content={...base,dungeons:DUNGEONS.filter(d=>d.region===town.region)};
 const safe=content.towns.some(t=>t.id===town.id&&Math.hypot(x-(t.spawn||t).x,y-(t.spawn||t).y)<t.safeRadius);
 if(!safe||!worldWalkable(content,x,y,18)||occupied(destination))return {ok:false,reason:'blocked'};
 return {ok:true,town,destination};
}

const clone=o=>structuredClone(o);
const restore=(hero,before)=>{for(const key of Object.keys(hero))if(!Object.hasOwn(before,key))delete hero[key];Object.assign(hero,clone(before));};
// Stage the engine transition first; only write one checkpoint when arrival is
// good. On blocked arrival or storage failure, neither the scroll nor location
// may be lost, including when a previously saved monster restores at arrival.
export function commitReturnScroll(hero,index,persist,{transition,rollbackTransition,inCombat,occupied}={}){
 const choice=returnScrollDestination(hero,index,{inCombat,occupied});if(!choice.ok)return choice;
 let prior;try{prior=clone(hero);}catch{return {ok:false,reason:'invalid'};}
 const item=hero.inventory[index],qty=itemCount(item),destination=choice.destination;
 if(qty===1)hero.inventory.splice(index,1);
 else item.quantity=qty-1;
 Object.assign(hero,destination);
 let phase='blocked',failure='blocked';
 try{
  transition?.();
  if(hero.region===destination.region&&hero.x===destination.x&&hero.y===destination.y&&!occupied?.(destination)){
   phase='storage';if(persist()!==false)return choice;failure='storage';
  }
 }catch{failure=phase;}
 restore(hero,prior);
 try{rollbackTransition?.();}catch{}finally{restore(hero,prior);}
 return {ok:false,reason:failure};
}
