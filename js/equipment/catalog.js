// Deterministic equipment catalogue. IDs remain stable across saves.
export const LEVEL_TIERS=Object.freeze([1,4,8,15,22,27,33,38,42,48,52,56]);
export const ARMOR_TIERS=Object.freeze([1,5,9,14,21,28,32,37,42,48,52,56]);
const CLASSES=['warrior','archer','mage','paladin','assassin','cannoneer'];
const WEAPON_NAMES={warrior:['Меч странника','Стальной меч','Клинок ветерана','Боевой меч','Рыцарский клинок','Клинок севера','Меч хранителя','Клинок древних','Меч вечности'],archer:['Короткий лук','Охотничий лук','Лук следопыта','Длинный лук','Лук бури','Лук севера','Лук хранителя','Лук древних','Лук вечности'],mage:['Посох ученика','Дубовый посох','Посох искр','Посох мага','Посох стихий','Посох мороза','Посох хранителя','Посох древних','Посох вечности'],paladin:['Меч послушника','Меч стража','Клинок веры','Меч защитника','Священный меч','Клинок света','Меч хранителя','Меч древних','Меч вечности'],assassin:['Ржавые кинжалы','Стальные кинжалы','Кинжалы тени','Парные клинки','Клинки ночи','Кинжалы севера','Клинки хранителя','Кинжалы древних','Клинки вечности'],cannoneer:['Ручная пушка','Медная пушка','Пушка разведчика','Пушка инженера','Тяжёлая пушка','Пушка севера','Пушка хранителя','Древняя пушка','Пушка вечности']};
const ARMOR_NAMES={helmet:'Шлем',chest:'Нагрудник',gloves:'Перчатки',pants:'Штаны',boots:'Сапоги',ring:'Кольцо',amulet:'Амулет',shield:'Щит'};
const TIER_NAMES=['Путника','Стража','Следопыта','Ветерана','Защитника','Севера','Хранителя','Древних','Вечности'];
const END_TITLES=[['Дозора дюн','Dune Watch','de la guardia de las dunas'],['Стража оазиса','Oasis Guard','de la guardia del oasis'],['Солнечного затмения','Solar Eclipse','del eclipse solar']];
const WEAPON_TYPES={warrior:['Меч','Sword','Espada'],archer:['Лук','Bow','Arco'],mage:['Посох','Staff','Bastón'],paladin:['Меч','Sword','Espada'],assassin:['Кинжалы','Daggers','Dagas'],cannoneer:['Пушка','Cannon','Cañón']};
const END_ARCHER_NAMES=[['Рог пустыни','Desert Horn','Cuerno del desierto'],['Бирюзовая дуга','Turquoise Arc','Arco turquesa'],['Дуга затмения','Eclipse Arc','Arco del eclipse']];
const END_NAMES={chest:['Нагрудник','Chest armor','Peto'],gloves:['Перчатки','Gloves','Guantes'],pants:['Штаны','Trousers','Pantalones'],boots:['Сапоги','Boots','Botas'],ring:['Кольцо','Ring','Anillo'],amulet:['Амулет','Amulet','Amuleto'],shield:['Щит','Shield','Escudo']};
function endNames(tier,slot,classId){
 if(tier<9)return null;
 const titles=END_TITLES[tier-9],kind=slot==='weapon'?WEAPON_TYPES[classId]:END_NAMES[slot];
 const [ru,en,es]=slot==='weapon'&&classId==='archer'?END_ARCHER_NAMES[tier-9]:[kind[0]+' '+titles[0],titles[1]+' '+kind[1],kind[2]+' '+titles[2]];
 return {ru,en,es};
}
export const GENERATED_ITEMS=(()=>{
 const out={};
 for(const classId of CLASSES)for(let tier=0;tier<LEVEL_TIERS.length;tier++){
  const id='weapon_'+classId+'_'+tier;
  const names=endNames(tier,'weapon',classId);
  out[id]={name:names?.ru??WEAPON_NAMES[classId][tier],...(names?{names}:{}),slot:'weapon',level:LEVEL_TIERS[tier],attack:Math.round(6+tier*tier*3.1),allowedClasses:[classId],tier,kind:classId==='archer'?'bow':classId==='mage'?'staff':classId==='assassin'?'daggers':classId==='cannoneer'?'cannon':'sword'};
 }
 for(const slot of Object.keys(ARMOR_NAMES))for(let tier=0;tier<ARMOR_TIERS.length;tier++){
  if((slot==='shield'&&tier===0)||(slot==='helmet'&&tier>=9))continue;
  const id=slot+'_'+tier;
  const names=endNames(tier,slot);
  out[id]={name:names?.ru??(ARMOR_NAMES[slot]+' '+TIER_NAMES[tier]),...(names?{names}:{}),slot,level:ARMOR_TIERS[tier],tier,defense:['helmet','chest','gloves','pants','boots','shield'].includes(slot)?Math.max(1,Math.round((tier+1)**1.65*(slot==='chest'?2.5:slot==='shield'?2:1))):0,attack:['ring','amulet'].includes(slot)?Math.round((tier+1)*1.6):0,...(slot==='shield'?{allowedClasses:['paladin','warrior']}: {})};
 }
 return Object.freeze(out);
})();
export const equipmentForLevel=(level,slot='weapon',classId='warrior')=>Object.entries(GENERATED_ITEMS).filter(([,d])=>d.slot===slot&&d.level<=level&&(slot!=='weapon'||d.allowedClasses.includes(classId))).sort((a,b)=>b[1].level-a[1].level).map(([id])=>id);
