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
// New regional waystones are offered only by the capital. The village
// networks keep their original local destinations and all original saves.
export const TROY_FIELDS_NAMES=names('Юго-западные поля Трои','Southwestern Fields of Troy','Campos del suroeste de Troya');
const capitalReceiver=(id,region,x,y,ru,en,es)=>Object.freeze({...receiver(id,region,x,y,ru,en,es),capitalOnly:true});
export const CAPITAL_LOCAL_RECEIVERS=Object.freeze([
 capitalReceiver('receiver-forest-sunmeadow','forest',2645,2545,'Солнечная поляна','Sun meadow','Prado del sol'),
 capitalReceiver('receiver-forest-western-pine-edge','forest',1610,8725,'Западная опушка бора','Western Pinewood Edge','Linde occidental del pinar'),
 capitalReceiver('receiver-north-troy-fields','north',1825,15085,TROY_FIELDS_NAMES.ru,TROY_FIELDS_NAMES.en,TROY_FIELDS_NAMES.es),
 capitalReceiver('receiver-north-frostfields','north',3685,3165,'Поля инея','Rime fields','Campos de escarcha'),
 capitalReceiver('receiver-ancient-stone-silence','ancient',11235,8340,'Каменное безмолвие','Stone silence','Silencio de piedra'),
 capitalReceiver('receiver-ancient-ancestral-forest','ancient',3025,2875,'Лес предков','Ancestral forest','Bosque ancestral'),
 capitalReceiver('receiver-desert-ancient-towers','desert',5955,4180,'У древних башен','Near the Ancient Towers','Junto a las torres antiguas'),
 capitalReceiver('receiver-desert-beastia-approach','desert',17130,4785,'Подступы к катакомбам Бестии','Approach to Beastia’s Catacombs','Acceso a las catacumbas de Bestia')
]);
const retiredDestinations=new Set(['receiver-forest-city-south','receiver-north-ash-south']);
export const visibleLocalReceiver=(r,inCapital)=>!r.home&&(inCapital||!r.capitalOnly);
export const NPC_TRAVEL_RECEIVERS=Object.freeze([...PRE_RELOCATION_RECEIVERS.filter(r=>!retiredDestinations.has(r.id)).map(relocatedCapitalReceiver),...CAPITAL_LOCAL_RECEIVERS]);
export const regionTravelReceivers=region=>NPC_TRAVEL_RECEIVERS.filter(r=>r.region===region);
