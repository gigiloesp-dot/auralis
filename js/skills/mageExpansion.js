const skill=(effect,level,mana,cooldown,power,branch,icon,ru,en,es)=>({effect,level,mana,cooldown,power,branch,icon,ru,en,es});
export const MAGE_EXPANSION=[
 skill('magePrism',3,13,9,130,'offense','◇',['Призматический луч','Луч проходит сквозь врагов на одной линии.'],['Prism Ray','Pierces enemies in a straight line.'],['Rayo prismático','Atraviesa a los enemigos en línea recta.']),
 skill('mageIceStep',8,16,16,0,'defense','❄',['Ледяной след','На месте остаётся морозный круг, замедляющий обычных врагов. Маг получает лёгкую защиту.'],['Frost Step','Leaves a frost circle that slows ordinary enemies and briefly protects the mage.'],['Huella helada','Deja un círculo helado que ralentiza a los enemigos normales y protege brevemente a la maga.']),
 skill('mageRune',15,19,15,145,'control','⌑',['Рунная мина','Начертите руну под целью: она взрывается с задержкой.'],['Rune Mine','Inscribe a rune beneath the target; it explodes after a delay.'],['Mina rúnica','Inscribe una runa bajo el objetivo; estalla tras un retraso.']),
 skill('mageMirror',18,20,20,0,'defense','⬡',['Зеркальная сфера','Сфера поглощает часть полученного урона, пока не исчерпается её запас.'],['Mirror Sphere','Absorbs part of incoming damage until its capacity is exhausted.'],['Esfera de espejo','Absorbe parte del daño recibido hasta agotar su capacidad.']),
 skill('mageChain',23,23,14,145,'offense','ϟ',['Цепная молния','Молния перескакивает между ближайшими врагами, слабея на каждом звене.'],['Chain Lightning','Jumps to nearby enemies, losing strength with each jump.'],['Relámpago en cadena','Salta a enemigos cercanos y pierde potencia en cada salto.']),
 skill('mageVortex',26,24,19,135,'offense','◎',['Чародейский вихрь','Даёт три волны урона в выбранной области.'],['Arcane Vortex','Pulses three times in the selected area.'],['Vórtice arcano','Lanza tres oleadas en el área seleccionada.']),
 skill('mageRenewal',33,11,34,0,'support','◈',['Обновление','Восстанавливает часть максимальных ОМ.'],['Renewal','Restores a portion of maximum MP.'],['Renovación','Recupera parte de los PM máximos.']),
 skill('mageGravity',36,27,19,125,'control','◉',['Колодец тяготения','Магический удар по области замедляет обычных врагов, не перемещая их.'],['Gravity Well','Damages the area and slows ordinary enemies without moving them.'],['Pozo gravitatorio','Daña el área y ralentiza a los enemigos normales sin moverlos.']),
 skill('mageAurora',38,23,26,0,'support','✧',['Северное сияние','Ненадолго увеличивает прямой магический урон.'],['Aurora','Briefly increases direct magic damage.'],['Aurora','Aumenta brevemente el daño mágico directo.']),
 skill('mageEclipse',40,36,24,220,'offense','◑',['Полное затмение','Собирает энергию и обрушивает один мощный удар по области.'],['Total Eclipse','Gathers energy and delivers one powerful area strike.'],['Eclipse total','Acumula energía y descarga un poderoso impacto de área.']),
];
const trait=(key,level,index,ru,en,es)=>({key,level,index,ru,en,es});
export const MAGE_PASSIVE_TRAITS=[
 trait('sparkcraft',4,15,['Плетение искр','+2% прямого магического урона за ранг.'],['Sparkcraft','+2% direct magic damage per rank.'],['Tejido de chispas','+2% de daño mágico directo por rango.']),
 trait('insulation',9,16,['Изоляция','−2% получаемого магического урона за ранг.'],['Insulation','−2% incoming magic damage per rank.'],['Aislamiento','−2% de daño mágico recibido por rango.']),
 trait('economy',14,17,['Точная формула','Новые активные навыки требуют на 1 ОМ меньше за ранг.'],['Precise Formula','New active skills cost 1 less MP per rank.'],['Fórmula precisa','Las nuevas habilidades activas cuestan 1 PM menos por rango.']),
 trait('resonance',21,18,['Резонанс','+2% прямого магического урона по замедленным целям за ранг.'],['Resonance','+2% direct magic damage to slowed targets per rank.'],['Resonancia','+2% de daño mágico directo a objetivos ralentizados por rango.']),
 trait('reservoir',28,19,['Глубокий источник','Обновление восстанавливает ещё 1% максимальных ОМ за ранг.'],['Deep Well','Renewal restores another 1% of maximum MP per rank.'],['Pozo profundo','Renovación recupera otro 1% de los PM máximos por rango.']),
 trait('refraction',35,20,['Преломление','Зеркальная сфера поглощает дополнительно 1% максимальных ОЗ за ранг.'],['Refraction','Mirror Sphere gains 1% of maximum HP in capacity per rank.'],['Refracción','Esfera de espejo gana un 1% de los PS máximos de capacidad por rango.']),
];
const byKey=Object.freeze(Object.fromEntries(MAGE_PASSIVE_TRAITS.map(p=>[p.key,p])));
export const magePassiveId=key=>'passive_mage_'+key;
export function magePassiveRank(hero,key){
 const trait=byKey[key];
 return hero?.classId==='mage'&&trait&&hero.level>=trait.level?Math.min(5,Math.max(0,Math.floor(Number(hero.learnedSkills?.[magePassiveId(key)])||0))):0;
}
export function mageSkillValues(skill,hero){
 return {mana:Math.max(1,skill.mana-(skill.expansionFamily==='mage'?magePassiveRank(hero,'economy'):0)),cooldown:skill.cooldown};
}
export const MAGE_SKILL_RANGES=Object.freeze({magePrism:285,mageRune:260,mageChain:290,mageVortex:255,mageGravity:265,mageEclipse:250});
export const MAGE_CAST_DURATIONS=Object.freeze({mage_14:1050});
export const MAGE_SKILL_RELEASE=Object.freeze({standard:380,rune:300,runeBlast:1120,vortex:[390,790,1190],eclipse:760});
export const MAGE_AREAS=Object.freeze({step:100,rune:92,vortex:107,gravity:120,eclipse:138,chainHop:112,prismHalfWidth:22});
export function mageRankValues(rank){
 const r=Math.max(1,Math.min(5,rank));
 return {frostSlowMs:850+r*250,stepMs:2600+r*200,stepReduction:8+2*r,mirrorMs:5200+r*450,mirrorHp:9+3*r,renewalMp:9+3*r,gravitySlowMs:1000+r*250,auroraBonus:7+2*r,auroraMs:4600+r*400};
}
