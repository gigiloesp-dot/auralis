// The first five Assassin IDs are preserved so old learned ranks and slots
// survive. These rows append ten independent unlocks, not prerequisites.
const skill=(effect,level,mana,cooldown,power,branch,icon,ru,en,es)=>({effect,level,mana,cooldown,power,branch,icon,ru,en,es});
export const ASSASSIN_EXPANSION=[
 skill('duskCut',3,13,7,125,'control','⌁',['Сумрачный росчерк','Удар замедляет цель.'],['Dusk Slash','Slashes and slows the target.'],['Tajo crepuscular','Asesta un tajo y ralentiza al objetivo.']),
 skill('smokeScreen',8,17,14,0,'defense','☁',['Дымовая завеса','Без цели. Дым временно снижает получаемый урон.'],['Smoke Screen','No target. Smoke temporarily reduces incoming damage.'],['Cortina de humo','Sin objetivo. El humo reduce temporalmente el daño recibido.']),
 skill('bladeRing',10,20,10,130,'offense','⟐',['Кольцо клинков','Круговой удар поражает до четырёх ближайших врагов.'],['Blade Ring','A circular slash hits up to four nearby enemies.'],['Anillo de hojas','Un tajo circular golpea hasta a cuatro enemigos cercanos.']),
 skill('shadowSeal',15,22,14,85,'support','⊙',['Печать тени','Помечает врага. Пока держится печать, он получает больше урона от ассасина.'],['Shadow Seal','Marks an enemy, increasing the Assassin’s damage against it while the mark lasts.'],['Sello de sombra','Marca a un enemigo, que recibe más daño del asesino mientras dure la marca.']),
 skill('quickCuts',18,24,12,150,'offense','≋',['Тройной росчерк','Три быстрых удара по одной цели. Серия прерывается, если цель уйдёт из досягаемости.'],['Triple Slash','Three quick strikes on one target. The sequence stops if the target leaves reach.'],['Tajo triple','Tres golpes rápidos a un objetivo. La serie se interrumpe si el objetivo sale del alcance.']),
 skill('hunterFocus',23,25,18,0,'support','✧',['Охотничий азарт','Без цели. На короткое время повышает шанс критического удара.'],['Hunter’s Edge','No target. Temporarily increases critical-hit chance.'],['Instinto de caza','Sin objetivo. Aumenta temporalmente la probabilidad de golpe crítico.']),
 skill('fadeCut',26,28,15,145,'control','↶',['Удар с отходом','Удар и рывок от цели. Препятствия останавливают рывок.'],['Fade Slash','Strikes and retreats from the enemy. Obstacles stop the retreat.'],['Tajo evasivo','Golpea y retrocede. Los obstáculos detienen el retroceso.']),
 skill('venomEcho',34,31,17,150,'control','☠',['Эхо яда','Отравляет цель и до двух врагов рядом с ней.'],['Venom Echo','Poisons the target and up to two nearby enemies.'],['Eco venenoso','Envenena al objetivo y hasta a dos enemigos cercanos.']),
 skill('sealBreak',37,33,19,170,'offense','◆',['Разрыв печати','Если на цели есть «Печать тени», снимает её и наносит дополнительный урон.'],['Seal Break','Consumes Shadow Seal on the target, if present, to deal extra damage.'],['Ruptura del sello','Consume el Sello de sombra del objetivo, si lo tiene, para infligir daño adicional.']),
 skill('eclipseDance',40,38,23,175,'offense','✺',['Танец затмения','Без цели. Три волны ударов вокруг текущей позиции ассасина.'],['Eclipse Dance','No target. Sends out three pulses around the Assassin’s current position.'],['Danza del eclipse','Sin objetivo. Desata tres oleadas alrededor de la posición actual del asesino.']),
];
const trait=(key,level,index,ru,en,es)=>({key,level,index,ru,en,es});
export const ASSASSIN_PASSIVE_TRAITS=[
 trait('guard',1,15,['Кожа сумрака','Базовая физическая защита: 6, магическая: 4. Каждый ранг даёт +1 к обеим.'],['Duskskin','Base physical defense is 6, magic defense is 4. Each rank adds +1 to both.'],['Piel del ocaso','La defensa física base es 6 y la mágica, 4. Cada rango añade +1 a ambas.']),
 trait('style',4,16,['Точность тени','Каждый ранг даёт +1 п. п. шанса крита.'],['Shadow Precision','Each rank grants +1 percentage point of critical-hit chance.'],['Precisión sombría','Cada rango otorga +1 punto porcentual de probabilidad de crítico.']),
 trait('reserve',8,17,['Экономия сил','Каждый ранг снижает стоимость новых активных навыков на 1 ОМ.'],['Efficient Technique','Each rank reduces the MP cost of new active skills by 1.'],['Técnica eficaz','Cada rango reduce en 1 PM el coste de las nuevas habilidades activas.']),
 trait('ambush',16,18,['Чутьё охотника','Каждый ранг даёт +2% урона от прямых попаданий новыми навыками по целям ниже 35% ОЗ.'],['Hunter’s Sense','Each rank adds 2% damage to direct hits with new skills against enemies below 35% health.'],['Instinto del cazador','Cada rango añade un 2% de daño directo a las habilidades nuevas contra enemigos con menos del 35% de salud.']),
 trait('recovery',28,19,['Холодный расчёт','Прямое добивание новым навыком возвращает 1 ОМ за ранг, не чаще раза в 4 секунды.'],['Cold Calculation','A direct kill with a new skill restores 1 MP per rank, at most once every 4 seconds.'],['Cálculo frío','Una baja directa con una habilidad nueva restaura 1 PM por rango, como máximo una vez cada 4 segundos.']),
 trait('rhythm',40,20,['Ритм сумрака','Каждый ранг сокращает перезарядку новых активных навыков на 0,5 сек.'],['Dusk Rhythm','Each rank reduces the cooldown of new active skills by 0.5 seconds.'],['Ritmo del ocaso','Cada rango reduce en 0,5 s la recarga de las nuevas habilidades activas.']),
];
const byKey=Object.freeze(Object.fromEntries(ASSASSIN_PASSIVE_TRAITS.map(p=>[p.key,p])));
export const assassinPassiveId=key=>'passive_assassin_'+key;
export function assassinPassiveRank(hero,key){
 const trait=byKey[key];
 if(hero?.classId!=='assassin'||!trait||hero.level<trait.level)return 0;
 return Math.max(0,Math.min(5,Math.floor(Number(hero.learnedSkills?.[assassinPassiveId(key)])||0)));
}
export function assassinSkillValues(skill,hero){
 if(skill.expansionFamily!=='assassin')return {mana:skill.mana,cooldown:skill.cooldown};
 return {mana:skill.mana-assassinPassiveRank(hero,'reserve'),cooldown:skill.cooldown-assassinPassiveRank(hero,'rhythm')*.5};
}
export const assassinRankValues=r=>({
 slowSeconds:1.75+r*.25,smokeSeconds:2+r*.6,smokeReduction:20+4*r,
 sealSeconds:5+r*.5,sealBonus:8+2*r,focusSeconds:4+r,focusCrit:8+2*r,
 retreat:55+8*r,poisonSeconds:3+r,poisonFactor:.11+r*.012,ruptureBonus:30+6*r,
});
export const ASSASSIN_SKILL_RANGES=Object.freeze({duskCut:125,bladeRing:93,shadowSeal:150,quickCuts:112,fadeCut:125,venomEcho:145,sealBreak:112,eclipseDance:105});
export const assassinVenomTick=(level,power,rank)=>Math.max(2,Math.round(level*.32+(power/100+(rank-1)*.2)*12*assassinRankValues(rank).poisonFactor));
