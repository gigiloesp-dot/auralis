import {NPCS} from '../npc/npcData.js';
import {monsterKind} from '../monsters/monsters.js';
import {TOWNS} from '../world/towns.js';

const byNpc=new Map(NPCS.map(npc=>[npc.id,npc]));
const localized=(entry,lang)=>entry?.names?.[lang]||'';
const say=(lang,ru,en,es)=>({ru,en,es})[lang];
const quoted=(name,lang)=>lang==='en'?'“'+name+'”':'«'+name+'»';

// The release-21 definitions and their remapped objectives are compatibility
// data. This only formats their existing names, locations and counts for UI.
export function legacyQuestDescription(q,lang){
 if(!q||!['ru','en','es'].includes(lang))return null;
 const family=/^(?:forest|north|ancient)_(contract|survey|dispatch|supplies|delivery|bounty)_\d+$/.exec(q.id)?.[1];
 if(family==='contract'&&q.targetCampId&&q.targetSpeciesId){
  const creature=localized(monsterKind({type:q.target,speciesId:q.targetSpeciesId,level:q.level}),lang);
  const giver=localized(byNpc.get(q.turnInNpcId||q.npcId),lang);
  if(!creature||!giver)return null;
  const target=quoted(creature,lang);
  return say(lang,`Победи ${q.required} противников вида ${target} в отмеченном лагере. После охоты вернись к персонажу ${quoted(giver,lang)}.`,`Defeat ${q.required} enemies of the species ${target} at the marked camp, then return to ${giver}.`,`Derrota a ${q.required} enemigos de la especie ${target} en el campamento marcado y vuelve con ${giver}.`);
 }
 if(family==='survey'){
  const town=localized(TOWNS[q.target],lang),named=town?': '+quoted(town,lang):'';
  return say(lang,`Проверь отмеченное место${named}, затем вернись с донесением.`,`Visit the marked location${named}, then return with your report.`,`Visita el lugar marcado${named} y regresa con tu informe.`);
 }
 if(family==='dispatch'&&lang==='ru'){
  const who=localized(byNpc.get(q.target),lang);
  if(who)return `Передай устное сообщение персонажу ${quoted(who,lang)}. Награду выдаст получатель.`;
 }
 if((family==='supplies'||family==='delivery')&&lang==='ru'){
  const what=q.itemId==='wolfFang'?'волчьих клыка':q.itemId==='wolfPelt'?'волчьи шкуры':'';
  if(!what)return null;
  if(family==='supplies')return `Собери ${q.required} ${what}. Их можно добыть у волков Лесной долины. Передай припасы заказчику: их заберут при сдаче.`;
  const who=localized(byNpc.get(q.target),lang);
  if(who)return `Передай ${q.quantity} ${what} персонажу ${quoted(who,lang)}. Припасы заберут при сдаче.`;
 }
 if(family==='bounty'&&(lang==='ru'||lang==='es')){
  const name=q.title?.[lang]?.split(': ').slice(1).join(': ');
  if(name)return say(lang,`Победи отмеченного противника ${quoted(name,lang)}. Учитывается только этот противник.`,null,`Derrota al enemigo ${quoted(name,lang)} en el lugar marcado. Solo cuenta este enemigo concreto.`);
 }
 return null;
}
