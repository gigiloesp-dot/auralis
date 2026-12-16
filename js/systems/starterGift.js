import {equipmentForLevel} from '../equipment/catalog.js';
import {itemDefinition} from '../equipment/items.js';
import {inventoryCapacity} from '../equipment/bagExpansion.js';
import {POTION_LIMIT} from './trading.js';

export const STARTER_GIFT_LEVELS=Object.freeze([1,5,10,15,20]);
const stages=Object.freeze([
 {gold:0,potions:5,ids:['chest_0','gloves_0','pants_0','boots_0']},
 {gold:2000,potions:10},
 {gold:3000,potions:0},
 {gold:5000,potions:15},
 {gold:0,potions:0},
]);
const safeAmount=n=>Number.isSafeInteger(n)&&n>=0?n:0;
// Store only the reward cursor, not a tradeable body item. The personal chest
// has a button in the backpack but can never occupy the last reward slot.
export const starterGiftClaims=value=>Math.min(STARTER_GIFT_LEVELS.length,safeAmount(value));
export function nextStarterGift(hero){
 const stage=starterGiftClaims(hero?.starterGiftClaimed),level=STARTER_GIFT_LEVELS[stage];
 if(!level||!hero)return null;
 const tier=stages[stage],ids=[...(tier.ids||[])];
 if(stage===0||stage===4)ids.push(equipmentForLevel(level,'weapon',hero.classId)[0]);
 if(stage===0&&hero.classId==='paladin')ids.push('paladinStarterShield');
 if(stage===2)ids.push(equipmentForLevel(level,'ring')[0]);
 return {stage,level,gold:tier.gold,potions:tier.potions,
  items:ids.map(id=>({id,quantity:1,rarity:'common'}))};
}

// Replace all affected values at once, then persist before UI announces a
// claim. If storage fails, preserve the original bag objects and retry safely.
export function claimStarterGift(hero,expectedStage,persist){
 const reward=nextStarterGift(hero);
 if(!reward||reward.stage!==expectedStage||typeof persist!=='function'||!Array.isArray(hero.inventory)||
   !reward.items.every(item=>itemDefinition(item)?.slot))return {ok:false,reason:'invalid'};
 if(hero.level<reward.level)return {ok:false,reason:'level'};
 if(hero.inventory.length+reward.items.length>inventoryCapacity(hero)&&reward.items.length)return {ok:false,reason:'bag'};
 const potionCounts={hp:safeAmount(hero.potions?.hp),mp:safeAmount(hero.potions?.mp)};
 if(reward.potions&&[potionCounts.hp,potionCounts.mp].some(count=>count+reward.potions>POTION_LIMIT))return {ok:false,reason:'potions'};
 const before={inventory:hero.inventory,potions:hero.potions,gold:hero.gold,starterGiftClaimed:hero.starterGiftClaimed};
 const gold=safeAmount(hero.gold)+reward.gold;
 if(!Number.isSafeInteger(gold))return {ok:false,reason:'invalid'};
 const next={inventory:[...hero.inventory,...reward.items],potions:{
  hp:potionCounts.hp+reward.potions,mp:potionCounts.mp+reward.potions
 },gold,starterGiftClaimed:reward.stage+1};
 Object.assign(hero,next);
 try{if(persist()===true)return {ok:true,reward};}catch{}
 for(const [key,value] of Object.entries(before))if(value===undefined)delete hero[key];else hero[key]=value;
 return {ok:false,reason:'save'};
}
