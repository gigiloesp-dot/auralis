import {QUESTS,questDefinition,questProgress,questTitle,questTurnInNpcId} from './quests.js';
import {ACCORD_ACTS,ACCORD_NAME,ACCORD_ORDER} from './accordCampaign.js';
import {NPCS} from '../npc/npcData.js';
import {npcDisplayName} from '../npc/npcNames.js';
import {townDisplayName} from '../world/towns.js';

// Claimed records remain in the save for prerequisites and one-time rewards.
// The active journal is only a view of accepted, unfinished turn-ins.
export function activeJournalEntries(hero){
 return QUESTS.flatMap(quest=>{
  const progress=questProgress(hero,quest.id);
  return ['active','completed'].includes(progress.state)?[{quest,progress}]:[];
 });
}
// Older saves can contain more than six accepted contracts. Original records
// stay intact and resume in saved order as active slots become free.
export function queuedJournalEntries(hero){
 return QUESTS.flatMap(quest=>{const progress=questProgress(hero,quest.id);return progress.state==='queued'?[{quest,progress}]:[];});
}

const sharedNpc=new Map(NPCS.map(n=>[n.id,n]));
const guideCopy={
 ru:{finish:'История завершена.',next:'Следующий шаг',active:'В процессе',queued:'Ожидает свободного места в журнале',handin:'Сдать',requires:'Сначала заверши',level:'Доступно с уровня'},
 en:{finish:'Story completed.',next:'Next step',active:'In progress',queued:'Waiting for an open journal slot',handin:'Turn in',requires:'Finish first',level:'Available at level'},
 es:{finish:'Historia completada.',next:'Siguiente paso',active:'En curso',queued:'En espera de un espacio en el diario',handin:'Entregar',requires:'Completa antes',level:'Disponible desde el nivel'}
};
export function accordJournal(hero,language='ru'){
 const l=Object.hasOwn(guideCopy,language)?language:'ru',t=guideCopy[l],total=ACCORD_ORDER.length;
 const remaining=ACCORD_ORDER.filter(([id])=>hero?.quests?.[id]?.state!=='claimed');
 const title=ACCORD_NAME[l],count=(total-remaining.length)+' / '+total;
 if(!remaining.length)return {title,count,body:t.finish};
 const [id,act]=remaining[0],q=questDefinition(id),status=questProgress(hero,q.id).state;
 const person=sharedNpc.get(status==='completed'?questTurnInNpcId(q):q.npcId);
 const place=person?[npcDisplayName(person,l),townDisplayName(person.townId,l)].filter(Boolean).join(' · '):'';
 const open=(q.requires||[]).filter(id=>hero?.quests?.[id]?.state!=='claimed').map(id=>questTitle(questDefinition(id)||{id},l));
 let body=(status==='completed'?t.handin:t.next)+': '+questTitle(q,l)+(place?' · '+place:'');
 if(status==='locked'&&hero.level<q.level)body+=' · '+t.level+' '+q.level;
 else if(status==='locked'&&open.length)body+=' · '+t.requires+': '+open.join(', ');
 else if(status==='active'||status==='queued')body+=' · '+t[status];
 return {title,count,act:ACCORD_ACTS[act][l],body};
}
