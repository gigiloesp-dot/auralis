// Service labels are presentation only: stable NPC identities and authored
// dialogue/quest references retain their original records.
export const TELEPORT_SERVICE_NAMES=Object.freeze({ru:'Телепорт',en:'Teleport',es:'Teletransporte'});
export const isTeleportService=npc=>!!npc&&(npc.roles||[npc.role]).includes('teleporter');
export function npcDisplayName(npc,language='ru'){
 if(isTeleportService(npc))return TELEPORT_SERVICE_NAMES[language]||TELEPORT_SERVICE_NAMES.ru;
 return npc?.names?.[language]||npc?.names?.ru||npc?.name||npc?.id||'';
}
