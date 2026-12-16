const categories=new Set(['weapon','armor','consumables']);

// A shop has one explicit service. Teleporters never trade, even if a stale
// record happens to carry a trade role.
export function npcShopCategory(npc){
 const roles=npc?.roles||[npc?.role],category=npc?.shopCategories?.[0];
 return npc?.shopCategories?.length===1&&categories.has(category)&&!roles.includes('teleporter')&&
  roles.some(role=>role==='merchant'||role==='specialMerchant')?category:null;
}
