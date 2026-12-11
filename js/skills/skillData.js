import {CANNONEER_EXPANSION,CANNONEER_PASSIVE_TRAITS,cannoneerPassiveId} from './cannoneerExpansion.js';
import {MAGE_EXPANSION,MAGE_PASSIVE_TRAITS,magePassiveId} from './mageExpansion.js';
import {PALADIN_EXPANSION,PALADIN_PASSIVE_TRAITS,paladinPassiveId} from './paladinExpansion.js';
import {WARRIOR_EXPANSION,WARRIOR_PASSIVE_TRAITS,warriorPassiveId} from './warriorExpansion.js';
import {ASSASSIN_EXPANSION,ASSASSIN_PASSIVE_TRAITS,assassinPassiveId} from './assassinExpansion.js';
import {ARCHER_EXPANSION,ARCHER_PASSIVE_TRAITS,archerPassiveId} from './archerExpansion.js';
import {skillIcon} from '../assets/skillIcons.js';
import {SKILL_TRANSLATIONS} from '../i18n/skillNames.js';
export const SKILL_DATA=Object.freeze({
 warrior:[['Мощный удар',1,'⚔','Усиленный удар, ослабляющий броню цели'],['Стойкость',5,'⬡','Снижает урон и отвечает на ближние удары'],['Вихрь клинков',12,'✦','Три круговых удара во время движения'],['Боевой клич',20,'♜','Усиливает атаку'],['Казнь',30,'◆','Сильный завершающий удар']],
 archer:[['Точный выстрел',1,'➶','Прицельный выстрел'],['Ловушка',5,'◇','Ставит ловушку на 12 секунд: урон и обездвиживание при срабатывании'],['Залп',12,'➳','Серия стрел'],['Орлиный глаз',20,'◎','Повышает точность'],['Шторм стрел',30,'✹','Четыре волны стрел в выбранной области']],
 mage:[['Огненная искра',1,'✹','Магический снаряд'],['Ледяной щит',5,'❄','Снижает урон, поглощает удары и замедляет близких врагов'],['Ледяная стрела',12,'✧','Замедляет врага'],['Магический взрыв',20,'✺','Урон по области'],['Метеор',30,'☄','Удар через 0,9 секунды и горение по области']],
 paladin:[['Святой удар',1,'✝','Удар светом'],['Защита веры',5,'⬟','Блокирует несколько ударов и снижает урон'],['Исцеление',12,'✚','Восстанавливает здоровье'],['Аура стража',20,'☼','Снижает урон, лечит и поражает близких врагов каждую секунду'],['Суд света',30,'✦','Сильная атака светом']],
 assassin:[['Удар тени',1,'✥','Перемещение за спину цели и критический удар'],['Уклонение',5,'◈','Повышает уклонение'],['Ядовитый клинок',12,'☠','Отравляет цель'],['Теневой шаг',20,'➤','Быстрое перемещение'],['Смертельный удар',30,'✴','Добивает ослабленную цель, мгновенно нанося оставшийся урон яда']],
 cannoneer:[['Заряженный выстрел',1,'✹','Зарядка 1 секунду, взрыв и отбрасывание'],['Броня механика',5,'⬡','Снижает урон и замедляет близких атакующих'],['Картечь',12,'✷','Выстрел по области'],['Пороховой заряд',20,'◉','Усиливает урон и добавляет взрыв снарядам'],['Большой взрыв',30,'✺','Взрыв через 0,9 секунды, оглушающий врагов']]
});
const originalSkills=(classId,language='ru')=>(SKILL_DATA[classId]||SKILL_DATA.warrior).map(([name,level,icon,description],index)=>({id:classId+'_'+index,name:SKILL_TRANSLATIONS[language]?.[classId]?.[index]?.[0]||name,level,icon,iconSvg:skillIcon({classId,index}),description:SKILL_TRANSLATIONS[language]?.[classId]?.[index]?.[1]||description,index,mana:8+index*7,cooldown:Math.max(3,5+index*2),power:Math.round(120+index*30)}));
export function getSkills(classId,language='ru'){
 const original=originalSkills(classId,language);
 const expanded=classId==='archer'?ARCHER_EXPANSION:classId==='assassin'?ASSASSIN_EXPANSION:classId==='warrior'?WARRIOR_EXPANSION:classId==='paladin'?PALADIN_EXPANSION:classId==='mage'?MAGE_EXPANSION:classId==='cannoneer'?CANNONEER_EXPANSION:null;
 if(!expanded)return original;
 return [...original,...expanded.map((row,i)=>{
  const index=i+5,[name,description]=row[language]||row.ru;
  const {effect,level,mana,cooldown,power,branch,icon}=row;
  return {id:classId+'_'+index,index,name,description,effect,level,mana,cooldown,power,branch,icon,iconSvg:skillIcon({classId,index}),expansion:true,expansionFamily:classId};
 })];
}
export function getRankedPassives(classId,language='ru'){
 const traits=classId==='archer'?ARCHER_PASSIVE_TRAITS:classId==='assassin'?ASSASSIN_PASSIVE_TRAITS:classId==='warrior'?WARRIOR_PASSIVE_TRAITS:classId==='paladin'?PALADIN_PASSIVE_TRAITS:classId==='mage'?MAGE_PASSIVE_TRAITS:classId==='cannoneer'?CANNONEER_PASSIVE_TRAITS:[];
 return traits.map(p=>{
  const [name,description]=p[language]||p.ru;
  return {id:(classId==='assassin'?assassinPassiveId:classId==='warrior'?warriorPassiveId:classId==='paladin'?paladinPassiveId:classId==='mage'?magePassiveId:classId==='cannoneer'?cannoneerPassiveId:archerPassiveId)(p.key),classId,key:p.key,type:'passive',level:p.level,maxRank:5,automatic:true,ranked:true,name,description,iconSvg:skillIcon({classId,index:p.index})};
 });
}
export const getLearnableSkills=(classId,language='ru')=>[...getSkills(classId,language),...getRankedPassives(classId,language)];
export const EXPANDED_SKILL_RANK_CAP=54;
const EXPANDED_RANK_GAPS=[0,5,11,18,26];
// First purchase requires the unlock level. Late skills compress the rank path
// so even the level-40 skill reaches rank five at 54, before the final two levels.
export function skillRankLevel(skill,rank=1){
 const step=Math.max(0,Math.min(4,Math.floor(rank)-1));
 if(!/^(archer|assassin|warrior|paladin|mage|cannoneer)_/.test(skill.id)&&!skill.ranked)return skill.level;
 return skill.level+Math.round(EXPANDED_RANK_GAPS[step]*Math.min(1,(EXPANDED_SKILL_RANK_CAP-skill.level)/26));
}
export function skillRank(hero,id){return Math.max(0,Math.floor(Number(hero.learnedSkills?.[id])||0));}
export function learnSkill(hero,id){const skill=getLearnableSkills(hero.classId).find(s=>s.id===id);if(!skill||hero.level<skillRankLevel(skill,skillRank(hero,id)+1)||(hero.skillPoints||0)<1||skillRank(hero,id)>=5)return false;hero.learnedSkills??={};hero.learnedSkills[id]=skillRank(hero,id)+1;hero.skillPoints--;return true;}
