import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {grantXp,xpForNextLevel} from '../js/systems/progression.js';
import {legacyXpForNextLevel,v1XpForNextLevel,xpCurveState} from '../js/systems/xpCurve.js';
import {Save} from '../js/systems/save.js';
import {QUESTS} from '../js/quests/quests.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS,createDungeonContent} from '../js/dungeons/dungeonData.js';
import {monsterKind} from '../js/monsters/monsters.js';

const regions=['forest','north','ancient','desert'],caps=[25,38,42,56];
const sumMonsterXp=spawns=>spawns.reduce((sum,m)=>sum+monsterKind(m).xp,0);
const expected=[[125818,709345,1751229,3249341],[126433,710620,1752504,3250616]];
for(const [mode,share] of ['same-unlock',false,'any-unlock'].entries())test('AUR-209 historical v1 quest budget reaches local highest enemy (shared kills: '+share+')',()=>{
 const h=createCharacter(),claimed=new Set(),totals=[];let earned=0;
 const award=xp=>{earned+=xp;h.xp+=xp;while(h.level<56&&h.xp>=v1XpForNextLevel(h.level))h.xp-=v1XpForNextLevel(h.level++);};
 for(const [index,region] of regions.entries()){
  const world=getRegionContent(region),queue=QUESTS.filter(q=>q.region===region&&!q.daily).sort((a,b)=>a.level-b.level),bosses=new Set(),camps=new Map();
  assert.equal(Math.max(...world.camps.flatMap(c=>c.spawns.map(m=>m.level))),caps[index]);
  while(queue.length){
   const pending=queue.findIndex(q=>q.level<=h.level&&(q.requires??[]).every(k=>claimed.has(k)));
   assert.notEqual(pending,-1,region+' blocked after '+h.level+' / '+earned+' XP: '+queue.map(q=>q.id).join(','));
   const [q]=queue.splice(pending,1);claimed.add(q.id);award(q.xp);
   if(q.type==='kill'){
    const camp=world.camps.find(c=>c.id===(q.targetCampId??'forest-starter-wolves'));assert.ok(camp,q.id);
    const key=(share==='any-unlock'?'':q.level+':')+camp.id,n=Math.max(0,q.required-(share?camps.get(key)??0:0));camps.set(key,Math.max(camps.get(key)??0,q.required));
    award(sumMonsterXp(camp.spawns.slice(0,n)));
   }
   if(q.type==='boss'){
    const key=(share==='any-unlock'?'':q.level+':')+q.target,boss=world.bosses.find(m=>m.id===q.target);assert.ok(boss,q.id);
    if(!share||!bosses.has(key)){award(monsterKind(boss).xp);bosses.add(key);}
   }
   if(q.type==='dungeon'){
    const d=DUNGEONS.find(d=>d.id===q.target);assert.ok(d,q.id);const c=createDungeonContent(d.id,'easy');
    award(sumMonsterXp([...c.camps.flatMap(x=>x.spawns),...c.bosses])+120+d.level*22);
   }
  }
  assert.equal(h.level,caps[index],region);totals.push(earned);
 }
 if(mode<2)assert.deepEqual(totals,expected[mode]);
 else totals.forEach((value,i)=>assert.ok(value<=expected[0][i],regions[i]));
});
test('AUR-228 quests remain reachable with ordinary hunting between level gates',()=>{
 const h=createCharacter(),claimed=new Set(),farm=[];
 for(const [index,region] of regions.entries()){
  const world=getRegionContent(region),queue=QUESTS.filter(q=>q.region===region&&!q.daily).sort((a,b)=>a.level-b.level);
  const localEnemies=world.camps.flatMap(c=>c.spawns.map(m=>monsterKind(m)));
  let hunts=0;
  const huntUntil=level=>{
   while(h.level<level){
    const choices=localEnemies.filter(m=>Math.abs(m.level-h.level)<=2);
    assert.ok(choices.length,region+' has appropriate ordinary monsters at level '+h.level);
    const typical=choices.map(m=>m.xp).sort((a,b)=>a-b)[Math.floor(choices.length/2)];
    const count=Math.ceil((xpForNextLevel(h.level)-h.xp)/typical);
    assert.ok(count>0);
    hunts+=count;
    grantXp(h,typical*count);
   }
  };
  while(queue.length){
   const ready=queue.findIndex(q=>(q.requires??[]).every(k=>claimed.has(k)));
   assert.notEqual(ready,-1,region+' prerequisite chain broken');
   huntUntil(queue[ready].level);
   const [q]=queue.splice(ready,1);claimed.add(q.id);grantXp(h,q.xp);
   if(q.type==='kill'){
    const camp=world.camps.find(c=>c.id===(q.targetCampId??'forest-starter-wolves'));assert.ok(camp,q.id);
    grantXp(h,sumMonsterXp(camp.spawns.slice(0,q.required)));
   }else if(q.type==='boss'){
    const boss=world.bosses.find(m=>m.id===q.target);assert.ok(boss,q.id);grantXp(h,monsterKind(boss).xp);
   }else if(q.type==='dungeon'){
    const d=DUNGEONS.find(d=>d.id===q.target);assert.ok(d,q.id);const c=createDungeonContent(d.id,'easy');
    grantXp(h,sumMonsterXp([...c.camps.flatMap(x=>x.spawns),...c.bosses])+120+d.level*22);
   }
  }
  huntUntil(caps[index]);assert.equal(h.level,caps[index],region);farm.push(hunts);
 }
 assert.equal(farm[0],0);
 assert.ok(farm[1]>0&&farm[2]>0&&farm[3]>0,'the approved post-Forest hunt breaks are present');
 console.log('Modeled extra ordinary kills by region (median kill XP):',JSON.stringify(farm));
});
test('AUR-209 no step costs less than before; existing visible save progress migrates once',()=>{
 for(let l=1;l<56;l++)assert.ok(xpForNextLevel(l)>=legacyXpForNextLevel(l),String(l));
 assert.equal(grantXp(createCharacter({level:42}),xpForNextLevel(42)),true);
 const raw={level:31,xp:Math.floor(legacyXpForNextLevel(31)*.4)}, first=xpCurveState(raw,31,{fromSave:true}),again=xpCurveState(first,31,{fromSave:true});
 assert.deepEqual(again,first);assert.ok(Math.abs(raw.xp/legacyXpForNextLevel(31)-first.xp/xpForNextLevel(31))<1/xpForNextLevel(31));
 assert.equal(xpCurveState({xp:47},56,{fromSave:true}).xp,47);
});
test('AUR-209 loads and writes legacy slots without double conversion, level loss or lost rollback snapshot',()=>{
 const items=new Map(),storage=globalThis.localStorage;globalThis.localStorage={getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,String(v)),removeItem:k=>items.delete(k)};
 try{
  const raw={version:3,name:'OldHero',classId:'archer',x:3000,y:4629,level:31,xp:16148,attributePoints:17,skillPoints:11,skillPointPolicy:2,gold:999,region:'north'};
  const json=JSON.stringify(raw);localStorage.setItem(Save.key(2),json);
  const loaded=Save.load(2),hero=createCharacter(loaded);
  assert.equal(loaded.level,31);assert.equal(hero.gold,999);assert.equal(hero.skillPoints,11);assert.equal(hero.attributePoints,17);
  assert.equal(Save.exportXpBackup(2),json);assert.ok(Math.abs(raw.xp/legacyXpForNextLevel(31)-hero.xp/xpForNextLevel(31))<1/xpForNextLevel(31));
  assert.equal(Save.write(hero,2),true);assert.equal(Save.load(2).xp,hero.xp);
  assert.equal(Save.import(Save.export(2),3),true);assert.equal(Save.load(3).xp,hero.xp);
  assert.equal(Save.exportXpBackup(2),json);
 }finally{if(storage===undefined)delete globalThis.localStorage;else globalThis.localStorage=storage;}
});
