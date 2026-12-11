const skill=(effect,level,mana,cooldown,power,branch,icon,ru,en,es)=>({effect,level,mana,cooldown,power,branch,icon,ru,en,es});
export const PALADIN_EXPANSION=[
 skill('paladinRam',3,13,9,130,'control','⬟',['Таран щитом','Бьёт щитом и ненадолго оглушает обычного врага.'],['Shield Ram','Strikes with the shield and briefly stuns ordinary enemies.'],['Ariete de escudo','Golpea con el escudo y aturde brevemente a enemigos normales.']),
 skill('paladinArc',8,17,11,120,'offense','◠',['Солнечная дуга','Широкий взмах поражает врагов впереди.'],['Solar Arc','A broad sweep strikes enemies in front.'],['Arco solar','Un barrido amplio golpea a los enemigos de delante.']),
 skill('paladinCleanse',15,18,18,0,'support','✧',['Очищающий свет','Снимает отравление и замедление и немного лечит. Не снимает оглушение.'],['Cleansing Light','Removes poison and slow and heals slightly. Does not remove stun.'],['Luz purificadora','Elimina el veneno y la ralentización y sana un poco. No elimina el aturdimiento.']),
 skill('paladinSeal',18,21,21,0,'defense','⬡',['Печать стойкости','Поглощает часть входящего урона до исчерпания запаса.'],['Seal of Resolve','Absorbs damage until its capacity runs out.'],['Sello de firmeza','Absorbe daño hasta agotar su capacidad.']),
 skill('paladinLance',23,24,14,145,'offense','➤',['Копьё света','Луч поражает нескольких врагов в узкой полосе.'],['Radiant Lance','A ray hits several enemies along a narrow line.'],['Lanza radiante','Un rayo golpea a varios enemigos en una línea estrecha.']),
 skill('paladinOath',26,23,24,0,'defense','✦',['Клятва возмездия','Следующий полученный урон заряжает один усиленный ответный удар.'],['Oath of Retribution','The next damage taken empowers one retaliatory hit.'],['Juramento de represalia','El siguiente daño recibido potencia un golpe de respuesta.']),
 skill('paladinSanctuary',33,27,26,0,'support','✚',['Святилище','Четыре волны света лечат паладина, пока она стоит в освящённом круге.'],['Sanctuary','Four waves heal the paladin while she remains in the consecrated circle.'],['Santuario','Cuatro oleadas sanan a la paladina mientras permanece en el círculo consagrado.']),
 skill('paladinBell',36,29,18,105,'control','☼',['Колокол рассвета','Круговая волна наносит урон и замедляет обычных врагов.'],['Dawn Bell','A circular wave damages and slows ordinary enemies.'],['Campana del alba','Una onda circular daña y ralentiza a enemigos normales.']),
 skill('paladinBeacon',38,12,36,0,'support','✺',['Маяк света','Восстанавливает часть максимальных ОМ.'],['Beacon','Restores a portion of maximum MP.'],['Faro','Restaura parte de los PM máximos.']),
 skill('paladinVerdict',40,36,23,165,'offense','✦',['Вердикт рассвета','Три световых удара по фронту: два взмаха и тяжёлый завершающий удар.'],['Dawn Verdict','Three holy strikes ahead: two sweeps and a heavy finisher.'],['Veredicto del alba','Tres golpes sagrados al frente: dos barridos y un remate fuerte.']),
];
const trait=(key,level,index,ru,en,es)=>({key,level,index,ru,en,es});
export const PALADIN_PASSIVE_TRAITS=[
 trait('shieldTraining',4,15,['Мастерство щита','+4% урона третьего обычного удара за ранг.'],['Shield Training','+4% damage on the third basic hit per rank.'],['Dominio del escudo','+4% de daño en el tercer golpe normal por rango.']),
 trait('bulwark',9,16,['Оплот','−2% получаемого физического урона за ранг.'],['Bulwark','−2% incoming physical damage per rank.'],['Baluarte','−2% de daño físico recibido por rango.']),
 trait('mercy',14,17,['Милосердие','Исцеление, Очищающий свет и Святилище лечат на 3% больше за ранг.'],['Mercy','Heal, Cleansing Light and Sanctuary restore 3% more HP per rank.'],['Misericordia','Sanación, Luz purificadora y Santuario curan un 3% más por rango.']),
 trait('discipline',21,18,['Дисциплина','Защита веры и Печать стойкости стоят на 1 ОМ меньше за ранг.'],['Discipline','Faith Guard and Seal of Resolve cost 1 less MP per rank.'],['Disciplina','Guardia de fe y Sello de firmeza cuestan 1 PM menos por rango.']),
 trait('radiance',28,19,['Сияние','+2% урона от магических попаданий за ранг.'],['Radiance','+2% magic hit damage per rank.'],['Resplandor','+2% de daño de impactos mágicos por rango.']),
 trait('lastLight',35,20,['Последний свет','При угрозе падения до 30% ОЗ на 3 сек. снижает получаемый магический урон на 5% за ранг. Перезарядка 24 сек.'],['Last Light','When a magic hit would drop health to 30%, reduces magic damage taken for 3 sec. by 5% per rank. Cooldown: 24 sec.'],['Última luz','Si un golpe mágico dejaría la salud al 30%, reduce un 5% por rango el daño mágico recibido durante 3 s. Recarga: 24 s.']),
];
const byKey=Object.freeze(Object.fromEntries(PALADIN_PASSIVE_TRAITS.map(p=>[p.key,p])));
export const paladinPassiveId=key=>'passive_paladin_'+key;
export function paladinPassiveRank(hero,key){
 const trait=byKey[key];
 return hero?.classId==='paladin'&&trait&&hero.level>=trait.level?Math.min(5,Math.max(0,Math.floor(Number(hero.learnedSkills?.[paladinPassiveId(key)])||0))):0;
}
export function paladinSkillValues(skill,hero){
 return {mana:Math.max(1,skill.mana-(['paladin_1','paladin_8'].includes(skill.id)?paladinPassiveRank(hero,'discipline'):0)),cooldown:skill.cooldown};
}
export const PALADIN_SKILL_RANGES=Object.freeze({paladinRam:110,paladinArc:126,paladinLance:190,paladinVerdict:136});
export const PALADIN_CAST_DURATIONS=Object.freeze({paladin_14:1050});
export function paladinRankValues(rank){
 const r=Math.max(1,Math.min(5,rank));
 return {ramMs:450+r*75,cleanseHp:3+r*2,sealHp:8+r*3,sealMs:4500+r*500,oathDamage:10+r*6,sanctuaryHp:2+r,sanctuaryRadius:96,bellSlowMs:950+r*250,beaconMp:8+r*3};
}
