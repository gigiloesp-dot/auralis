import {RETURN_SCROLL_ITEMS} from '../equipment/returnScrollItems.js';
import {WIND_POTION_ID} from '../equipment/windPotionItem.js';
import {itemCount} from '../equipment/stacking.js';
import {usePotion} from './potions.js';
export {WIND_POTION_ID};
export const WIND_POTION_MS=60_000;
export const WIND_RUN_SCALE=1.4;
export const QUICK_ITEM_SLOT_COUNT=2;

export function quickItemKind(id){
 if(id==='potion:hp')return 'hp';
 if(id==='potion:mp')return 'mp';
 if(id===WIND_POTION_ID)return 'wind';
 return typeof id==='string'&&Object.hasOwn(RETURN_SCROLL_ITEMS,id)?'return':null;
}
export function normalizeQuickItemSlots(hero){
 const slots=Array.isArray(hero)?hero:Array.isArray(hero?.quickItemSlots)?hero.quickItemSlots:[];
 return Array.from({length:QUICK_ITEM_SLOT_COUNT},(_,index)=>quickItemKind(slots[index])?slots[index]:null);
}
export function quickItemCount(hero,id){
 const kind=quickItemKind(id);
 if(!kind)return 0;
 if(kind==='hp'||kind==='mp'){
  const n=hero?.potions?.[kind];return Number.isSafeInteger(n)&&n>0?n:0;
 }
 return (hero?.inventory||[]).reduce((sum,item)=>sum+(item?.id===id?itemCount(item):0),0);
}
export function normalizeWindPotionUntil(hero,now=Date.now()){
 const until=hero?.windPotionUntil;
 return hero?.hp>0&&Number.isSafeInteger(until)&&until>now&&until<=now+WIND_POTION_MS?until:0;
}
export const windPotionRemaining=(hero,now=Date.now())=>Math.max(0,normalizeWindPotionUntil(hero,now)-now);
export const windRunFactor=(hero,magnitude,now=Date.now())=>Number.isFinite(magnitude)&&magnitude>.5&&windPotionRemaining(hero,now)>0?WIND_RUN_SCALE:1;

function updateSaved(hero,patch,persist){
 const snapshot=Object.keys(patch).map(key=>[key,Object.hasOwn(hero,key),hero[key]]);
 Object.assign(hero,patch);
 try{if(persist()===true)return {ok:true};}catch{}
 for(const [key,existed,value] of snapshot)if(existed)hero[key]=value;else delete hero[key];
 return {ok:false,reason:'save'};
}
export function commitQuickItemAssignment(hero,slot,id,persist){
 if(!hero||!Number.isInteger(slot)||slot<0||slot>=QUICK_ITEM_SLOT_COUNT||typeof persist!=='function'||id!==null&&!quickItemKind(id))return {ok:false,reason:'invalid'};
 if(id!==null&&!quickItemCount(hero,id))return {ok:false,reason:'empty'};
 const slots=normalizeQuickItemSlots(hero);
 if(slots[slot]===id)return {ok:true};
 slots[slot]=id;
 return updateSaved(hero,{quickItemSlots:slots},persist);
}
export function commitWindPotion(hero,persist,now=Date.now()){
 if(!hero||typeof persist!=='function'||!Number.isSafeInteger(now)||now<0||now>Number.MAX_SAFE_INTEGER-WIND_POTION_MS)return {ok:false,reason:'invalid'};
 if(!(hero.hp>0))return {ok:false,reason:'dead'};
 if(windPotionRemaining(hero,now)>0)return {ok:false,reason:'active'};
 const index=hero.inventory?.findIndex(item=>item?.id===WIND_POTION_ID)??-1;
 if(index<0)return {ok:false,reason:'empty'};
 const inventory=[...hero.inventory],item=inventory[index],quantity=itemCount(item);
 if(quantity===1)inventory.splice(index,1);else inventory[index]={...item,quantity:quantity-1};
 return updateSaved(hero,{inventory,windPotionUntil:now+WIND_POTION_MS},persist);
}
export function commitQuickRecovery(hero,kind,playNow,state,persist){
 if(!hero||!['hp','mp'].includes(kind)||typeof persist!=='function'||!state||!Number.isFinite(playNow))return {ok:false,reason:'invalid'};
 if(!(hero.hp>0))return {ok:false,reason:'dead'};
 if(!quickItemCount(hero,'potion:'+kind))return {ok:false,reason:'empty'};
 if(playNow<(state.readyAt??0))return {ok:false,reason:'cooldown'};
 if(hero[kind]>=hero[kind==='hp'?'maxHp':'maxMp'])return {ok:false,reason:'full'};
 const draft={...hero,potions:{...hero.potions}},nextState={...state};
 if(!usePotion(draft,kind,playNow,nextState))return {ok:false,reason:'invalid'};
 const result=updateSaved(hero,{potions:draft.potions,[kind]:draft[kind]},persist);
 if(result.ok)state.readyAt=nextState.readyAt;
 return result;
}
