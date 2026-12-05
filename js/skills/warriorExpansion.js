// Append to the five saved IDs; each unlock is level-gated, not prerequisite-gated.
const skill=(effect,level,mana,cooldown,power,branch,icon,ru,en,es)=>({effect,level,mana,cooldown,power,branch,icon,ru,en,es});
export const WARRIOR_EXPANSION=[
 skill('warriorLunge',3,13,9,135,'offense','➤',['Выпад','Сближается и бьёт одну цель. Не проходит сквозь препятствия.'],['Lunge','Closes the gap and strikes one target. Stops at obstacles.'],['Estocada','Acorta la distancia y golpea a un objetivo. Se detiene ante obstáculos.']),
 skill('warriorSweepLow',8,17,11,115,'control','⌁',['Подсечка','Низкий удар замедляет обычную цель.'],['Low Sweep','A low strike slows an ordinary target.'],['Barrido bajo','Un golpe bajo ralentiza a un objetivo normal.']),
 skill('warriorInterrupt',15,18,14,100,'control','✕',['Срыв замаха','Толчок плечом прерывает подготовку атаки обычного врага. Боссы защищены.'],['Interrupt','A shoulder check interrupts an ordinary enemy’s windup. Bosses are immune.'],['Interrupción','Un golpe de hombro interrumpe la preparación del ataque de un enemigo normal. Los jefes son inmunes.']),
 skill('warriorEarthSplit',18,24,14,150,'offense','⌇',['Раскол земли','Разлом поражает врагов в узкой полосе перед мечником.'],['Earth Split','A fissure hits enemies in a narrow line ahead.'],['Grieta terrestre','Una fisura golpea a los enemigos en una línea estrecha por delante.']),
 skill('warriorIntercept',23,20,16,0,'defense','⬡',['Перехват','На короткое время защищает от ближайшего физического удара спереди. Не требует цели.'],['Intercept','Briefly guards against the next frontal physical hit. No target needed.'],['Interceptar','Protege brevemente contra el siguiente golpe físico frontal. No requiere objetivo.']),
 skill('warriorRhythm',26,25,24,0,'support','≋',['Стальной ритм','Ненадолго ускоряет обычные атаки. Не требует цели.'],['Steel Rhythm','Temporarily speeds up basic attacks. No target needed.'],['Ritmo de acero','Acelera temporalmente los ataques normales. No requiere objetivo.']),
 skill('warriorWide',33,28,14,160,'offense','◠',['Размашистый удар','Широкий взмах поражает несколько врагов перед мечником.'],['Sweeping Strike','A broad swing hits multiple enemies in front.'],['Golpe de barrido','Un barrido amplio golpea a varios enemigos por delante.']),
 skill('warriorSecondWind',36,10,38,0,'support','✚',['Второе дыхание','Возвращает часть максимальных ОМ. Не требует цели.'],['Second Wind','Restores part of maximum MP. No target needed.'],['Segundo aliento','Restaura parte de los PM máximos. No requiere objetivo.']),
 skill('warriorBreakthrough',38,32,19,165,'control','➟',['Прорыв','Рывок по направлению взгляда и широкий удар в конце. Стены останавливают рывок.'],['Breakthrough','Dashes in the facing direction, ending with a sweeping strike. Walls stop the dash.'],['Ruptura','Embestida en la dirección de la mirada con un barrido final. Los muros detienen el avance.']),
 skill('warriorStorm',40,36,23,180,'offense','✦',['Стальная буря','Три удара по фронту: два перекрёстных взмаха и тяжёлый завершающий удар.'],['Steel Storm','Three strikes to the front: two crossing swings and a heavy finisher.'],['Tormenta de acero','Tres golpes frontales: dos tajos cruzados y un remate pesado.']),
];
const trait=(key,level,index,ru,en,es)=>({key,level,index,ru,en,es});
export const WARRIOR_PASSIVE_TRAITS=[
 trait('steadyGrip',4,15,['Ровный хват','Каждый ранг усиливает третий обычный удар серии на 4%.'],['Steady Grip','Each rank adds 4% to the third hit of a basic combo.'],['Agarre firme','Cada rango aumenta un 4% el tercer golpe de la cadena normal.']),
 trait('firmStance',9,16,['Крепкая стойка','Каждый ранг снижает получаемый физический урон на 2%.'],['Firm Stance','Each rank reduces incoming physical damage by 2%.'],['Postura firme','Cada rango reduce un 2% el daño físico recibido.']),
 trait('exactAnswer',14,17,['Точный ответ','После успешного «Перехвата» следующий удар за 5 сек. получает +5% урона за ранг.'],['Exact Answer','After a successful Intercept, the next hit within 5 sec. gains 5% damage per rank.'],['Respuesta certera','Tras interceptar un golpe, el siguiente impacto en 5 s inflige un 5% más de daño por rango.']),
 trait('veteran',21,18,['Ветеран','Каждый ранг снижает расход «Стойкости» и «Перехвата» на 1 ОМ.'],['Veteran','Each rank reduces Tenacity and Intercept costs by 1 MP.'],['Veterano','Cada rango reduce en 1 PM el coste de Tenacidad e Interceptar.']),
 trait('breach',28,19,['Пролом','Каждый ранг даёт +2% урона по цели с ослабленной бронёй.'],['Breach','Each rank adds 2% damage against enemies with broken armor.'],['Brecha','Cada rango aumenta un 2% el daño contra enemigos con armadura debilitada.']),
 trait('lastStand',35,20,['Последний рубеж','При угрозе падения до 30% ОЗ на 3 сек. снижает получаемый урон на 5% за ранг. Перезарядка 24 сек.'],['Last Stand','When a hit would drop health to 30%, reduces incoming damage for 3 sec. by 5% per rank. Cooldown: 24 sec.'],['Último bastión','Si un golpe dejaría la salud al 30%, reduce un 5% por rango el daño recibido durante 3 s. Recarga: 24 s.']),
];
const byKey=Object.freeze(Object.fromEntries(WARRIOR_PASSIVE_TRAITS.map(p=>[p.key,p])));
export const warriorPassiveId=key=>'passive_warrior_'+key;
export function warriorPassiveRank(hero,key){
 const trait=byKey[key];
 if(hero?.classId!=='warrior'||!trait||hero.level<trait.level)return 0;
 return Math.max(0,Math.min(5,Math.floor(Number(hero.learnedSkills?.[warriorPassiveId(key)])||0)));
}
export function warriorSkillValues(skill,hero){
 return {mana:Math.max(1,skill.mana-(['warrior_1','warrior_9'].includes(skill.id)?warriorPassiveRank(hero,'veteran'):0)),cooldown:skill.cooldown};
}
export const WARRIOR_SKILL_RANGES=Object.freeze({warriorLunge:184,warriorSweepLow:104,warriorInterrupt:94,warriorEarthSplit:172,warriorWide:118,warriorStorm:124});
export const WARRIOR_CAST_DURATIONS=Object.freeze({warrior_2:850,warrior_14:1050});
export const warriorRankValues=r=>({
 slowSeconds:1.5+r*.3,interceptSeconds:2.5+r*.2,interceptReduction:45+5*r,
 rhythmSeconds:4+r*.35,rhythmBonus:8+3*r,secondWind:10+2*r,lungeTravel:92+6*r,
 breakthroughTravel:96+8*r,
});
