// Service labels are presentation only: stable NPC identities and authored
// dialogue/quest references retain their original records.
export const TELEPORT_SERVICE_NAMES=Object.freeze({ru:'Телепорт',en:'Teleport',es:'Teletransporte'});
const SHOP_SERVICE_NAMES=Object.freeze({
 weapon:Object.freeze({ru:'Магазин оружия',en:'Weapon Shop',es:'Tienda de armas'}),
 armor:Object.freeze({ru:'Магазин доспехов',en:'Armor Shop',es:'Tienda de armaduras'}),
 consumables:Object.freeze({ru:'Расходники',en:'Consumables',es:'Consumibles'})
});
// Legacy merchants sell equipment and supplies together; a specialized sign
// would misrepresent them. Their authored names are also used in quest text.
const shopServiceNames=npc=>npc?.shopCategories?.length===1
 && (npc.roles||[npc.role]).includes('merchant')
 && Object.hasOwn(SHOP_SERVICE_NAMES,npc.shopCategories[0])
 ?SHOP_SERVICE_NAMES[npc.shopCategories[0]]:null;
export const isTeleportService=npc=>!!npc&&(npc.roles||[npc.role]).includes('teleporter');
export function npcDisplayName(npc,language='ru'){
 if(isTeleportService(npc))return TELEPORT_SERVICE_NAMES[language]||TELEPORT_SERVICE_NAMES.ru;
 const shop=shopServiceNames(npc);
 if(shop)return shop[language]||shop.ru;
 return npc?.names?.[language]||npc?.names?.ru||npc?.name||npc?.id||'';
}
