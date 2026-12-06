import {questTurnInNpcId} from './questReturnNpc.js';
import {QUESTS,questProgress} from './quests.js';
const indexes=new WeakMap();
function index(quests){
 if(indexes.has(quests))return indexes.get(quests);
 const map=new Map();for(const q of quests)for(const id of new Set([q.npcId,questTurnInNpcId(q)].filter(Boolean))){if(!map.has(id))map.set(id,[]);map.get(id).push(q);}indexes.set(quests,map);return map;
}
// AUR-137/AUR-198: turn-in > offer > active; daily breaks offer ties.
// Daily offers are green; unlimited repeats are blue. All relevant quests
// remain in dialogue. When one marker must represent a tie, preserve story/daily visibility.
export function npcQuestIndicator(hero,npcId,{quests=QUESTS,progress=questProgress}={}){
 const candidates=[];
 for(const q of index(quests).get(npcId)||[]){
  let state=progress(hero,q.id)?.state;if(!['available','active','completed'].includes(state))continue;
  if(state==='available'&&q.npcId!==npcId)continue;
  if(state==='completed'&&questTurnInNpcId(q)!==npcId)state='active';
  const daily=q.daily===true||q.repeat==='daily',rank={completed:3,available:2,active:1}[state];candidates.push({id:q.id,state,daily,repeat:q.repeat==='unlimited',rank});
 }
 candidates.sort((a,b)=>b.rank-a.rank||Number(a.repeat)-Number(b.repeat)||(a.state==='available'?Number(b.daily)-Number(a.daily):0)||a.id.localeCompare(b.id));
 const best=candidates[0];if(!best)return null;
 const marker=q=>({symbol:q.state==='available'?'!':'?',state:q.state,daily:q.daily,color:q.repeat?'#63b9ff':q.state==='active'?'#b5b5b5':q.state==='available'&&q.daily?'#65dc62':'#ffd34f',alpha:q.state==='active' ? (q.repeat ? .75 : .5) : 1});
 const alongside=candidates.find(c=>c.repeat!==best.repeat);
 return {...marker(best),...(alongside?{alongside:marker(alongside)}:{}),questIds:candidates.map(c=>c.id)};
}
