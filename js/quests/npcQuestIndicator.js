import {questTurnInNpcId} from './questReturnNpc.js';
import {QUESTS,questProgress} from './quests.js';
const indexes=new WeakMap();
function index(quests){
 if(indexes.has(quests))return indexes.get(quests);
 const map=new Map();for(const q of quests)for(const id of new Set([q.npcId,questTurnInNpcId(q)].filter(Boolean))){if(!map.has(id))map.set(id,[]);map.get(id).push(q);}indexes.set(quests,map);return map;
}
// AUR-137/AUR-198: turn-in > offer > active; daily breaks offer ties.
// Only daily offers are green. All relevant quests remain in dialogue.
export function npcQuestIndicator(hero,npcId,{quests=QUESTS,progress=questProgress}={}){
 const candidates=[];
 for(const q of index(quests).get(npcId)||[]){
  let state=progress(hero,q.id)?.state;if(!['available','active','completed'].includes(state))continue;
  if(state==='available'&&q.npcId!==npcId)continue;
  if(state==='completed'&&questTurnInNpcId(q)!==npcId)state='active';
  const daily=q.daily===true||q.repeat==='daily',rank={completed:3,available:2,active:1}[state];candidates.push({id:q.id,state,daily,rank});
 }
 candidates.sort((a,b)=>b.rank-a.rank||(a.state==='available'?Number(b.daily)-Number(a.daily):0)||a.id.localeCompare(b.id));
 const best=candidates[0];if(!best)return null;
 return {symbol:best.state==='available'?'!':'?',state:best.state,daily:best.daily,color:best.state==='active'?'#b5b5b5':best.state==='available'&&best.daily?'#65dc62':'#ffd34f',alpha:best.state==='active'?.5:1,questIds:candidates.map(c=>c.id)};
}
