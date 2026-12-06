import {REFINEMENT_SCROLL_IDS} from '../equipment/refinement.js';
import {consumableEventRoll} from './groundConsumables.js';
export const REFINEMENT_SCROLL_DROP_RATE=.02;
export const CATACOMB_REFINEMENT_SCROLL_DROP_RATE=REFINEMENT_SCROLL_DROP_RATE*4;
export function rollRefinementScrollDrop(monster,killedAt,roll=consumableEventRoll){
 if(!monster?.kind||typeof monster.key!=='string'||!monster.key||monster.key.length>160||!Number.isFinite(killedAt)||killedAt<0||killedAt>8640000000000000)return [];
 const chance=monster.kind.farmCatacomb===true?CATACOMB_REFINEMENT_SCROLL_DROP_RATE:REFINEMENT_SCROLL_DROP_RATE;
 if(!(roll(monster.key,killedAt,'aur227-scroll-drop')<chance))return [];
 const weapon=roll(monster.key,killedAt,'aur227-scroll-kind')<.5;
 return [{id:weapon?REFINEMENT_SCROLL_IDS.weapon:REFINEMENT_SCROLL_IDS.armor,rarity:'common',quantity:1}];
}
