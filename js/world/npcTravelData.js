import {townDisplayName} from './towns.js';
import {relocatedCapitalReceiver} from './capitalLocations.js';
// Stable arrival-only waystones added beside existing roads. They do not create
// return interactions or alter the eight pre-existing regional gateways.
const names=(ru,en,es)=>Object.freeze({ru,en,es});
const receiver=(id,region,x,y,ru,en,es,home=false)=>Object.freeze({id,region,x,y,names:names(ru,en,es),arrivalOnly:true,home});
const home=(id,region,x,y,townId)=>receiver(id,region,x,y,townDisplayName(townId),townDisplayName(townId,'en'),townDisplayName(townId,'es'),true);
export const NPC_TRAVEL_LINKS=Object.freeze({forest:Object.freeze(['north','desert']),north:Object.freeze(['forest','ancient']),ancient:Object.freeze(['north','desert']),desert:Object.freeze(['ancient','forest'])});
export const PRE_RELOCATION_RECEIVERS=Object.freeze([
 home('receiver-forest-riverhaven','forest',5250,5200,'riverhaven'),
 receiver('receiver-forest-city-south','forest',15400,16400,'Южная дорога заросшего города','Overgrown city southern road','Camino sur de la Ciudad invadida'),
 receiver('receiver-forest-city-north','forest',16200,4108,'Северная дорога заросшего города','Overgrown city northern road','Camino norte de la Ciudad invadida'),
 home('receiver-north-frostford','north',1500,1800,'frostford'),
 receiver('receiver-north-ash-south','north',19208,19600,'Южная пепельная дорога','Southern ash road','Camino sur de ceniza'),
 receiver('receiver-north-ash-north','north',19000,3879,'Северная пепельная дорога','Northern ash road','Camino norte de ceniza'),
 home('receiver-ancient-dawncamp','ancient',1600,1800,'dawncamp'),
 receiver('receiver-ancient-sanctum','ancient',11554,11263,'Подступы к городу '+townDisplayName('elderSanctum'),'Approach to '+townDisplayName('elderSanctum','en'),'Acceso a '+townDisplayName('elderSanctum','es')),
 receiver('receiver-ancient-crossroads','ancient',6668,6428,'Древний перекрёсток','Ancient crossroads','Cruce antiguo'),
 home('receiver-desert-oasis','desert',1600,1800,'caravanOasis'),
 receiver('receiver-desert-east','desert',16879,17471,'Восточный караванный тракт','Eastern caravan trail','Ruta oriental de caravanas'),
 receiver('receiver-desert-west','desert',5800,13050,'Западный караванный тракт','Western caravan trail','Ruta occidental de caravanas')
]);
export const NPC_TRAVEL_RECEIVERS=Object.freeze(PRE_RELOCATION_RECEIVERS.map(relocatedCapitalReceiver));
export const regionTravelReceivers=region=>NPC_TRAVEL_RECEIVERS.filter(r=>r.region===region);
