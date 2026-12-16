const skill=(effect,level,mana,cooldown,power,branch,icon,ru,en,es)=>({effect,level,mana,cooldown,power,branch,icon,ru,en,es});
export const CANNONEER_EXPANSION=[
 skill('cannonRicochet',3,13,9,132,'offense','◇',['Медный рикошет','Магический заряд поражает первую цель и отскакивает к ближайшему врагу.'],['Copper Ricochet','A magic charge hits the first target and ricochets to a nearby enemy.'],['Rebote de cobre','Una carga mágica golpea al primer objetivo y rebota hacia un enemigo cercano.']),
 skill('cannonSteamStep',7,16,15,0,'control','➤',['Паровой шаг','Приставной шаг вбок с кратким уклонением. Не проходит сквозь препятствия.'],['Steam Step','Sidestep with brief evasion. Cannot pass through obstacles.'],['Paso de vapor','Paso lateral con evasión breve. No atraviesa obstáculos.']),
 skill('cannonCinders',10,18,18,0,'control','☁',['Сажевый заслон','Оставляет облако сажи, снижающее точность обычных врагов.'],['Cinder Screen','Leaves an ash cloud that reduces ordinary enemies’ accuracy.'],['Pantalla de hollín','Deja una nube de hollín que reduce la precisión de los enemigos normales.']),
 skill('cannonBeacon',15,18,15,0,'support','◎',['Медный маяк','Помечает врага: следующая наносящая урон активная способность по нему сильнее.'],['Copper Beacon','Marks an enemy: the next damaging active skill against it is stronger.'],['Baliza de cobre','Marca al enemigo: la próxima habilidad activa que le haga daño es más potente.']),
 skill('cannonAnchor',18,20,20,0,'control','⌑',['Якорь горна','Создаёт зону, замедляющую обычных врагов. Внутри труднее сбить канонира.'],['Forge Anchor','Creates a zone that slows ordinary enemies and improves the cannoneer’s control resistance inside.'],['Ancla de la forja','Crea una zona que ralentiza a los enemigos normales y dentro mejora la resistencia del artillero al control.']),
 skill('cannonThunder',23,23,17,125,'control','ϟ',['Грозовой затвор','Короткая волна прерывает подготовку атаки обычного врага. Боссам только наносит урон.'],['Thunder Gate','A short wave interrupts ordinary enemy windups. Deals only damage to bosses.'],['Compuerta de trueno','Una onda corta interrumpe la preparación de ataques normales. Solo inflige daño a los jefes.']),
 skill('cannonOverheat',26,22,25,0,'support','♨',['Перегрев','Ненадолго ускоряет обычные выстрелы.'],['Overheat','Briefly speeds up basic shots.'],['Sobrecalentamiento','Acelera brevemente los disparos básicos.']),
 skill('cannonPatch',34,19,24,0,'defense','⬡',['Латка на ходу','Небольшой временный щит. Не восстанавливает здоровье.'],['Field Patch','Grants a small temporary shield. Does not restore health.'],['Parche en marcha','Otorga un pequeño escudo temporal. No recupera salud.']),
 skill('cannonForgeWave',37,30,20,160,'offense','✦',['Волна горна','Огненная полоса наносит урон и замедляет обычных врагов. Боссов не замедляет.'],['Forge Wave','A line of fire damages and slows ordinary enemies. Does not slow bosses.'],['Ola de la forja','Una línea de fuego daña y ralentiza a los enemigos normales. No ralentiza a los jefes.']),
 skill('cannonHeart',40,36,26,225,'offense','◉',['Сердце кузни','Собирает жар и выпускает один мощный импульс по выбранной области.'],['Heart of the Forge','Builds heat and releases one powerful pulse in the selected area.'],['Corazón de la forja','Acumula calor y libera un pulso potente en el área seleccionada.']),
];
const trait=(key,level,index,ru,en,es)=>({key,level,index,ru,en,es});
export const CANNONEER_PASSIVE_TRAITS=[
 trait('boots',6,15,['Стойкие сапоги','На 6% за ранг уменьшает замедление и смещение от вражеского контроля.'],['Steady Boots','Reduces enemy slowing and displacement by 6% per rank.'],['Botas firmes','Reduce la ralentización y el desplazamiento enemigos un 6% por rango.']),
 trait('sighting',11,16,['Пристрелка','На месте шанс промаха обычной атакой ниже на 1 п. п. за ранг.'],['Sighting In','Reduces basic miss chance while stationary by 1 percentage point per rank.'],['Puntería fija','Reduce el fallo de ataques básicos inmóviles en 1 punto porcentual por rango.']),
 trait('skin',17,17,['Медная кожа','На 3% за ранг уменьшает урон от периодических эффектов.'],['Copper Skin','Reduces damage from periodic effects by 3% per rank.'],['Piel de cobre','Reduce el daño periódico un 3% por rango.']),
 trait('echo',22,18,['Эхо залпа','По отмеченной цели следующая активная атака наносит ещё 2% урона за ранг.'],['Volley Echo','The next active attack against a marked target deals another 2% damage per rank.'],['Eco de la salva','El siguiente ataque activo contra un objetivo marcado causa un 2% más de daño por rango.']),
 trait('economy',29,19,['Экономная мастерская','На 1 ОМ за ранг снижает стоимость Брони механика и Латки на ходу.'],['Efficient Workshop','Mechanic Armor and Field Patch cost 1 less MP per rank.'],['Taller eficiente','Armadura de mecánico y Parche en marcha cuestan 1 PM menos por rango.']),
 trait('rivet',38,20,['Последняя заклёпка','На 30% ОЗ или ниже даёт щит: 3% ОЗ плюс 1% за ранг, не чаще раза в 35 секунд.'],['Last Rivet','At 30% HP or lower grants a shield for 3% maximum HP plus 1% per rank, once every 35 seconds.'],['Último remache','Al 30% de PS o menos otorga un escudo del 3% de PS máximos más 1% por rango, cada 35 segundos.']),
];
const traits=Object.freeze(Object.fromEntries(CANNONEER_PASSIVE_TRAITS.map(p=>[p.key,p])));
export const cannoneerPassiveId=key=>'passive_cannoneer_'+key;
export function cannoneerPassiveRank(hero,key){
 return hero?.classId==='cannoneer'&&traits[key]&&hero.level>=traits[key].level?Math.min(5,Math.max(0,Math.floor(Number(hero.learnedSkills?.[cannoneerPassiveId(key)])||0))):0;
}
export function cannoneerSkillValues(skill,hero){
 const discount=['cannoneer_1','cannoneer_12'].includes(skill.id)?cannoneerPassiveRank(hero,'economy'):0;
 return {mana:Math.max(1,skill.mana-discount),cooldown:skill.cooldown};
}
export const CANNONEER_CAST_DURATIONS=Object.freeze({cannoneer_0:1250,cannoneer_4:1150,cannoneer_14:1150});
export const CANNONEER_RELEASE=Object.freeze({standard:350,charged:1000,meteor:900,heart:840});
export const CANNONEER_SKILL_RANGES=Object.freeze({charged:290,cone:290,meteor:290,cannonRicochet:290,cannonBeacon:270,cannonThunder:210,cannonForgeWave:265,cannonHeart:260});
export const CANNONEER_AREAS=Object.freeze({charged:65,meteor:165,ricochet:116,cinders:96,anchor:95,thunderWidth:38,waveWidth:29,heart:138});
export function cannoneerRankValues(rank){
 const r=Math.max(1,Math.min(5,Number(rank)||1));
 return {steamDistance:51+7*r,steamMs:550+85*r,steamEvade:.18+.04*r,cindersMs:3800+400*r,cinderMiss:.12+.04*r,beaconMs:6800+500*r,beaconBonus:.12+.045*r,anchorMs:3900+400*r,anchorSlow:.87-r*.035,overheatMs:4700+420*r,overheatBonus:.10+.03*r,patchMs:4800+400*r,patchHp:.07+.025*r,waveSlowMs:700+200*r};
}
export function cannoneerMovementResistance(hero,now){
 if(hero?.classId!=='cannoneer')return 0;
 const a=hero.cannoneerAnchor,resistance=.06*cannoneerPassiveRank(hero,'boots');
 return resistance+(a?.until>now&&Math.hypot(hero.x-a.x,hero.y-a.y)<=CANNONEER_AREAS.anchor ? .32 : 0);
}
