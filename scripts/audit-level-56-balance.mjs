import {createCharacter} from '../js/characters/Character.js';
import {QUESTS,questProgress,acceptQuest,recordKill,recordEvent,claimQuest} from '../js/quests/quests.js';
import {questTurnInNpcId} from '../js/quests/questReturnNpc.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {createDungeonContent} from '../js/dungeons/dungeonData.js';
import {grantXp,xpForNextLevel} from '../js/systems/progression.js';
import {addItem,equipmentStats} from '../js/equipment/items.js';
import {equipmentForLevel} from '../js/equipment/catalog.js';
import {heroAttackRange} from '../js/combat/heroAttackRange.js';
import {calculateDamage} from '../js/combat/combat.js';
import {derivedAttributes,maxResources} from '../js/systems/attributes.js';
import {pveMitigatedDamage,pveScaledHit} from '../js/combat/pveLevelBalance.js';
import {isOrdinaryPveEnemy,ordinaryEnemyAttack,armorCurveForLevel} from '../js/combat/pveEnemyTuning.js';
import {monsterKind,applyEncounterBalance} from '../js/monsters/monsters.js';

const route=[['forest',25],['north',38],['ancient',42],['desert',56]];
const content=Object.fromEntries(route.map(([region])=>[region,getRegionContent(region)]));
const kinds=Object.fromEntries(Object.entries(content).map(([region,c])=>[region,c.camps.flatMap(camp=>camp.spawns.map(s=>({spawn:s,campId:camp.id,kind:monsterKind(s)})))]));
const alias=x=>({forestWolf:'wolf',wildBoar:'boar',forestRaider:'raider'}[x]||x);
const wild=(q)=>kinds[q.region].find(({spawn,campId})=>(!q.targetCampId||q.targetCampId===campId)&&alias(spawn.type)===alias(q.target)&&(!q.targetSpeciesId||q.targetSpeciesId===spawn.speciesId));
const representative=(region,level)=>kinds[region].filter(r=>r.kind.level<=level&&isOrdinaryPveEnemy(r.kind)).sort((a,b)=>b.kind.level-a.kind.level||b.kind.xp-a.kind.xp)[0];
const hero=createCharacter({classId:'warrior'});
const milestones=[],noted=new Set();
const finishMap=process.argv.includes('--finish-map'),soloRoute=process.argv.includes('--skip-major-bosses');
const safeQuest=q=>!soloRoute||q.type!=='boss'||content[q.region].bosses.find(s=>s.id===q.target)?.bossType==='mini';
for(const [region,targetLevel] of route){
 hero.region=region;const enter=hero.level;
 const qList=QUESTS.filter(q=>q.region===region&&!q.daily&&q.level<=targetLevel&&safeQuest(q)).sort((a,b)=>a.level-b.level);
 let claims=0,questXp=0,objectiveXp=0,extraKills=0,extraXp=0,extraAt={},firstArrival=hero.level>=targetLevel?hero.level:null;
 while(hero.level<targetLevel||finishMap){
  if(firstArrival===null&&hero.level>=targetLevel)firstArrival=hero.level;
  const q=qList.find(q=>!noted.has(q.id)&&questProgress(hero,q.id).state==='available');
  if(!q){
   if(hero.level>=targetLevel)break;
   const mob=representative(region,hero.level);
   if(!mob)throw Error('No eligible leveling monster at '+region+' '+hero.level);
   extraAt[hero.level]=(extraAt[hero.level]||0)+1;
   extraKills++;extraXp+=mob.kind.xp;grantXp(hero,mob.kind.xp);
   continue;
  }
  noted.add(q.id);
  if(!acceptQuest(hero,q.id,q.npcId))throw Error('Cannot accept '+q.id);
  const need=q.required||1,pay=(kind)=>{objectiveXp+=kind.xp;grantXp(hero,kind.xp);};
  if(q.type==='kill'){
   const m=wild(q);if(!m)throw Error('No source target for '+q.id);
   for(let i=0;i<need;i++){pay(m.kind);recordKill(hero,m.spawn.type,{id:m.spawn.id,region,campId:m.campId,speciesId:m.spawn.speciesId});}
  }else if(q.type==='boss'){
   const m=content[region].bosses.find(s=>s.id===q.target);if(!m)throw Error('No source boss for '+q.id);
   pay(monsterKind(m));recordEvent(hero,'boss',{id:m.id,region});
  }else if(q.type==='dungeon'){
   const d=createDungeonContent(q.target,'easy');
   for(const m of [...d.camps.flatMap(c=>c.spawns),...d.bosses])pay(monsterKind(m));
   recordEvent(hero,'dungeon',{id:q.target,region});
  }else if(q.type==='collect'||q.type==='deliver'){
   if(!addItem(hero,{id:q.itemId,rarity:'common',quantity:q.type==='collect'?need:q.quantity||1}))throw Error('Quest bag full');
   if(q.type==='deliver')recordEvent(hero,'talk',{npcId:q.target,region});
  }else if(q.type==='talk'||q.type==='explore'){
   recordEvent(hero,q.type,{id:q.target,npcId:q.target,region});
  }else throw Error('Unsupported quest '+q.type);
  if(!claimQuest(hero,q.id,questTurnInNpcId(q)).ok)throw Error('Cannot claim '+q.id);
  claims++;questXp+=q.xp;
 }
 milestones.push({region,enter,end:hero.level,firstArrival:firstArrival??hero.level,claims,questXp,objectiveXp,extraKills,extraXp,extraAt,worstExtraAtLevel:Math.max(0,...Object.values(extraAt)),xpForLastStep:xpForNextLevel(targetLevel-1)});
}
const classes=['paladin','warrior','assassin','archer','mage','cannoneer'];
const combat=route.map(([region,level])=>{
 const ordinary=(region==='desert'?kinds.desert.find(m=>m.kind.speciesId==='desert-species-023'&&m.kind.level===56):representative(region,level)).kind;
 return {region,level,monster:ordinary.name,classes:classes.map(classId=>{
  const epic=id=>({id,rarity:'epic'}),slots=['weapon','chest','pants','gloves','boots',...(classId==='paladin'?['shield']:[])];
  const equipment=Object.fromEntries(slots.map(slot=>[slot,equipmentForLevel(level,slot,classId).find(id=>id.startsWith(slot==='weapon'?'weapon_'+classId:slot+'_'))]).filter(([,id])=>id).map(([slot,id])=>[slot,epic(id)]));
  const h=createCharacter({classId,level,equipment});
  const gear=equipmentStats(h),attr=derivedAttributes(h),magic=classId==='mage',a=heroAttackRange(h,magic,attr,gear);
  const defense=attr.defense+gear.defense;
  const incoming=pveMitigatedDamage(ordinaryEnemyAttack(ordinary),defense,armorCurveForLevel(ordinary.level),ordinary.level,level);
  const damage=x=>pveScaledHit(Math.max(1,calculateDamage({attack:x})-Math.round((ordinary[magic?'magicDefense':'defense']||0)*.45)),level,ordinary.level);
  const hp=applyEncounterBalance(ordinary).hp;
  return {classId,defense:+defense.toFixed(1),incoming,ownHp:maxResources(h).maxHp,hit:[damage(a.min),damage(a.max)],basicHits:Math.ceil(hp/damage((a.min+a.max)/2))};
 })};
});
console.log(JSON.stringify({finishMap,soloRoute,method:'Modeled quest/XP engine route; acquisition and travel time and combat skill use are not simulated. Extra kills use highest-XP level-eligible ordinary camp.',milestones,combat},null,2));
