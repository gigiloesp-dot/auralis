import {skillDamageTick} from '../combat/heroAttackRange.js';
import {skillDamagePercent} from '../combat/skillDamage.js';
import {CANNONEER_AREAS,CANNONEER_SKILL_RANGES,CANNONEER_RELEASE,cannoneerRankValues,cannoneerPassiveRank} from '../skills/cannoneerExpansion.js';
import {MAGE_AREAS,MAGE_SKILL_RELEASE,MAGE_SKILL_RANGES,mageRankValues,magePassiveRank} from '../skills/mageExpansion.js';
import {paladinRankValues,paladinPassiveRank,PALADIN_SKILL_RANGES} from '../skills/paladinExpansion.js';
import {warriorRankValues,WARRIOR_SKILL_RANGES} from '../skills/warriorExpansion.js';
import {assassinRankValues,ASSASSIN_SKILL_RANGES} from '../skills/assassinExpansion.js';
import {archerRankValues} from '../skills/archerExpansion.js';
// Values describe the actual rank effects; class-specific protection is not shared.
const TEXT={
 ru:{damage:'От полной физической атаки',magicDamage:'От полной магической атаки',duration:'Длительность',seconds:'сек.',heal:'Восстановление HP',guard:'Снижение входящего урона',evade:'Шанс уклонения',rage:'Бонус урона',focus:'Обычные атаки без промахов; критический шанс +20%',rank:'Параметры ранга',blocks:'Блоков',absorb:'Щит от максимального HP',aura:'Лечение в секунду от максимального HP',trap:'Ловушка ожидает цель до 12 секунд',pulses:'Волны',delay:'Задержка'},
 en:{damage:'Of total physical attack',magicDamage:'Of total magic attack',duration:'Duration',seconds:'sec.',heal:'HP restored',guard:'Incoming damage reduction',evade:'Dodge chance',rage:'Damage bonus',focus:'Ordinary attacks cannot miss; critical chance +20%',rank:'Rank parameters',blocks:'Blocked hits',absorb:'Shield from maximum HP',aura:'Maximum HP healed per second',trap:'Trap waits for a target for up to 12 seconds',pulses:'Waves',delay:'Delay'},
 es:{damage:'Del ataque físico total',magicDamage:'Del ataque mágico total',duration:'Duración',seconds:'seg.',heal:'HP recuperados',guard:'Reducción de daño recibido',evade:'Probabilidad de esquivar',rage:'Bonificación de daño',focus:'Los ataques normales no fallan; probabilidad de crítico +20%',rank:'Parámetros de rango',blocks:'Golpes bloqueados',absorb:'Escudo del HP máximo',aura:'HP máximo recuperado por segundo',trap:'La trampa espera un objetivo hasta 12 segundos',pulses:'Oleadas',delay:'Retraso'}
};
export function skillDescription(skill,rank,effect,language='ru'){
 const t=TEXT[language]||TEXT.ru,r=Math.max(1,Math.min(5,rank)),classId=skill.id.split('_')[0],power=skillDamagePercent(skill,r);let line;
 if(skill.expansionFamily==='cannoneer'){
  const v=cannoneerRankValues(r),trio=(ru,en,es)=>({ru,en,es}[language]||ru);
  const timed=(line,ms)=>line+' · '+t.duration+': '+Number((ms/1000).toFixed(2))+' '+t.seconds;
  const pct=n=>Math.round(n*100)+'%';
  const values={
   cannonSteamStep:timed(t.evade+': '+pct(v.steamEvade),v.steamMs),
   cannonCinders:timed(trio('Доп. шанс промаха врагов','Additional enemy miss chance','Fallo adicional del enemigo')+': '+pct(v.cinderMiss),v.cindersMs),
   cannonBeacon:timed(t.rage+': +'+pct(v.beaconBonus),v.beaconMs),
   cannonAnchor:timed(trio('Снижение скорости врагов','Enemy speed reduction','Reducción de velocidad enemiga')+': '+pct(1-v.anchorSlow),v.anchorMs),
   cannonOverheat:timed(trio('Темп автоатак','Basic attack speed','Velocidad de ataques normales')+': +'+pct(v.overheatBonus),v.overheatMs),
   cannonPatch:timed(t.absorb+': '+pct(v.patchHp),v.patchMs),
   cannonHeart:t.damage+': '+power+'% · '+t.delay+': '+CANNONEER_RELEASE.heart/1000+' '+t.seconds,
  };
  if(values[effect])return t.rank+' '+r+': '+values[effect];
 }
 if(skill.expansionFamily==='mage'){
  const v=mageRankValues(r),trio=(ru,en,es)=>({ru,en,es}[language]||ru),s=t.seconds;
  const utility={
   mageIceStep:t.guard+': '+v.stepReduction+'% · '+t.duration+': '+v.stepMs/1000+' '+s,
   mageMirror:t.absorb+': '+v.mirrorHp+'% · '+t.duration+': '+v.mirrorMs/1000+' '+s,
   mageRenewal:trio('Возврат максимальных ОМ','Maximum MP restored','PM máximos recuperados')+': '+v.renewalMp+'%',
   mageAurora:t.rage+': +'+v.auroraBonus+'% · '+t.duration+': '+v.auroraMs/1000+' '+s,
  };
  if(utility[effect])return t.rank+' '+r+': '+utility[effect];
 }
 if(skill.expansionFamily==='paladin'){
  const v=paladinRankValues(r),trio=(ru,en,es)=>({ru,en,es}[language]||ru),s=t.seconds;
  const utility={
   paladinCleanse:t.heal+': '+v.cleanseHp+'%',
   paladinSeal:t.absorb+': '+v.sealHp+'% · '+t.duration+': '+v.sealMs/1000+' '+s,
   paladinOath:trio('Бонус ответного удара','Retaliatory hit bonus','Bonificación del golpe de respuesta')+': +'+v.oathDamage+'%',
   paladinSanctuary:t.pulses+': 4 × '+v.sanctuaryHp+'% HP',
   paladinBeacon:trio('Возврат максимальных ОМ','Maximum MP restored','PM máximos recuperados')+': '+v.beaconMp+'%',
  };
  if(utility[effect])return t.rank+' '+r+': '+utility[effect];
 }
 if(skill.expansionFamily==='warrior'){
  const v=warriorRankValues(r),take=(ru,en,es)=>({ru,en,es}[language]||ru),s=t.seconds;
  const timed=(amount,seconds)=>amount+' · '+t.duration+': '+Number(seconds.toFixed(2))+' '+s;
  const utility={
   warriorIntercept:timed(t.guard+': '+v.interceptReduction+'%',v.interceptSeconds),
   warriorRhythm:timed(take('Темп автоатак','Basic attack speed','Velocidad de ataques normales')+': +'+v.rhythmBonus+'%',v.rhythmSeconds),
   warriorSecondWind:take('Возврат максимальных ОМ','Maximum MP restored','PM máximos recuperados')+': '+v.secondWind+'%',
  };
  if(utility[effect])return t.rank+' '+r+': '+utility[effect];
 }
 if(skill.expansionFamily==='assassin'&&effect==='smokeScreen'){const v=assassinRankValues(r);line=`${t.guard}: ${v.smokeReduction}% · ${t.duration}: ${Number(v.smokeSeconds.toFixed(1))} ${t.seconds}`;}
 else if(skill.expansionFamily==='assassin'&&effect==='hunterFocus'){const v=assassinRankValues(r),crit={ru:'Шанс критического удара',en:'Critical-hit chance',es:'Probabilidad de golpe crítico'};line=`${crit[language]||crit.ru}: +${v.focusCrit}% · ${t.duration}: ${v.focusSeconds} ${t.seconds}`;}
 else if(skill.expansion&&effect==='veil')line=`${t.guard}: ${archerRankValues(r).wardReduction}% · ${t.duration}: 5 ${t.seconds}`;
 else if(effect==='heal')line=`${t.heal}: ${20+4*r}%`;
 else if(effect==='guard'){
  const reduction={warrior:45,paladin:65,cannoneer:35,mage:45}[classId]||45;line=`${t.guard}: ${reduction}%`;
  if(classId==='paladin')line+=` · ${t.blocks}: ${1+Math.floor(r/2)}`;
  if(classId==='mage')line+=` · ${t.absorb}: ${20+5*r}%`;
 }else if(effect==='aura')line=`${t.guard}: 45% · ${t.aura}: ${Number((.5+r*.3).toFixed(1))}%`;
 else if(effect==='evade')line=`${t.evade}: 65%`;
 else if(effect==='rage')line=`${t.rage}: +35%`;
 else if(effect==='focus')line=t.focus;
 else line=`${classId==='mage'?t.magicDamage:t.damage}: ${power}%`;
 if(effect==='root')line+=` · ${t.trap}`;
 if(effect==='area'&&classId==='warrior')line+=` · ${t.pulses}: 3 × 45%`;
 if(effect==='area'&&classId==='archer')line+=` · ${t.pulses}: 4 × 35%`;
 if(effect==='charged')line+=` × 130% · ${t.delay}: 1 ${t.seconds}`;
 if(effect==='meteor')line+=` · ${t.delay}: 0.9 ${t.seconds}`;
 const duration=['guard','aura','evade','rage','focus','root','slow','poison','burn'].includes(effect)?` · ${t.duration}: ${3+r} ${t.seconds}`:'';
 return `${t.rank} ${r}: ${line}${duration}`;
}

// Additional figures come from the existing MonsterSystem/classEffects rules;
// this presentation helper does not change a cast or any combat parameter.
const DETAILS={
 ru:{radius:'Радиус',units:'ед.',periodic:'Периодический урон в секунду',speed:'Снижение скорости',armor:'Снижение физической защиты цели',counter:'Ответный урон',nearbySlow:'Замедление ближайших врагов',auraDamage:'Урон ауры в секунду',heal:'Восстановление HP',critical:'Гарантированный критический удар',execute:'Двойной множитель урона, если HP цели ниже 35%',poisonFinish:'Оставшийся урон яда наносится сразу',targets:'Максимум целей',range:'Дальность выбора цели',powder:'Взрыв: 25% урона по соседним врагам',stun:'Оглушение',push:'Отбрасывание',behind:'Перемещение за спину цели',after:'После',s:'сек.',ms:'мс',wave:'Интервал волн'},
 en:{radius:'Radius',units:'units',periodic:'Periodic damage per second',speed:'Movement speed reduction',armor:'Target physical defense reduction',counter:'Retaliation damage',nearbySlow:'Nearby enemies slowed',auraDamage:'Aura damage per second',heal:'HP restored',critical:'Guaranteed critical hit',execute:'Double damage multiplier below 35% target HP',poisonFinish:'Remaining poison damage is dealt immediately',targets:'Maximum targets',range:'Targeting range',powder:'Blast: 25% damage to nearby enemies',stun:'Stun',push:'Knockback',behind:'Move behind the target',after:'After',s:'sec.',ms:'ms',wave:'Wave interval'},
 es:{radius:'Radio',units:'unidades',periodic:'Daño periódico por segundo',speed:'Reducción de velocidad',armor:'Reducción de defensa física del objetivo',counter:'Daño de represalia',nearbySlow:'Enemigos cercanos ralentizados',auraDamage:'Daño de aura por segundo',heal:'HP recuperados',critical:'Golpe crítico garantizado',execute:'Multiplicador doble con menos del 35% de HP del objetivo',poisonFinish:'El daño de veneno restante se aplica de inmediato',targets:'Objetivos máximos',range:'Alcance de selección',powder:'Explosión: 25% de daño a enemigos cercanos',stun:'Aturdimiento',push:'Empuje',behind:'Desplazamiento detrás del objetivo',after:'Tras',s:'seg.',ms:'ms',wave:'Intervalo de oleadas'}
};
export function skillAdditionalDetails(skill,rank,hero,language='ru'){
 const t=DETAILS[language]||DETAILS.ru,r=Math.max(1,Math.min(5,rank)),classId=skill.id.split('_')[0],index=skill.index,lines=[];
 const radius=n=>`${t.radius}: ${n} ${t.units}`;
 if(skill.expansionFamily==='cannoneer'){
  const v=cannoneerRankValues(r),trio=(ru,en,es)=>({ru,en,es}[language]||ru);
  const reach=()=>t.range+': '+CANNONEER_SKILL_RANGES[skill.effect]+' '+t.units;
  const ordinary=trio('Контроль действует только на обычных врагов.','Control affects ordinary enemies only.','El control solo afecta a enemigos normales.');
  const values={
   cannonRicochet:[reach(),t.targets+': 2 · 100 / 62% · '+radius(CANNONEER_AREAS.ricochet)],
   cannonSteamStep:[trio('Максимальный шаг','Maximum sidestep','Paso lateral máximo')+': '+v.steamDistance+' '+t.units],
   cannonCinders:[radius(CANNONEER_AREAS.cinders),ordinary],
   cannonBeacon:[reach(),trio('Эхо залпа','Volley Echo','Eco de la salva')+': +'+2*cannoneerPassiveRank(hero,'echo')+'%'],
   cannonAnchor:[radius(CANNONEER_AREAS.anchor),ordinary],
   cannonThunder:[reach(),ordinary],
   cannonOverheat:[],
   cannonPatch:[],
   cannonForgeWave:[reach(),t.speed+': 55% · '+v.waveSlowMs/1000+' '+t.s,ordinary],
   cannonHeart:[reach(),radius(CANNONEER_AREAS.heart)],
  };
  return values[skill.effect]||[];
 }
 if(skill.expansionFamily==='mage'){
  const v=mageRankValues(r),trio=(ru,en,es)=>({ru,en,es}[language]||ru);
  const reach=()=>t.range+': '+MAGE_SKILL_RANGES[skill.effect]+' '+t.units;
  const ordinary=trio('Замедляет только обычных врагов.','Slows ordinary enemies only.','Solo ralentiza a los enemigos normales.');
  const values={
   magePrism:[reach(),t.targets+': 4'],
   mageIceStep:[radius(MAGE_AREAS.step),t.speed+': 55% · '+v.frostSlowMs/1000+' '+t.s,ordinary],
   mageRune:[reach(),radius(MAGE_AREAS.rune),t.after+' '+(MAGE_SKILL_RELEASE.runeBlast-MAGE_SKILL_RELEASE.rune)/1000+' '+t.s],
   mageMirror:[trio('Поглощает не более половины каждого удара.','Absorbs no more than half of each hit.','Absorbe como máximo la mitad de cada impacto.'),trio('Текущий запас','Current capacity','Capacidad actual')+': '+Math.max(1,Math.round((hero?.maxHp||0)*(v.mirrorHp+magePassiveRank(hero,'refraction'))/100))+' HP'],
   mageChain:[reach(),t.targets+': 3 · 100 / 67 / 47%',trio('Расстояние между целями','Jump distance','Distancia del salto')+': '+MAGE_AREAS.chainHop+' '+t.units],
   mageVortex:[reach(),radius(MAGE_AREAS.vortex),t.wave+': 400 '+t.ms+' · 32 / 32 / 50%'],
   mageRenewal:[trio('Восстанавливает','Restores','Recupera')+': '+Math.round((hero?.maxMp||0)*(v.renewalMp+magePassiveRank(hero,'reservoir'))/100)+' MP'],
   mageGravity:[reach(),radius(MAGE_AREAS.gravity),t.speed+': 55% · '+v.gravitySlowMs/1000+' '+t.s,ordinary],
   mageAurora:[],
   mageEclipse:[reach(),radius(MAGE_AREAS.eclipse),t.targets+': 6'],
  };
  return values[skill.effect]||[];
 }
 if(skill.expansionFamily==='paladin'){
  const v=paladinRankValues(r),trio=(ru,en,es)=>({ru,en,es}[language]||ru),range=PALADIN_SKILL_RANGES[skill.effect], reach=n=>t.range+': '+n+' '+t.units;
  const values={
   paladinRam:[reach(range),t.stun+': '+v.ramMs+' '+t.ms],
   paladinArc:[reach(range),t.targets+': 5'],
   paladinCleanse:[t.heal+': '+Math.round(hero.maxHp*v.cleanseHp/100*(1+.03*paladinPassiveRank(hero,'mercy')))+' HP'],
   paladinOath:[trio('5 сек. для получения урона; затем 5 сек. для ответного удара.','5 sec. to take damage; then 5 sec. to land the retaliatory hit.','5 s para recibir daño; luego 5 s para dar el golpe de respuesta.')],
   paladinLance:[reach(range),t.targets+': 4'],
   paladinSanctuary:[radius(v.sanctuaryRadius),t.wave+': 1 '+t.s],
   paladinBell:[radius(118),t.targets+': 5',t.speed+': 55% · '+v.bellSlowMs/1000+' '+t.s],
   paladinVerdict:[reach(range),t.targets+': 5',trio('Удары','Strikes','Golpes')+': 34 / 34 / 62%'],
  };
  return values[skill.effect]||[];
 }
 if(skill.expansionFamily==='warrior'){
  const v=warriorRankValues(r),trio=(ru,en,es)=>({ru,en,es}[language]||ru),range=WARRIOR_SKILL_RANGES[skill.effect],u=t.units;
  const reach=n=>t.range+': '+n+' '+u;
  const move=n=>trio('Максимальный рывок','Maximum dash','Embestida máxima')+': '+n+' '+u;
  const ordinary=trio('Контроль действует только на обычных врагов.','Control affects ordinary enemies only.','El control solo afecta a enemigos normales.');
  const values={
   warriorLunge:[reach(range),move(v.lungeTravel)],
   warriorSweepLow:[reach(range),t.speed+': 55% · '+Number(v.slowSeconds.toFixed(2))+' '+t.s,ordinary],
   warriorInterrupt:[reach(range),ordinary],
   warriorEarthSplit:[trio('Длина разлома','Fissure length','Longitud de la fisura')+': '+range+' '+u+' · '+trio('Ширина','Width','Anchura')+': 52 '+u,t.targets+': 4'],
   warriorIntercept:[trio('Один физический удар в секторе 120° перед персонажем.','One frontal physical hit in a 120° arc.','Un golpe físico frontal en un arco de 120°.')],
   warriorRhythm:[],
   warriorWide:[reach(range),t.targets+': 5'],
   warriorSecondWind:[],
   warriorBreakthrough:[move(v.breakthroughTravel),t.targets+': 4'],
   warriorStorm:[reach(range),t.targets+': 5',trio('Удары','Strikes','Golpes')+': 35 / 35 / 60%'],
  };
  return values[skill.effect]||[];
 }
 if(skill.expansionFamily==='assassin'){
  const v=assassinRankValues(r),power=skillDamagePercent(skill,r),trio=(ru,en,es)=>({ru,en,es}[language]||ru),range=ASSASSIN_SKILL_RANGES[skill.effect];
  const values={
   duskCut:[`${t.speed}: 55% · ${v.slowSeconds} ${t.s}`],
   smokeScreen:[],
   bladeRing:[`${t.targets}: 4 · ${radius(range)}`],
   shadowSeal:[`${trio('Урон по отмеченной цели','Damage against the marked enemy','Daño contra el objetivo marcado')}: +${v.sealBonus}% · ${v.sealSeconds} ${t.s}`],
   quickCuts:[`${trio('Удары','Strikes','Golpes')}: 55 / 48 / 42% · ${t.wave}: 160 ${t.ms}`],
   hunterFocus:[],
   fadeCut:[`${trio('Рывок от цели','Retreat distance','Distancia de retroceso')}: ${v.retreat} ${t.units}`],
   venomEcho:[`${t.targets}: 3 · ${radius(82)}`,`${t.periodic}: ${hero ? skillDamageTick(hero, power/100*v.poisonFactor) : Number((power*v.poisonFactor).toFixed(1)) + '%'} · ${v.poisonSeconds} ${t.s}`],
   sealBreak:[`${trio('При снятии печати','On consuming the seal','Al consumir el sello')}: +${v.ruptureBonus}%`],
   eclipseDance:[`${trio('Волны','Pulses','Oleadas')}: 3 × 48% · ${t.targets}: 5 · ${radius(range)} · 380 ${t.ms}`],
  };
  return [...(values[skill.effect]||[]),...(['bladeRing','eclipseDance'].includes(skill.effect)||!range?[]:[`${t.range}: ${range} ${t.units}`])];
 }
 if(skill.expansion){
  const v=archerRankValues(r),fmt=n=>Math.round(n*100),lang=language;
  const trio=(ru,en,es)=>({ru,en,es}[lang]||ru);
  const values={
   pierce:[`${t.targets}: 3 · 100 / 70 / 48%`],
   venomArrow:[`${t.periodic}: ${fmt(v.poisonPerTick)}% · ${v.poisonSeconds} ${t.s}`],
   retreatShot:[trio('Шаг от цели','Step away from target','Retroceso desde el objetivo')+`: ${v.retreat} ${t.units}`],
   huntMark:[trio('Урон по отмеченной цели','Damage against the marked enemy','Daño contra el objetivo marcado')+`: +${v.markBonus}% · ${v.markSeconds} ${t.s}`],
   ricochet:[`${t.targets}: 3 · 100 / 64 / 42% · ${radius(108)}`],
   frostBurst:[`${radius(85)} · ${t.nearbySlow}: ${v.slowSeconds} ${t.s}`,trio('Урон по соседним врагам: 38%','Damage to nearby enemies: 38%','Daño a enemigos cercanos: 38%')],
   veil:[],
   finishingArrow:[trio('Бонус ниже 30% ОЗ','Bonus below 30% HP','Bonificación con menos del 30% de HP')+`: +${v.finishBonus}%`],
   bindCircle:[`${radius(110)} · ${trio('Подтягивает максимум на','Pull distance up to','Atracción de hasta')} ${v.pull} ${t.units}`],
   emberField:[`${radius(104)} · ${t.wave}: 1 ${t.s} · 3 × 40%`],
  };
  return values[skill.effect]||[];
 }

 if(index===0&&classId==='warrior')lines.push(`${t.armor}: 50% · ${3+r} ${t.s}`);
 if(index===1&&classId==='warrior')lines.push(`${t.counter}: ${r*2+Math.max(1,Math.round((hero.stats?.endurance||5)*.2))} · ${radius(80)}`);
 if(index===1&&classId==='mage')lines.push(`${t.nearbySlow}: 55% · 1.5 ${t.s} · ${radius(100)}`);
 if(index===1&&classId==='cannoneer')lines.push(`${t.nearbySlow}: 55% · ${Number((.7+r*.1).toFixed(1))} ${t.s} · ${radius(80)}`);
 if(index===3&&classId==='paladin')lines.push(`${t.auraDamage}: ${Math.max(1,Math.round((hero.stats?.intelligence||5)*.3+r*2))} · ${radius(110)}`);
 if(index===2&&classId==='paladin')lines.push(`${t.heal}: ${Math.round(hero.maxHp*(.2+r*.04)*(1+.03*paladinPassiveRank(hero,'mercy')))} HP`);
 if((classId==='mage'&&index===0)||(classId==='assassin'&&index===2))lines.push(`${t.periodic}: ${Math.max(2,r*3)} · ${3+r} ${t.s}`);
 if(classId==='mage'&&index===2)lines.push(`${t.speed}: 55%`);
 if(classId==='archer'&&index===1)lines.push(radius(45));
 if(classId==='archer'&&index===2)lines.push(`${t.targets}: 3`);
 if((classId==='archer'&&index===0)||(classId==='assassin'&&index===0)||(['warrior','assassin'].includes(classId)&&index===4))lines.push(t.critical);
 if(['warrior','assassin'].includes(classId)&&index===4)lines.push(t.execute);
 if(classId==='assassin'&&index===4)lines.push(t.poisonFinish);
 if(classId==='assassin'&&index===0)lines.push(`${t.behind}: 35 ${t.units}`);
 if(classId==='assassin'&&index===3)lines.push(`${t.range}: 240 ${t.units}`);
 if(classId==='paladin'&&[0,4].includes(index))lines.push(`${t.heal}: ${r*(index===0?4:8)} HP`);
 if(classId==='cannoneer'&&index===3)lines.push(`${t.powder} · ${radius(55)}`);
 if(classId==='cannoneer'&&index===0)lines.push(`${radius(65)} · ${t.push}: 60 ${t.units}`);
 if(classId==='warrior'&&index===2)lines.push(`${radius(125)} · ${t.wave}: 250 ${t.ms}`);
 if(classId==='archer'&&index===4)lines.push(`${radius(120)} · ${t.wave}: 350 ${t.ms}`);
 if((classId==='mage'&&index===3)||(classId==='paladin'&&index===4))lines.push(radius(110));
 if(classId==='mage'&&index===4)lines.push(`${radius(145)} · ${t.periodic}: ${r*4} · 3 ${t.s}`);
 if(classId==='cannoneer'&&index===4)lines.push(`${radius(165)} · ${t.stun}: 800 ${t.ms}`);
 return lines;
}

export function passiveRankDescription(key,r,language='ru',classId='archer'){
 if(classId==='mage'){
  const values={
   sparkcraft:[`+${2*r}% прямого магического урона`,`+${2*r}% direct magic damage`,`+${2*r}% de daño mágico directo`],
   insulation:[`−${2*r}% входящего магического урона`,`−${2*r}% incoming magic damage`,`−${2*r}% de daño mágico recibido`],
   economy:[`−${r} ОМ за новые активные навыки`,`−${r} MP for new active skills`,`−${r} PM para nuevas habilidades activas`],
   resonance:[`+${2*r}% магического урона по замедленным целям`,`+${2*r}% magic damage to slowed targets`,`+${2*r}% de daño mágico a objetivos ralentizados`],
   reservoir:[`+${r}% максимальных ОМ к Обновлению`,`+${r}% maximum MP restored by Renewal`,`+${r}% de PM máximos recuperados por Renovación`],
   refraction:[`+${r}% максимальных ОЗ к запасу Зеркальной сферы`,`+${r}% maximum HP added to Mirror Sphere capacity`,`+${r}% de PS máximos añadidos a Esfera de espejo`],
  };
  return values[key]?.[language==='en'?1:language==='es'?2:0]||'';
 }
 if(classId==='paladin'){
  const values={
   shieldTraining:[`+${4*r}% к третьему автоудару`,`+${4*r}% to the third basic hit`,`+${4*r}% al tercer golpe normal`],
   bulwark:[`−${2*r}% входящего физического урона`,`−${2*r}% incoming physical damage`,`−${2*r}% de daño físico recibido`],
   mercy:[`+${3*r}% к трём лечащим навыкам`,`+${3*r}% from the three healing skills`,`+${3*r}% de curación de las tres habilidades`],
   discipline:[`−${r} ОМ за Защиту веры и Печать стойкости`,`−${r} MP for Faith Guard and Seal of Resolve`,`−${r} PM para Guardia de fe y Sello de firmeza`],
   radiance:[`+${2*r}% урона магическими попаданиями`,`+${2*r}% magic hit damage`,`+${2*r}% de daño de impactos mágicos`],
   lastLight:[`−${5*r}% магического урона · 3 сек. · перезарядка 24 сек.`,`−${5*r}% magic damage · 3 sec. · 24 sec. cooldown`,`−${5*r}% de daño mágico · 3 s · 24 s de recarga`],
  };
  return values[key]?.[language==='en'?1:language==='es'?2:0]||'';
 }
 if(classId==='warrior'){
  const values={
   steadyGrip:[`+${4*r}% к третьему автоудару`,`+${4*r}% to the third basic hit`,`+${4*r}% al tercer golpe normal`],
   firmStance:[`−${2*r}% входящего физического урона`,`−${2*r}% incoming physical damage`,`−${2*r}% de daño físico recibido`],
   exactAnswer:[`+${5*r}% к следующему удару за 5 сек. после Перехвата`,`+${5*r}% to the next hit within 5 sec. of intercepting`,`+${5*r}% al siguiente golpe en 5 s tras interceptar`],
   veteran:[`−${r} ОМ к расходу Стойкости и Перехвата`,`−${r} MP cost for Tenacity and Intercept`,`−${r} PM al coste de Tenacidad e Interceptar`],
   breach:[`+${2*r}% урона по цели с ослабленной бронёй`,`+${2*r}% damage against broken armor`,`+${2*r}% de daño contra armadura debilitada`],
   lastStand:[`−${5*r}% входящего урона · 3 сек. · перезарядка 24 сек.`,`−${5*r}% incoming damage · 3 sec. · 24 sec. cooldown`,`−${5*r}% de daño recibido · 3 s · 24 s de recarga`],
  };
  return values[key]?.[language==='en'?1:language==='es'?2:0]||'';
 }
 if(classId==='assassin'){
  const l={
   guard:[`+${r} физ. и маг. защиты`,`+${r} physical and magic defense`,`+${r} a las defensas física y mágica`],
   style:[`+${r} п. п. шанса крита`,`+${r} pp critical-hit chance`,`+${r} p. p. de probabilidad de crítico`],
   reserve:[`−${r} ОМ за новый навык`,`−${r} MP per new skill`,`−${r} PM por habilidad nueva`],
   ambush:[`+${r*2}% урона новыми навыками ниже 35% ОЗ`,`+${r*2}% new-skill damage below 35% HP`,`+${r*2}% de daño de habilidades nuevas por debajo del 35% de salud`],
   recovery:[`+${r} ОМ за добивание новым навыком`,`+${r} MP for a direct finishing hit with a new skill`,`+${r} PM por baja directa con una habilidad nueva`],
   rhythm:[`−${r*.5} сек. перезарядки новых навыков`,`−${r*.5} sec. new-skill cooldown`,`−${r*.5} s de recarga de las habilidades nuevas`],
  };
  return l[key]?.[language==='en'?1:language==='es'?2:0]||'';
 }
 const l={
  guard:[`+${r} физ. и маг. защиты`,`+${r} physical and magic defense`,`+${r} a las defensas física y mágica`],
  style:[`+${r} п. п. шанса крита стоя`,`+${r} pp critical chance while stationary`,`+${r} p. p. de crítico al estar quieta`],
  quiver:[`−${r} ОМ за новый навык`,`−${r} MP per new skill`,`−${r} PM por habilidad nueva`],
  distance:[`+${r*3}% урона при дальнем попадании`,`+${r*3}% damage on long-range hits`,`+${r*3}% de daño en impactos lejanos`],
  breath:[`+${r} ОМ за прямое добивание`,`+${r} MP for a direct finishing hit`,`+${r} PM por un golpe final directo`],
  rhythm:[`−${r*.5} сек. перезарядки новых навыков`,`−${r*.5} sec. new-skill cooldown`,`−${r*.5} s de recarga de habilidades nuevas`],
 };
 return l[key]?.[language==='en'?1:language==='es'?2:0]||'';
}
