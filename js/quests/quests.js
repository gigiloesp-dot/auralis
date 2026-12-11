import {questTurnInNpcId,questReturnDescription} from './questReturnNpc.js';
import {legacyQuestDescription,serviceQuestTitle} from './legacyQuestDescription.js';
import {ACCORD_STEPS} from './accordCampaign.js';
import {questStoryRewards,questMilestoneGearRewards,questPotionRewards} from './questStoryRewards.js';
import {questGearClaimMetadata,questGearRewards} from './questGearRewards.js';
export {questGearRewards} from './questGearRewards.js';
export {questTurnInNpcId} from './questReturnNpc.js';
import {REGIONS} from '../world/worldData.js';
import {getRegionContent} from '../world/regionContent.js';
import {RELEASE21_QUESTS} from './release21QuestData.js';
import {remapWorldObjectives} from './remapWorldObjectives.js';
import {itemCount,addItem} from '../equipment/items.js';
import {grantXp} from '../systems/progression.js';
import {TASK10_QUESTS,TASK10_DAILY_QUESTS} from './task10QuestData.js';
import {GATHERING_QUESTS} from './gatheringQuestData.js';
import {VIPER_BOUNTIES} from './viperBounties.js';
import {makeRepeatQuests} from './repeatQuestData.js';
import {dailyEpoch,dailySnapshot,syncDailyQuests,acceptDailyQuest,claimDailyQuest} from './dailyQuests.js';
export const QUEST_STATES=Object.freeze(['locked','available','active','completed','claimed','queued']);
export const QUEST_TEXT=Object.freeze({
 ru:{talk:'Поговорить с Мирой',name:'Мира · поручения',title:'Безопасная дорога',body:'Волки подходят слишком близко к деревне. Победи пять волков в лесу, затем вернись за наградой.',progress:'Побеждено волков',reward:'Награда: 90 опыта и 3 клыка волка',accept:'Принять задание',claim:'Получить награду',active:'Задание принято. Возвращайся после охоты.',claimed:'Спасибо! Дорога стала безопаснее.',full:'Освободи место в инвентаре для награды.',close:'Закрыть',journal:'Поручение Миры',questsTab:'Поручение',shopTab:'Торговля',gold:'Золото',hpPotion:'Зелье HP',mpPotion:'Зелье MP',buy:'Купить',sell:'Продать',each:'за шт.',emptyShop:'Нет материалов для продажи.',funds:'Недостаточно золота.',limit:'Можно нести до 99 зелий каждого вида.',wolfFang:'Клык волка',wolfPelt:'Волчья шкура',common:'Обычный',uncommon:'Необычный',rare:'Редкий',epic:'Эпический',legendary:'Легендарный'},
 en:{talk:'Talk to Mira',name:'Mira · quests',title:'A safer road',body:'Wolves are getting too close to the village. Defeat five wolves in the forest, then return for your reward.',progress:'Wolves defeated',reward:'Reward: 90 XP and 3 wolf fangs',accept:'Accept quest',claim:'Claim reward',active:'Quest accepted. Return after the hunt.',claimed:'Thank you! The road is safer now.',full:'Make room in your inventory for the reward.',close:'Close',journal:'Mira’s request',questsTab:'Quest',shopTab:'Shop',gold:'Gold',hpPotion:'HP potion',mpPotion:'MP potion',buy:'Buy',sell:'Sell',each:'each',emptyShop:'No materials to sell.',funds:'Not enough gold.',limit:'You can carry up to 99 potions of each kind.',wolfFang:'Wolf fang',wolfPelt:'Wolf pelt',common:'Common',uncommon:'Uncommon',rare:'Rare',epic:'Epic',legendary:'Legendary'},
 es:{talk:'Hablar con Mira',name:'Mira · misiones',title:'Un camino seguro',body:'Los lobos se acercan demasiado al pueblo. Derrota a cinco lobos en el bosque y vuelve por tu recompensa.',progress:'Lobos derrotados',reward:'Recompensa: 90 EXP y 3 colmillos de lobo',accept:'Aceptar misión',claim:'Recibir recompensa',active:'Misión aceptada. Vuelve después de la caza.',claimed:'¡Gracias! El camino es más seguro.',full:'Haz espacio en el inventario para la recompensa.',close:'Cerrar',journal:'El encargo de Mira',questsTab:'Misión',shopTab:'Tienda',gold:'Oro',hpPotion:'Poción de HP',mpPotion:'Poción de MP',buy:'Comprar',sell:'Vender',each:'por unidad',emptyShop:'No tienes materiales para vender.',funds:'No tienes suficiente oro.',limit:'Puedes llevar hasta 99 pociones de cada tipo.',wolfFang:'Colmillo de lobo',wolfPelt:'Piel de lobo',common:'Común',uncommon:'Poco común',rare:'Raro',epic:'Épico',legendary:'Legendario'}
});
// All104 identities and rewards remain the release21 contract.
export const LEGACY_QUESTS=Object.freeze(RELEASE21_QUESTS);
const regions=Object.fromEntries(Object.keys(REGIONS).map(id=>[id,getRegionContent(id)]));
// Move offer desks for four optional courier quests. They already had a
// separate explicit recipient, so an accepted/turned-in save keeps its exact
// ID, state, target and turn-in. No XP gates or rewards are changed.
const SETTLEMENT_QUEST_OFFER_DESKS=Object.freeze({
 north_message:'frostford-weaponsmith',
 north_dispatch_1:'frostford-armorsmith',
 ancient_message:'dawncamp-weaponsmith',
 ancient_dispatch_1:'dawncamp-armorsmith'
});
export const LEGACY_RUNTIME_QUESTS=Object.freeze(remapWorldObjectives(LEGACY_QUESTS,regions));
const FOREST_SURVEY_INTERVIEWS=Object.freeze({
 forest_survey_1:{target:'elia',description:{
  ru:'Поговори с Элией в Ривеноре: она видела, кто вышел на тракт перед рассветом. Потом доложи Мире.',
  en:'Speak with Elia in Rivenor. She saw who took the road before dawn; then report back to Mira.',
  es:'Habla con Elia en Rivenor. Vio quién tomó el camino antes del alba; después informa a Mira.'
 }},
 forest_survey_2:{target:'bram',description:{
  ru:'Дойди по тракту из Веларона до Тальмерона и расспроси Брама о проезжавших обозах. Потом доложи Орену.',
  en:'Follow the road from Velaron to Talmeron and ask Bram which convoys passed. Report back to Oren.',
  es:'Sigue el camino de Velaron a Talmeron y pregunta a Bram qué convoyes pasaron. Informa luego a Oren.'
 }}
});
const currentLegacyOffers=LEGACY_RUNTIME_QUESTS.map(q=>{
 const interview=FOREST_SURVEY_INTERVIEWS[q.id];
 if(interview){
  const n=regions.forest.npcs.find(n=>n.id===interview.target);
  return {...q,...interview,type:'talk',location:{region:n.region,x:n.x,y:n.y,radius:120}};
 }
 return Object.hasOwn(SETTLEMENT_QUEST_OFFER_DESKS,q.id)&&q.turnInNpcId?{...q,npcId:SETTLEMENT_QUEST_OFFER_DESKS[q.id]}:q;
});
const ordinaryQuests=[...currentLegacyOffers,...TASK10_QUESTS,...TASK10_DAILY_QUESTS,...GATHERING_QUESTS];
// Apply the economy change to quest payouts only, once, after comparisons
// used to author daily and repeatable rewards. Saves still store quest IDs.
export const QUEST_GOLD_MULTIPLIER=100;
const withLiveQuestGold=q=>Number.isSafeInteger(q.gold)&&q.gold>0
 ?Object.freeze({...q,gold:q.gold*QUEST_GOLD_MULTIPLIER}):q;
export const REPEAT_QUESTS=Object.freeze(makeRepeatQuests(regions,ordinaryQuests).map(withLiveQuestGold));
export const QUESTS=Object.freeze([...ACCORD_STEPS.map(withLiveQuestGold),...ordinaryQuests.map(withLiveQuestGold),...REPEAT_QUESTS,...VIPER_BOUNTIES]);
export const MAX_ACTIVE_QUESTS=6;
const DAILY_CYCLES=Object.freeze([...TASK10_DAILY_QUESTS,...VIPER_BOUNTIES]);
export const dailyQuestViewKey=hero=>dailyEpoch(hero,DAILY_CYCLES)+':'+hero.level;
export const STARTER_QUESTS=Object.freeze(QUESTS.filter(q=>q.id==='forestWolves'));
const QUEST_INDEX=new Map(QUESTS.map(quest=>[quest.id,quest]));
// Unattributed release21 API events remain compatible. Actual engine kills
// always carry a species ID; camp/spawn IDs also resolve older event producers.
const speciesByCamp=new Map(),speciesBySpawn=new Map();
for(const c of Object.values(regions))for(const camp of c.camps){speciesByCamp.set(c.id+':'+camp.id,camp.speciesId);for(const spawn of camp.spawns)speciesBySpawn.set(c.id+':'+spawn.id,spawn.speciesId);}
const eventSpecies=data=>data.speciesId||speciesByCamp.get(data.region+':'+data.campId)||speciesBySpawn.get(data.region+':'+data.id);
export const questDefinition=id=>QUEST_INDEX.get(id);
const required=q=>Math.max(1,q.required||1);
const hasItems=(hero,id)=>hero.inventory?.filter(i=>i.id===id).reduce((sum,i)=>sum+itemCount(i),0)||0;
const matchesType=(a,b)=>a===b||({forestWolf:'wolf',wildBoar:'boar',forestRaider:'raider'}[a]||a)===({forestWolf:'wolf',wildBoar:'boar',forestRaider:'raider'}[b]||b);
export const questTitle=(q,lang='ru')=>serviceQuestTitle(q,lang)||q.title?.[lang]||q.title?.ru||q.id;
export const questDescription=(q,lang='ru')=>questReturnDescription(q,lang)||legacyQuestDescription(q,lang)||q.description?.[lang]||q.description?.ru||'';
function baseQuestProgress(hero,id='forestWolves'){
 const q=questDefinition(id);if(!q)return null;
 const daily=q.daily?dailySnapshot(hero,q,DAILY_CYCLES):null,saved=daily?daily.record:hero.quests?.[id];
 const progress=saved?.state==='claimed'?required(q):q.type==='collect'?Math.min(required(q),hasItems(hero,q.itemId)):Math.max(0,Math.min(required(q),Math.trunc(Number(saved?.progress)||0)));
 const prerequisites=(q.requires||[]).every(key=>hero.quests?.[key]?.state==='claimed');
 let state=daily?.claimed||saved?.state==='claimed'?'claimed':saved?.state==='active'||saved?.state==='completed'?(progress>=required(q)?'completed':'active'):(hero.level||1)<(q.level||1)||!prerequisites||q.repeat==='unlimited'&&(hero.level||1)>q.maxLevel||daily&&(daily.blocked||(hero.level||1)>q.maxLevel)?'locked':'available';
 if(state==='completed'&&q.type==='deliver'&&hasItems(hero,q.itemId)<(q.quantity||1))state='active';
 return {state,progress,required:required(q)};
}
const QUEST_ORDER=new Map(QUESTS.map((q,index)=>[q.id,index]));
const queueMeta='__activeQueueV1';
function occupiesSlot(hero,id){const q=QUEST_INDEX.get(id),record=hero.quests?.[id];return q&&['active','completed'].includes(record?.state)&&(!q.daily||['active','completed'].includes(baseQuestProgress(hero,id)?.state));}
export function questSlotOrder(hero){
 const previous=hero.quests?.[queueMeta]?.order,rank=new Map([...new Set((Array.isArray(previous)?previous:[]).filter(id=>QUEST_INDEX.has(id)))].slice(0,QUESTS.length).map((id,index)=>[id,index]));
 const accepted=Object.keys(hero.quests||{}).filter(id=>occupiesSlot(hero,id));
 return accepted.sort((a,b)=>(rank.get(a)??1000+QUEST_ORDER.get(a))-(rank.get(b)??1000+QUEST_ORDER.get(b)));
}
function syncQuestQueue(hero){
 const order=questSlotOrder(hero),previous=hero.quests?.[queueMeta];if(order.length<=MAX_ACTIVE_QUESTS&&!previous)return false;
 if(previous?.version===1&&JSON.stringify(previous.order)===JSON.stringify(order))return false;
 hero.quests??={};hero.quests[queueMeta]={version:1,order};return true;
}
export function questProgress(hero,id='forestWolves'){
 const p=baseQuestProgress(hero,id);if(!p||!['active','completed'].includes(p.state))return p;
 // The persisted queue is the authoritative ordering, maintained on every
 // acceptance,claim and world update. Validate only its six live front slots;
 // rescanning/sorting104 records for every queued UI row costs an entire frame.
 const meta=hero.quests?.[queueMeta],order=meta?.version===1&&Array.isArray(meta.order)?meta.order:null;let frontValid=!!order&&order.length>=MAX_ACTIVE_QUESTS,inFront=false;
 if(frontValid)for(let i=0;i<MAX_ACTIVE_QUESTS;i++){if(!occupiesSlot(hero,order[i])){frontValid=false;break;}for(let j=0;j<i;j++)if(order[i]===order[j])frontValid=false;if(order[i]===id)inFront=true;}
 if(frontValid?inFront:questSlotOrder(hero).indexOf(id)<MAX_ACTIVE_QUESTS)return p;
 return {...p,state:'queued',progress:Math.max(0,Math.min(p.required,Math.trunc(Number(hero.quests?.[id]?.progress)||0)))};
}
export function questsForNpc(hero,npcId){return QUESTS.filter(q=>{
 if(q.npcId!==npcId&&questTurnInNpcId(q)!==npcId)return false;
 const state=questProgress(hero,q.id).state;
 // Prerequisites and level gates use the same authoritative state as accepting
 // the contract. Claimed one-time records stay saved, never become offers.
 // Keep today's completed daily status; the existing daily epoch reopens it.
 if(state==='locked'||state==='claimed'&&!q.daily)return false;
 return q.npcId===npcId||questTurnInNpcId(q)===npcId&&['active','completed','queued'].includes(state);
});}
export const activeQuestCount=hero=>QUESTS.filter(q=>['active','completed'].includes(questProgress(hero,q.id)?.state)).length;
export function acceptQuestResult(hero,id='forestWolves',npcId){
 const q=questDefinition(id);if(!q||npcId&&q.npcId!==npcId||questProgress(hero,id)?.state!=='available')return {ok:false,reason:'state'};
 if(activeQuestCount(hero)>=MAX_ACTIVE_QUESTS)return {ok:false,reason:'activeLimit'};
 hero.quests??={};if(q.daily)acceptDailyQuest(hero,q,DAILY_CYCLES);else hero.quests[id]={state:'active',progress:0};syncQuestQueue(hero);return {ok:true};
}
export function acceptQuest(hero,id='forestWolves',npcId){
 return acceptQuestResult(hero,id,npcId).ok;
}
export function recordEvent(hero,type,data={}){
 let changed=false;
 for(const q of QUESTS){const p=questProgress(hero,q.id);if(p.state!=='active')continue;
 if(q.region&&data.region&&q.region!==data.region)continue;
 let matched=false;
 if(q.type==='kill'&&type==='kill'&&(q.repeat!=='unlimited'||data.region===q.region&&!data.boss))matched=matchesType(q.target,data.type)&&(!q.targetCampId||q.targetCampId===data.campId)&&(!q.targetSpeciesId||!eventSpecies(data)||q.targetSpeciesId===eventSpecies(data));
 if(q.type==='boss'&&type==='boss')matched=q.target===data.id;
 if(q.type==='talk'&&type==='talk')matched=q.target===data.npcId;
 if(q.type==='deliver'&&type==='talk')matched=q.target===data.npcId&&hasItems(hero,q.itemId)>=(q.quantity||1);
 if(q.type==='dungeon'&&type==='dungeon')matched=q.target===data.id&&(!q.targetDifficulty||data.difficulty===q.targetDifficulty);
 if(q.type==='explore'&&type==='explore')matched=q.target===data.id;
 if(!matched)continue;
 const progress=Math.min(required(q),p.progress+1);hero.quests[q.id]={...(q.daily?hero.quests[q.id]:{}),state:progress>=required(q)?'completed':'active',progress};changed=true;
 }
 return changed;
}
export function recordKill(hero,type,details={}){const data={type,region:hero.region||'forest',...details};const normal=recordEvent(hero,'kill',data);const boss=data.boss?recordEvent(hero,'boss',data):false;return normal||boss;}
export function updateQuestProgress(scene){
 const hero=scene.hero;if(!hero)return false;let changed=syncDailyQuests(hero,DAILY_CYCLES);changed=syncQuestQueue(hero)||changed;
 for(const q of QUESTS){const p=questProgress(hero,q.id);if(p.state!=='active'&&p.state!=='completed')continue;
 if(q.type==='collect'){const previous=hero.quests[q.id];if(previous.progress!==p.progress||previous.state!==p.state){hero.quests[q.id]={state:p.state,progress:p.progress};changed=true;}}
 if(q.type==='explore'&&q.location&&hero.region===q.location.region&&Math.hypot(hero.x-q.location.x,hero.y-q.location.y)<=(q.location.radius||130))changed=recordEvent(hero,'explore',{id:q.target,region:hero.region})||changed;
 }
 return changed;
}
export function claimQuest(hero,id='forestWolves',npcId){
 const q=questDefinition(id);if(!q||questProgress(hero,id).state!=='completed'||npcId&&questTurnInNpcId(q)!==npcId)return {ok:false,reason:'state'};
 const preview={bagExtraRows:hero.bagExtraRows,inventory:(hero.inventory||[]).map(item=>({...item}))};
 if(q.type==='deliver'||q.type==='collect'){
  let left=q.type==='collect'?required(q):q.quantity||1;if(hasItems(hero,q.itemId)<left)return {ok:false,reason:'items'};
  for(let i=preview.inventory.length-1;i>=0&&left;i--){const item=preview.inventory[i];if(item.id!==q.itemId)continue;const count=itemCount(item),used=Math.min(count,left);left-=used;if(used===count)preview.inventory.splice(i,1);else item.quantity=count-used;}
 }
 if(q.reward&&!addItem(preview,q.reward))return {ok:false,reason:'full'};
 const gear=questGearRewards(hero,q);
 for(const item of [...gear,...questMilestoneGearRewards(hero,q),...questStoryRewards(q)])if(!addItem(preview,item))return {ok:false,reason:'full'};
 const gold=Math.max(0,Number(hero.gold)||0)+(q.gold||0);if(!Number.isSafeInteger(gold))return {ok:false,reason:'invalid'};
 const potionRewards=questPotionRewards(q);
 const potions={...hero.potions};if(potionRewards)for(const resource of ['hp','mp']){const amount=potionRewards[resource]||0,count=Number.isSafeInteger(potions[resource])?Math.max(0,potions[resource]):0;if(count+amount>99)return {ok:false,reason:'potionCapacity'};potions[resource]=count+amount;}
 hero.inventory=preview.inventory;hero.gold=gold;if(potionRewards)hero.potions=potions;if(q.daily)claimDailyQuest(hero,q,DAILY_CYCLES,required(q));else if(q.repeat==='unlimited')delete hero.quests[id];else hero.quests[id]={state:'claimed',progress:required(q),...questGearClaimMetadata(q,gear)};syncQuestQueue(hero);let xpAwarded=0;grantXp(hero,q.xp,{onAward:amount=>{xpAwarded=amount;}});
 return {ok:true,xpAwarded};
}
