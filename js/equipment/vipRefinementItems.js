const upgradeSupply=(names,icon,refineUse)=>Object.freeze({
 slot:null,level:1,stackLimit:100,saleValue:0,name:names.ru,names:Object.freeze(names),
 vipRefinementSupply:true,refineUse,iconURL:'assets/icons/vip/'+icon+'.svg'
});
export const VIP_REFINEMENT_ITEMS=Object.freeze({
 weaponRefinementWard:upgradeSupply({ru:'Защита оружия',en:'Weapon Protection',es:'Protección de armas'},'weapon-ward','weaponWard'),
 armorRefinementWard:upgradeSupply({ru:'Защита доспехов',en:'Armor Protection',es:'Protección de armaduras'},'armor-ward','armorWard'),
 refinementLuckyStone:upgradeSupply({ru:'Счастливый камень',en:'Lucky Stone',es:'Piedra de la suerte'},'lucky-stone','luckyStone')
});
