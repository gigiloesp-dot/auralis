import {CRAFT_COMPONENTS} from '../equipment/craftingMaterials.js';
import {consumableEventRoll} from './groundConsumables.js';

// At most one extra stack per defeat. Existing loot RNG and its order stay intact.
export const CRAFT_DROP_RATES=Object.freeze({ore:.34,fiber:.21,mini:.14,dungeon:.14,world:.26});
export const CRAFT_DROP_QUANTITIES=Object.freeze({
 ore:Object.freeze([1,3]),fiber:Object.freeze([2,3]),seal:Object.freeze([1,1])
});
export function rollCraftingMaterialDrop(monster,killedAt,region,rng=consumableEventRoll){
 const m=monster?.kind;
 if(!m||typeof monster.key!=='string'||!monster.key||monster.key.length>160||!Number.isFinite(killedAt)||killedAt<0||killedAt>8640000000000000||!Object.hasOwn(CRAFT_COMPONENTS,region))return [];
 const odds=CRAFT_DROP_RATES,roll=rng(monster.key,killedAt,'craft-material');
 let component;
 if(m.boss||m.bossType){
  if(!['mini','dungeon','world'].includes(m.bossType)||!(roll<odds[m.bossType]))return [];
  component='seal';
 }else if(roll<odds.ore)component='ore';
 else if(roll<odds.ore+odds.fiber)component='fiber';
 else return [];
 const [lo,hi]=CRAFT_DROP_QUANTITIES[component];
 const quantity=lo+(hi===lo?0:Math.min(hi-lo,Math.max(0,Math.floor(rng(monster.key,killedAt,'craft-quantity')*(hi-lo+1)))));
 return [{id:CRAFT_COMPONENTS[region][component],rarity:'common',quantity}];
}
