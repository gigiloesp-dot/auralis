import {equipmentItemStats,equipmentRarity,itemDefinition} from '../equipment/items.js';
const qualities={
 ru:{common:'Обычный',uncommon:'Крепкий',epic:'Мощный',legendary:'Легендарный',rare:'Редкий'},
 en:{common:'Common',uncommon:'Sturdy',epic:'Mighty',legendary:'Legendary',rare:'Rare'},
 es:{common:'Común',uncommon:'Resistente',epic:'Poderoso',legendary:'Legendario',rare:'Raro'}
};
const other={
 ru:{common:'Обычный',uncommon:'Необычный',epic:'Эпический',legendary:'Легендарный',rare:'Редкий'},
 en:{common:'Common',uncommon:'Uncommon',epic:'Epic',legendary:'Legendary',rare:'Rare'},
 es:{common:'Común',uncommon:'Inusual',epic:'Épico',legendary:'Legendario',rare:'Raro'}
};
const stats={
 ru:{attack:'Атака',defense:'Защита',maxHpBonus:'Макс. ОЗ',attackSpeedBonus:'Скорость атаки',criticalChance:'Шанс крита',criticalDamageBonus:'Урон крита',lifeSteal:'Поглощение ОЗ'},
 en:{attack:'Attack',defense:'Defense',maxHpBonus:'Max HP',attackSpeedBonus:'Attack speed',criticalChance:'Critical chance',criticalDamageBonus:'Critical damage',lifeSteal:'Life steal'},
 es:{attack:'Ataque',defense:'Defensa',maxHpBonus:'PS máx.',attackSpeedBonus:'Velocidad de ataque',criticalChance:'Probabilidad de crítico',criticalDamageBonus:'Daño crítico',lifeSteal:'Robo de vida'}
};
export function itemUiRarity(item,definition=itemDefinition(item)){return definition?.slot?equipmentRarity(item):(item?.rarity||'common');}
export function itemRarityLabel(item,language='ru',definition=itemDefinition(item)){
 const table=definition?.slot?qualities:other,t=table[language]||table.ru;
 return t[itemUiRarity(item,definition)]||t.common;
}
const isPercent=new Set(['attackSpeedBonus','criticalChance','criticalDamageBonus','lifeSteal']);
export function gearValue(key,v,language='ru',signed=false){
 const scalar=key==='criticalChance'||!isPercent.has(key)?1:100;
 const n=Number(v)||0,rendered=new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(n*scalar);
 return (n>0&&signed?'+':'')+rendered+(isPercent.has(key)?'%':'');
}
export function gearRows(item,heroOrClass,language='ru'){
 const t=stats[language]||stats.ru,v=equipmentItemStats(item,heroOrClass);
 return Object.entries(t).map(([key,label])=>({key,label,value:v?.[key]||0}));
}

export function gearStatLabel(key,language='ru'){return (stats[language]||stats.ru)[key]||key;}
