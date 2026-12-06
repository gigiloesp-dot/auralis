import {monsterKind} from '../monsters/monsters.js';

const local=(ru,en,es)=>Object.freeze({ru,en,es});
// Stable targets: never change the hunting ground of an accepted quest when
// encounter locations, settlement layouts or nearest-neighbour queries change.
const sites={
 forest:{
  mira:['forest-starter-wolves','forest-spot-012','forest-spot-026','forest-spot-053'],
  oren:['forest-spot-081','forest-spot-034','forest-spot-001','forest-spot-076'],
  lyra:['forest-spot-080','forest-spot-030','forest-spot-006','forest-spot-072']
 },
 north:{
  freya:['north-spot-058','north-spot-062','north-spot-075','north-spot-067'],
  ida:['north-spot-008','north-spot-042','north-spot-045','north-spot-050']
 },
 ancient:{
  aster:['ancient-spot-028','ancient-spot-006','ancient-spot-042'],
  nyx:['ancient-spot-046','ancient-spot-037','ancient-spot-055']
 },
 desert:{'desert-guide':['desert-spot-032','desert-spot-040','desert-spot-017']}
};
const ranges=[[1,10],[11,15],[16,20],[21,25],[26,30],[31,35],[36,40],[41,45],[46,50],[51,56]];
const regionRanges={forest:[1,25],north:[22,38],ancient:[35,42],desert:[42,56]};
const rewardFraction=.45;

export function makeRepeatQuests(regions,ordinaryQuests){
 const list=[];
 for(const [region,desks] of Object.entries(sites)){
  const content=regions[region],huntSites=new Map(content.camps.map(c=>[c.id,c]));
  const [regionMin,regionMax]=regionRanges[region];
  const localHunts=ordinaryQuests.filter(q=>q.region===region&&q.type==='kill'&&!q.daily);
  for(const [npcId,campIds] of Object.entries(desks))for(const id of campIds){
   const camp=huntSites.get(id),npc=content.npcs.find(n=>n.id===npcId);
   if(!camp||!npc)throw new Error('Unresolved repeat hunt: '+id+' / '+npcId);
   const [bandMin,bandMax]=ranges.find(([a,b])=>camp.level>=a&&camp.level<=b);
   const level=Math.max(regionMin,bandMin),maxLevel=Math.min(regionMax,bandMax);
   const distance=q=>Math.max(0,level-q.level,q.level-maxLevel);
   // Pay less than even the cheapest comparable positive-reward one-time hunt.
   // Keep the payout supplemental: 30 kills already give their usual XP/gold.
   const nearest=Math.min(...localHunts.map(distance));
   const comparables=localHunts.filter(q=>distance(q)===nearest);
   const payout=key=>{
    const values=comparables.map(q=>q[key]).filter(n=>n>0);
    return Math.max(1,Math.floor((values.length?Math.min(...values):0)*rewardFraction));
   };
   const names=Object.freeze({...monsterKind(camp.spawns[0]).names});
   const title=local('Повтор: '+names.ru,'Repeatable: '+names.en,'Repetible: '+names.es);
   const description=local(
    `Убей 30 монстров в отмеченном месте. Цель: «${names.ru}» (ур. ${camp.level}). Вернись к NPC за наградой; задание можно брать снова.`,
    `Defeat 30 monsters at the marked site. Target: ${names.en} (Lv. ${camp.level}). Return to the quest giver for your reward. You can take this quest again.`,
    `Derrota a 30 monstruos en la zona marcada. Objetivo: ${names.es} (niv. ${camp.level}). Vuelve con quien te dio la misión para cobrar y repetirla.`
   );
   list.push(Object.freeze({
    id:`repeat-hunt-${npcId}-${bandMin}`,npcId,region,repeat:'unlimited',category:'repeat',type:'kill',
    target:camp.type,targetNames:names,targetCampId:id,required:30,level,maxLevel,xp:payout('xp'),gold:payout('gold'),title,description,
    location:Object.freeze({x:camp.x,y:camp.y,region})
   }));
  }
 }
 return Object.freeze(list);
}
