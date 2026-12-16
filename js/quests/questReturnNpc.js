import {NPCS} from '../npc/npcData.js';
const byId=new Map(NPCS.map(n=>[n.id,n]));
const travelOnly=n=>n&&(n.roles||[n.role]).includes('teleporter');
// Travel-only NPCs still satisfy existing talk objectives. Their original
// quest giver handles the reward, without rewriting a quest or saved record.
export function questTurnInNpcId(quest){
 const declared=quest.turnInNpcId||quest.npcId;
 return travelOnly(byId.get(declared))&&byId.has(quest.npcId)&&!travelOnly(byId.get(quest.npcId))?quest.npcId:declared;
}
export function questReturnDescription(quest,language='ru'){
 if(questTurnInNpcId(quest)===(quest.turnInNpcId||quest.npcId))return null;
 // This legacy introduction is the only authored contract affected. Keep its
 // original travel NPC objective, and make its new reward destination explicit in all UI.
 if(quest.id!=='task10-waystone-introduction')return null;
 return ({
  ru:'Поговори с NPC «Телепорт» у путевого камня о связях оазиса с соседними землями, затем вернись к Рашиду за наградой.',
  en:'Speak with Teleport at the waystone about the oasis routes to neighboring lands, then return to Rashid for the reward.',
  es:'Habla con Teletransporte junto a la piedra sobre las rutas del oasis a las tierras vecinas y vuelve con Rashid por la recompensa.'
 })[language]||questReturnDescription(quest,'ru');
}
