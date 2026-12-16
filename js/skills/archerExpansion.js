// The first five Archer IDs are historical; this catalogue appends slots 5–14.
const row=(effect,level,mana,cooldown,power,branch,icon,ru,en,es)=>({effect,level,mana,cooldown,power,branch,icon,ru,en,es});
export const ARCHER_EXPANSION=[
 row('pierce',3,14,7,125,'offense','↠',['Сквозная стрела','Пробивает до трёх врагов на одной линии; каждый следующий получает меньше урона.'],['Throughshot','Pierces up to three enemies in a line, dealing less damage to each successive target.'],['Flecha penetrante','Atraviesa hasta tres enemigos en línea y causa menos daño a cada objetivo sucesivo.']),
 row('venomArrow',8,16,10,90,'control','☠',['Жало терновника','Отравляет цель. Яд наносит урон раз в секунду.'],['Briar Sting','Poisons the target and deals damage every second.'],['Aguijón de zarza','Envenena al objetivo y le inflige daño cada segundo.']),
 row('retreatShot',10,18,11,100,'control','↶',['Стрела отступления','Выстрел и рывок от цели. Стены и другие препятствия останавливают рывок.'],['Falling Step','Fires and steps back from the target. Walls and obstacles stop the retreat.'],['Paso atrás','Dispara y retrocede. Los muros y obstáculos detienen el retroceso.']),
 row('huntMark',15,19,14,70,'support','⊙',['Метка следопыта','Помечает цель: некоторое время лучница наносит ей больше урона.'],['Trail Mark','Marks an enemy, increasing the Archer’s damage against it for a short time.'],['Marca del rastro','Marca a un enemigo para aumentar durante un tiempo el daño que le inflige la arquera.']),
 row('ricochet',17,22,12,135,'offense','⌁',['Лесное эхо','После попадания стрела перескакивает ещё на двух ближайших врагов. Урон с каждым скачком падает.'],['Forest Echo','After hitting, bounces to up to two nearby enemies. Damage falls with each bounce.'],['Eco del bosque','Tras el impacto rebota hacia otros dos enemigos cercanos como máximo. Cada rebote hace menos daño.']),
 row('frostBurst',23,25,15,140,'control','❄',['Морозная кромка','При попадании разбивается и замедляет врагов вокруг цели.'],['Frostshard','Shatters on impact and slows enemies around the target.'],['Esquirla helada','Se rompe al impactar y ralentiza a los enemigos cercanos al objetivo.']),
 row('veil',26,24,17,0,'defense','◈',['Плащ ветра','Без цели. На 5 секунд готовит защиту, которая смягчает только следующий удар.'],['Wind Mantle','No target. Prepares a ward that softens the next hit only, within 5 seconds.'],['Manto de viento','Sin objetivo. Durante 5 segundos prepara una defensa que reduce solo el siguiente golpe.']),
 row('finishingArrow',34,29,17,145,'offense','◆',['Последний след','Наносит дополнительный урон, если при попадании у цели осталось менее 30% ОЗ.'],['Last Trace','Deals additional damage if the target is below 30% health when struck.'],['Último rastro','Inflige daño extra si al impactar al objetivo le queda menos del 30% de salud.']),
 row('bindCircle',37,32,20,115,'control','⟐',['Стяжка лозы','Стягивает обычных врагов к месту попадания. Боссов и мини-боссов не сдвигает.'],['Vine Draw','Pulls ordinary enemies toward the impact. Bosses and minibosses are not displaced.'],['Lazo de enredaderas','Atrae enemigos normales hacia el impacto. No desplaza a jefes ni minijefes.']),
 row('emberField',40,38,24,155,'offense','✹',['Зола и искры','Создаёт горящую область в точке прицеливания. Три волны с интервалом в секунду.'],['Ash and Sparks','Creates a burning area at the target location. Three pulses, one second apart.'],['Ceniza y chispas','Crea una zona ardiente donde apuntas. Tres oleadas separadas por un segundo.']),
];
const trait=(key,level,index,ru,en,es)=>({key,level,index,ru,en,es});
export const ARCHER_PASSIVE_TRAITS=[
 trait('guard',1,1,['Стойкость дозорной','Базовая физическая и магическая защита класса: 4 и 4. Ранги добавляют по 1 к обеим защитам.'],['Sentry’s Resolve','Base class physical and magic defenses are 4 and 4. Each rank adds 1 to both.'],['Temple de vigía','Las defensas física y mágica de clase son 4 y 4. Cada rango añade 1 a ambas.']),
 trait('style',4,3,['Меткость лучницы','Обычные выстрелы могут промахнуться (2%); штраф урона на ходу 20%. Каждый ранг добавляет 1 п. п. шанса крита стоя.'],['Archer Precision','Basic shots have a 2% miss chance and 20% moving damage penalty. Each rank adds 1 percentage point of crit chance while stationary.'],['Puntería de arquera','Los disparos básicos tienen un 2% de fallo y un 20% de penalización al moverse. Cada rango añade 1 punto porcentual de crítico al estar quieta.']),
 trait('quiver',8,15,['Лёгкий колчан','Каждый ранг уменьшает стоимость новых активных навыков лучницы на 1 ОМ.'],['Light Quiver','Each rank reduces the MP cost of the new Archer actives by 1.'],['Carcaj ligero','Cada rango reduce en 1 PM el coste de las nuevas habilidades activas.']),
 trait('distance',16,16,['Дальний дозор','Каждый ранг увеличивает урон прямых попаданий новыми навыками с расстояния от 220 ед. на 3%.'],['Distant Watch','Each rank adds 3% damage to direct hits with new skills from 220 units or farther.'],['Vigía lejana','Cada rango añade un 3% de daño directo a habilidades nuevas a 220 unidades o más.']),
 trait('breath',28,17,['Второе дыхание','Первое добивание прямым попаданием нового навыка за 4 секунды восстанавливает 1 ОМ за ранг.'],['Second Breath','The first direct kill with a new skill every 4 seconds restores 1 MP per rank.'],['Segundo aliento','La primera baja por impacto directo de una habilidad nueva cada 4 segundos restaura 1 PM por rango.']),
 trait('rhythm',40,18,['Ритм тетивы','Каждый ранг уменьшает перезарядку новых активных навыков на полсекунды.'],['String Rhythm','Each rank shortens new active cooldowns by half a second.'],['Ritmo de cuerda','Cada rango acorta en medio segundo la recarga de las nuevas habilidades activas.']),
];
const traitByKey=Object.freeze(Object.fromEntries(ARCHER_PASSIVE_TRAITS.map(p=>[p.key,p])));
export const archerPassiveId=key=>'passive_archer_'+key;
export function archerPassiveRank(hero,key){
 const trait=traitByKey[key];
 if(!trait||hero?.classId!=='archer'||hero.level<trait.level)return 0;
 return Math.max(0,Math.min(5,Math.floor(Number(hero.learnedSkills?.[archerPassiveId(key)])||0)));
}
export function archerSkillValues(skill,hero){
 if(!skill.expansion)return {mana:skill.mana,cooldown:skill.cooldown};
 return {mana:skill.mana-archerPassiveRank(hero,'quiver'),cooldown:skill.cooldown-archerPassiveRank(hero,'rhythm')*.5};
}
export const archerRankValues=r=>({
 poisonSeconds:3+r,poisonPerTick:.135+r*.015,retreat:65+r*7,markSeconds:4+r,
 markBonus:10+2*r,slowSeconds:1.75+r*.25,wardReduction:35+r*5,
 finishBonus:35+r*5,pull:40+r*6,
});
