export const CLASS_NAMES={warrior:{ru:'Воин',en:'Warrior',es:'Guerrero'},archer:{ru:'Лучник',en:'Archer',es:'Arquero'},mage:{ru:'Маг',en:'Mage',es:'Mago'},paladin:{ru:'Паладин',en:'Paladin',es:'Paladín'},assassin:{ru:'Ассасин',en:'Assassin',es:'Asesino'},cannoneer:{ru:'Гном-канонир',en:'Dwarf cannoneer',es:'Cañonero enano'}};
export const className=(id,language='ru')=>CLASS_NAMES[id]?.[language]||CLASS_NAMES[id]?.ru||id;
const WEAPONS={en:{warrior:['Wanderer sword','Steel sword','Veteran blade','War sword','Knight blade','Northern blade','Guardian sword','Ancient blade','Eternal sword'],archer:['Short bow','Hunting bow','Ranger bow','Longbow','Storm bow','Northern bow','Guardian bow','Ancient bow','Eternal bow'],mage:['Apprentice staff','Oak staff','Spark staff','Mage staff','Elemental staff','Frost staff','Guardian staff','Ancient staff','Eternal staff'],paladin:['Initiate sword','Warden sword','Faith blade','Defender sword','Holy sword','Light blade','Guardian sword','Ancient sword','Eternal sword'],assassin:['Rusty daggers','Steel daggers','Shadow daggers','Twin blades','Night blades','Northern daggers','Guardian blades','Ancient daggers','Eternal blades'],cannoneer:['Hand cannon','Copper cannon','Scout cannon','Engineer cannon','Heavy cannon','Northern cannon','Guardian cannon','Ancient cannon','Eternal cannon']},es:{warrior:['Espada del viajero','Espada de acero','Hoja del veterano','Espada de guerra','Hoja del caballero','Hoja del norte','Espada del guardián','Hoja antigua','Espada eterna'],archer:['Arco corto','Arco de caza','Arco del explorador','Arco largo','Arco de tormenta','Arco del norte','Arco del guardián','Arco antiguo','Arco eterno'],mage:['Bastón de aprendiz','Bastón de roble','Bastón de chispas','Bastón de mago','Bastón elemental','Bastón de escarcha','Bastón del guardián','Bastón antiguo','Bastón eterno'],paladin:['Espada de iniciado','Espada de centinela','Hoja de fe','Espada del defensor','Espada sagrada','Hoja de luz','Espada del guardián','Espada antigua','Espada eterna'],assassin:['Dagas oxidadas','Dagas de acero','Dagas de sombra','Hojas gemelas','Hojas nocturnas','Dagas del norte','Hojas del guardián','Dagas antiguas','Hojas eternas'],cannoneer:['Cañón de mano','Cañón de cobre','Cañón del explorador','Cañón del ingeniero','Cañón pesado','Cañón del norte','Cañón del guardián','Cañón antiguo','Cañón eterno']}};
const SLOTS={en:{helmet:'Helmet',chest:'Chest armor',gloves:'Gloves',pants:'Pants',boots:'Boots',ring:'Ring',amulet:'Amulet',shield:'Shield'},es:{helmet:'Casco',chest:'Peto',gloves:'Guantes',pants:'Pantalones',boots:'Botas',ring:'Anillo',amulet:'Amuleto',shield:'Escudo'}};
const TIERS={en:['Wanderer','Warden','Ranger','Veteran','Defender','Northern','Guardian','Ancient','Eternal'],es:['del viajero','del centinela','del explorador','del veterano','del defensor','del norte','del guardián','antiguo','eterno']};
// The last two Spanish tiers are adjectives, not invariant 'de' phrases.
const ES_ARMOR_ENDINGS={gloves:'s',pants:'s',boots:'as'};
const LEGACY={en:{rustySword:'Rusty sword',ironSword:'Iron sword',leatherVest:'Leather vest',leatherBoots:'Leather boots',leatherGloves:'Leather gloves',leatherPants:'Leather pants',copperRing:'Copper ring',wolfFang:'Wolf fang',wolfPelt:'Wolf pelt'},es:{rustySword:'Espada oxidada',ironSword:'Espada de hierro',leatherVest:'Chaleco de cuero',leatherBoots:'Botas de cuero',leatherGloves:'Guantes de cuero',leatherPants:'Pantalones de cuero',copperRing:'Anillo de cobre',wolfFang:'Colmillo de lobo',wolfPelt:'Piel de lobo'}};
// Display corrections leave the accepted source material definitions intact.
const MATERIAL_NAMES={ru:{aur203Ancient061Material:'Маховое перо из коры'},es:{sandstoneTrilobiteShell:'Caparazón de trilobite de arenisca'}};
export function localizedItemName(item,definition,language='ru'){
 const corrected=MATERIAL_NAMES[language]?.[item?.id];if(corrected)return corrected;
 if(definition?.tier>=9&&definition?.names?.[language])return definition.names[language];
 if(language==='ru'||!WEAPONS[language])return definition?.name||item?.id||'Предмет';
 if(LEGACY[language][item?.id])return LEGACY[language][item.id];
 if(definition?.slot==='weapon'){const classId=definition.allowedClasses?.[0];return WEAPONS[language][classId]?.[definition.tier]||definition.name;}
 if(Number.isInteger(definition?.tier)&&SLOTS[language][definition.slot]){
  const {slot,tier}=definition;
  if(language!=='es')return `${TIERS.en[tier]} ${SLOTS.en[slot]}`;
  const adjective=TIERS.es[tier],ending=ES_ARMOR_ENDINGS[slot]||'';
  const suffix=adjective==='antiguo'||adjective==='eterno'?(ending==='as'?adjective.slice(0,-1)+ending:adjective+ending):adjective;
  return `${SLOTS.es[slot]} ${suffix}`;
 }
 return definition?.names?.[language]||definition?.name||item?.id||'Item';
}
