import {dungeonDefinition,dungeonName} from '../dungeons/dungeonData.js';
import {NPCS} from '../npc/npcData.js';
import {npcDisplayName} from '../npc/npcNames.js';
import {questTurnInNpcId} from './questReturnNpc.js';
import {monsterKind} from '../monsters/monsters.js';
import {TOWNS,townDisplayName} from '../world/towns.js';

const byNpc=new Map(NPCS.map(npc=>[npc.id,npc]));
const localized=(entry,lang)=>entry?.names?.[lang]||'';
const say=(lang,ru,en,es)=>({ru,en,es})[lang];
const quoted=(name,lang)=>lang==='en'?'“'+name+'”':'«'+name+'»';
const display=(id,lang)=>npcDisplayName(byNpc.get(id),lang);
const named=(id,lang)=>{const label=display(id,lang);return label?quoted(label,lang):'';};

// Render authored directions using the same display names as nameplates and
// the NPC panel. A service label is quoted so Russian need not inflect it.
const serviceCopy={
 forestWolves:(n,l)=>say(l,
  `Победи пять лесных волков и вернись к NPC ${n}.`,
  `Defeat five forest wolves and return to ${n}.`,
  `Derrota a cinco lobos del bosque y vuelve con ${n}.`),
 'task10-marsh-armor':(n,l)=>say(l,
  `Победи шесть падших рыцарей этого вида в Туманных топях и доложи NPC ${n}.`,
  `Defeat six fallen knights of this species in the Misty Marshes and report to ${n}.`,
  `Derrota a seis caballeros caídos de esta especie en los Pantanos brumosos e informa a ${n}.`),
 'task10-elder-observatory':(n,l)=>say(l,
  `Найди Разрушенную обсерваторию в лесу предков и вернись с донесением к NPC ${n}.`,
  `Find the Fallen Observatory in the ancestral forest and return to ${n} with a report.`,
  `Encuentra el Observatorio caído en el bosque ancestral y vuelve con un informe para ${n}.`),
 'task10-pelt-delivery':(n,l)=>say(l,
  `Принеси две волчьи шкуры персонажу ${n} в ${townDisplayName('riverhaven',l,'prepositional')}. Их можно добыть у лесных волков; шкуры будут изъяты при сдаче.`,
  `Bring two wolf pelts to ${n} in ${townDisplayName('riverhaven',l)}. Forest wolves drop them; the pelts are consumed on delivery.`,
  `Lleva dos pieles de lobo a ${n} en ${townDisplayName('riverhaven',l)}. Las sueltan los lobos del bosque; se consumen al entregarlas.`),
 'task10-moonflower-supplies':(n,l)=>say(l,
  `Собери три лесных лунных цветка у лесной дороги и принеси их NPC ${n}. Не нужно срывать всё растение: свежие цветы появятся позже.`,
  `Gather three woodland moonflowers by the forest road and bring them to ${n}. Leave their roots intact so fresh blossoms can grow later.`,
  `Recoge tres flores lunares del camino del bosque y llévaselas a ${n}. Deja las raíces intactas para que vuelvan a brotar flores.`),
 'task10-frost-herb-supplies':(n,l)=>say(l,
  `Собери три пучка морозной травы у снежной дороги и вернись к NPC ${n}. Береги серебристые корни от тяжёлых сапог.`,
  `Gather three bundles of frost herb beside the snowy road and return to ${n}. Keep heavy boots away from their silver roots.`,
  `Recoge tres manojos de hierba de escarcha junto al camino nevado y vuelve con ${n}. Protege sus raíces plateadas de las botas pesadas.`),
 'task10-star-bloom-supplies':(n,l)=>say(l,
  `Найди и собери три древних звездоцвета у старой дороги. Отнеси образцы пыльцы NPC ${n} в ${townDisplayName('dawncamp',l,'prepositional')}.`,
  `Find and gather three ancient star blooms by the old road. Bring the pollen samples to ${n} in ${townDisplayName('dawncamp',l)}.`,
  `Busca y recoge tres flores estelares antiguas junto al viejo camino. Lleva las muestras de polen a ${n} en ${townDisplayName('dawncamp',l)}.`),
};
const messenger=/^(?:forest|north|ancient)_dispatch_\d+$/;
export function serviceQuestTitle(q,lang){
 if(q.id==='dungeon4_clearance'){const name=dungeonName(dungeonDefinition(q.target),lang);return say(lang,'Зачистка: '+name,'Clearance: '+name,'Limpieza: '+name);}
 if(!messenger.test(q.id))return null;
 const npc=byNpc.get(q.target),label=npcDisplayName(npc,lang);
 if(!npc||!label||label===localized(npc,lang))return null;
 return say(lang,`Посланник: ${label}`,`Messenger: ${label}`,`Mensajero: ${label}`);
}


// The release-21 definitions and their remapped objectives are compatibility
// data. This only formats their existing names, locations and counts for UI.
export function legacyQuestDescription(q,lang){
 if(!q||!['ru','en','es'].includes(lang))return null;
 if(q.id==='dungeon4_clearance'){
  const name=dungeonName(dungeonDefinition(q.target),lang);
  return say(lang,`Пройди «${name}» на любой сложности: победи всех боссов и вернись за наградой.`,`Clear ${name} on any difficulty: defeat all bosses and return for your reward.`,`Completa ${name} en cualquier dificultad: derrota a todos los jefes y vuelve por tu recompensa.`);
 }
 const formatter=Object.hasOwn(serviceCopy,q.id)?serviceCopy[q.id]:null;
 if(formatter){
  const recipient=named(questTurnInNpcId(q),lang);
  if(recipient)return formatter(recipient,lang);
 }
 const family=/^(?:forest|north|ancient)_(contract|survey|dispatch|supplies|delivery|bounty)_\d+$/.exec(q.id)?.[1];
 if(family==='contract'&&q.targetCampId&&q.targetSpeciesId){
  const creature=localized(monsterKind({type:q.target,speciesId:q.targetSpeciesId,level:q.level}),lang);
  const giver=display(questTurnInNpcId(q),lang);
  if(!creature||!giver)return null;
  const target=quoted(creature,lang);
  return say(lang,`Победи ${q.required} противников вида ${target} в отмеченном лагере. После охоты вернись к персонажу ${quoted(giver,lang)}.`,`Defeat ${q.required} enemies of the species ${target} at the marked camp, then return to ${giver}.`,`Derrota a ${q.required} enemigos de la especie ${target} en el campamento marcado y vuelve con ${giver}.`);
 }
 if(family==='survey'&&q.type==='explore'){
  const town=localized(TOWNS[q.target],lang),named=town?': '+quoted(town,lang):'';
  return say(lang,`Проверь отмеченное место${named}, затем вернись с донесением.`,`Visit the marked location${named}, then return with your report.`,`Visita el lugar marcado${named} y regresa con tu informe.`);
 }
 if(family==='dispatch'){
  const who=named(q.target,lang);
  if(who)return say(lang,`Передай устное сообщение персонажу ${who}. Награду выдаст получатель.`,`Deliver a spoken message to ${who}. The recipient pays the reward.`,`Entrega un mensaje oral a ${who}. El destinatario entrega la recompensa.`);
 }
 if((family==='supplies'||family==='delivery')&&lang==='ru'){
  const what=q.itemId==='wolfFang'?'волчьих клыка':q.itemId==='wolfPelt'?'волчьи шкуры':'';
  if(!what)return null;
  if(family==='supplies')return `Собери ${q.required} ${what}. Их можно добыть у волков Лесной долины. Передай припасы заказчику: их заберут при сдаче.`;
  const who=display(q.target,lang);
  if(who)return `Передай ${q.quantity} ${what} персонажу ${quoted(who,lang)}. Припасы заберут при сдаче.`;
 }
 if(family==='bounty'&&(lang==='ru'||lang==='es')){
  const name=q.title?.[lang]?.split(': ').slice(1).join(': ');
  if(name)return say(lang,`Победи отмеченного противника ${quoted(name,lang)}. Учитывается только этот противник.`,null,`Derrota al enemigo ${quoted(name,lang)} en el lugar marcado. Solo cuenta este enemigo concreto.`);
 }
 return null;
}
