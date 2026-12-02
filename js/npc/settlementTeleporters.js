import {TOWNS} from '../world/towns.js';
import {TELEPORT_SERVICE_NAMES} from './npcNames.js';
// Additive service residents, chosen inside existing safe clearings. Their
// placement does not change the forty original NPC records or arrival stones.
const dialogue=Object.freeze({
 ru:'Выберите соседний регион или дальнюю зону. Камни прибытия работают только в одну сторону: обратное путешествие начинается у Телепорта.',
 en:'Choose a neighboring region or a distant area. Arrival stones work one way; a return journey starts at Teleport.',
 es:'Elige una región vecina o una zona lejana. Las piedras de llegada son de un solo sentido; el regreso comienza en Teletransporte.'
});
const sender=(id,townId,x,y,appearanceId,minLevel,maxLevel)=>Object.freeze({
 id,townId,region:TOWNS[townId].region,x,y,role:'teleporter',roles:Object.freeze(['teleporter']),
 name:TELEPORT_SERVICE_NAMES.ru,names:TELEPORT_SERVICE_NAMES,dialogue,appearanceId,level:minLevel,minLevel,maxLevel,
 additiveSettlementService:true
});
export const SETTLEMENT_TELEPORTERS=Object.freeze([
 sender('forest-village-teleporter','forestVillage',1170,1070,'orion',1,25),
 sender('forest-oakwatch-teleporter','oakwatch',9600,9550,'orion',18,25),
 sender('north-highpass-teleporter','highpass',10400,10640,'lyra',29,38),
 sender('ancient-sanctum-teleporter','elderSanctum',11650,11250,'oren',39,42)
]);
