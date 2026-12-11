import {CAPITAL_LOCATIONS} from '../world/capitalLocations.js';

// Service posts are relative to the settlement centre. Keep the original
// anchors for layout generation so moving people never moves houses or roads.
const OFFSETS=Object.freeze({
 // Forest village and Oakwatch: spread the clustered town services.
 'forest-village-teleporter':[50,-40],
 'forest-village-armorsmith':[40,140],
 'oakwatch-weaponsmith':[120,-100],
 'forest-armorsmith':[-40,-150],
 lyra:[150,50],
 // Riverhaven.
 tovis:[140,150],
 sella:[-90,-130],
 'forest-weaponsmith':[220,-10],
 oren:[20,-260],
 'riverhaven-armorsmith':[-320,20],
 // Frostford.
 gunnar:[-30,-140],
 'frostford-weaponsmith':[150,-270],
 'frostford-armorsmith':[-160,280],
 'north-daily':[50,300],
 freya:[-330,10],
 // Dawncamp.
 'dawncamp-armorsmith':[0,-140],
 'dawncamp-weaponsmith':[-230,160],
 'ancient-daily':[150,-210],
 sera:[240,50],
 aster:[-230,-210],
 // Caravan Oasis.
 'desert-teleporter':[220,-140],
 'desert-apothecary':[60,120],
 'desert-storekeeper':[-20,-330],
 'desert-armorsmith':[30,300],
 'desert-weaponsmith':[-190,260],
});
export function withSettlementNpcPost(npc,town){
 const pair=Object.hasOwn(OFFSETS,npc.id)?OFFSETS[npc.id]:null;
 if(!town||!pair||npc.citadelResident)return npc;
 const capital=CAPITAL_LOCATIONS[npc.region],center=capital?.townId===npc.townId?capital.center:town;
 return Object.freeze({...npc,x:center.x+pair[0],y:center.y+pair[1]});
}
