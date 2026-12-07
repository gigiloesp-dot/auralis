import {GALA_JEWELRY_SLOTS,galaJewelryId} from '../equipment/galaJewelry.js';
import {GALA_KEY_TIERS} from '../equipment/galaKeys.js';
import {consumableEventRoll} from './groundConsumables.js';

export const GALA_JEWELRY_DROP=Object.freeze({single:.20,double:.05});
const ordinaryEffects=Object.freeze(['attacking','guarding','swift']);
const effectFor=value=>value<.70?ordinaryEffects[Math.min(2,Math.floor(value/.70*3))]:value<.85?'draining':'sundering';

// Used only by the Gala boss reward path. The count is one independent
// event: 5% two, 20% one and 75% none. Slots and effects roll per item.
export function rollGalaJewelryDrop(monster,deathAt,tierLevel,roll=consumableEventRoll){
 if(!monster?.kind?.boss||typeof monster.key!=='string'||!monster.key||monster.key.length>160
   ||!Number.isFinite(deathAt)||deathAt<0||deathAt>8640000000000000||!GALA_KEY_TIERS.some(t=>t.level===tierLevel))return [];
 const kind=roll(monster.key,deathAt,'gala-jewelry-v1-count');
 const count=kind<GALA_JEWELRY_DROP.double?2:kind<GALA_JEWELRY_DROP.double+GALA_JEWELRY_DROP.single?1:0;
 const sample=salt=>roll(monster.key,deathAt,'gala-jewelry-v1-'+salt);
 return Array.from({length:count},(_,i)=>({
  id:galaJewelryId(tierLevel,GALA_JEWELRY_SLOTS[sample('slot-'+i)<.5?0:1],effectFor(sample('effect-'+i))),rarity:'epic',quantity:1
 }));
}
