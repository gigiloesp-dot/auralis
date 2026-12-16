import {getLearnableSkills,skillRank,learnSkill,skillRankLevel} from './skillData.js';

// A draft spends no saved points. Its floor is the already learned rank, so
// subtracting a draft allocation can never become a free skill reset.
export function createSkillDraft(hero){
 const baseRanks={...hero.learnedSkills},basePoints=Math.max(0,Math.floor(Number(hero.skillPoints)||0));
 return {classId:hero.classId,baseRanks,basePoints,ranks:{...baseRanks},points:basePoints};
}
export function draftSkillRank(draft,id){return skillRank({learnedSkills:draft.ranks},id);}
export function draftSkillChanges(draft){return getLearnableSkills(draft.classId).reduce((sum,s)=>sum+draftSkillRank(draft,s.id)-skillRank({learnedSkills:draft.baseRanks},s.id),0);}
export function changeSkillDraft(hero,draft,id,delta){
 const skill=getLearnableSkills(hero.classId).find(s=>s.id===id);
 if(hero.classId!==draft.classId||!skill||![1,-1].includes(delta))return false;
 const rank=draftSkillRank(draft,id),floor=skillRank({learnedSkills:draft.baseRanks},id);
 if(delta===1){if(hero.level<skillRankLevel(skill,rank+1)||rank>=5||draft.points<1)return false;draft.ranks[id]=rank+1;draft.points--;return true;}
 if(rank<=floor)return false;draft.ranks[id]=rank-1;draft.points++;return true;
}
export function saveSkillDraft(hero,draft,save=()=>true){
 if(hero.classId!==draft.classId||hero.skillPoints!==draft.basePoints)return {ok:false,reason:'stale'};
 const oldRanks=hero.learnedSkills,oldPoints=hero.skillPoints,keys=new Set([...Object.keys(oldRanks||{}),...Object.keys(draft.baseRanks)]);
 if([...keys].some(id=>skillRank(hero,id)!==skillRank({learnedSkills:draft.baseRanks},id)))return {ok:false,reason:'stale'};
 const candidate={...hero,learnedSkills:{...oldRanks},skillPoints:oldPoints};
 for(const skill of getLearnableSkills(hero.classId)){
  const count=draftSkillRank(draft,skill.id)-skillRank(hero,skill.id);
  if(count<0)return {ok:false,reason:'invalid'};
  for(let i=0;i<count;i++)if(!learnSkill(candidate,skill.id))return {ok:false,reason:'invalid'};
 }
 if(candidate.skillPoints!==draft.points)return {ok:false,reason:'invalid'};
 hero.learnedSkills=candidate.learnedSkills;hero.skillPoints=candidate.skillPoints;
 try{if(save()===false)throw Error('save');}catch{hero.learnedSkills=oldRanks;hero.skillPoints=oldPoints;return {ok:false,reason:'save'};}
 return {ok:true};
}
