import test from 'node:test';
import assert from 'node:assert/strict';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {rollMonsterLoot,rollFarmCatacombPotions} from '../js/monsters/loot.js';
import {CATACOMB_RANGED_LEASH,leashRadius,markMonsterThreat,monsterIntent} from '../js/monsters/monsterBehavior.js';
import {GENERATED_ITEMS} from '../js/equipment/catalog.js';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';
import {CATACOMBS,createCatacombContent} from '../js/dungeons/catacombData.js';
import {movementProfile,tickMonsterAbility} from '../js/monsters/movementProfiles.js';

const heroData={classId:'warrior',level:56,region:'north',x:2000,y:2000};

test('ordinary encounters on all 15 catacomb floors have triple HP, sixfold ordinary XP and +30% attack',()=>{
 let compared=0;
 for(const {id} of CATACOMBS)for(let floor=1;floor<=5;floor++){
  const content=createCatacombContent(id,floor);
  for(const spawn of content.camps.flatMap(c=>c.spawns)){
   const base=monsterKind({...spawn,farmCatacomb:false}),farm=monsterKind(spawn);
   assert.equal(Boolean(base.boss),false,spawn.id);
   assert.equal(farm.xp,base.xp*6);
   assert.equal(farm.gold,base.gold);
   assert.equal(farm.hp,base.hp*3);
   assert.equal(farm.attack,Math.round(base.attack*1.30));
   for(const prop of ['defense','magicDefense','speed','loot'])assert.equal(farm[prop],base[prop],spawn.id+' '+prop);
   compared++;
  }
  for(const boss of content.bosses){
   const base=monsterKind({...boss,farmCatacomb:false}),farm=monsterKind(boss);
   for(const prop of ['hp','xp','attack','gold','defense','magicDefense','speed','loot','respawnMs'])assert.equal(farm[prop],base[prop],boss.id+' '+prop);
  }
 }
 assert.ok(compared>900);
});

test('hostile melee abilities and ranged projectiles use the same stronger attack',()=>{
 for(const [type,ability,damageKey] of [['frostGolem','stomp','direct'],['arcaneWisp','blink','projectile']]){
  const damage=[];
  for(const farmCatacomb of [false,true]){
   const kind=monsterKind({type,level:38,farmCatacomb}),m={kind,attack:kind.attack,alive:true,x:10,y:10,specialState:{target:{x:10,y:10},releaseAt:0,ability}};
   const profile=movementProfile(kind),record=(path,n)=>{assert.equal(path,damageKey);assert.equal(n,m.attack*profile.multiplier);damage.push(n);};
   tickMonsterAbility({monster:m,hero:{hp:10,x:10,y:10},now:10,engaged:true,damage:(n)=>record('direct',n),shoot:shot=>record('projectile',shot.damage)});
  }
  assert.ok(damage[1]>damage[0]);
  assert.ok(Math.abs((damage[1]/damage[0])-1.3)<.015);
 }
});

test('catacomb equipment rolls double each ordinary tier without adding jewelry or legendaries',()=>{
 const loot=(roll,farmCatacomb)=>{let n=0;return rollMonsterLoot(heroData,{loot:'test',level:40,farmCatacomb},()=>n++===0?roll:.999999);};
 for(const [roll,rarity] of [[.00015,'epic'],[.0015,'epic'],[.006,'uncommon'],[.020,'common']]){
  const [item]=loot(roll,true);
  assert.equal(item.rarity,rarity);
  assert.ok(['weapon','chest','pants','gloves','boots','shield'].includes(GENERATED_ITEMS[item.id]?.slot));
 }
 assert.deepEqual(loot(.0243,true),[]);
 assert.deepEqual(loot(.020,false),[]);
});

test('catacomb potion rolls give packs of five at 6% and 3%',()=>{
 const m={kind:{farmCatacomb:true},key:'catacomb:troy:2:mob'};
 const lucky=rollFarmCatacombPotions(m,1000000,(_,__,salt)=>salt.includes('hpPotion')?.059:.029);
 assert.deepEqual(lucky,[{id:'hpPotion',rarity:'common',quantity:5},{id:'mpPotion',rarity:'common',quantity:5}]);
 assert.deepEqual(rollFarmCatacombPotions(m,1000000,(_,__,salt)=>salt.includes('hpPotion')?.06:.03),[]);
 for(const kind of [{},{boss:true,farmCatacomb:true}])assert.deepEqual(rollFarmCatacombPotions({...m,kind},1000000,()=>0),[]);
});

test('farm melee leash does not chase remembered targets beyond its compact camp',()=>{
 const m={kind:{farmCatacomb:true,speed:64},x:50,y:0,homeX:0,homeY:0,targetX:119,targetY:0,aggroUntil:10000};
 assert.equal(leashRadius(m),115);
 assert.equal(monsterIntent(m,{x:119,y:0},1,{visible:true}).engaged,false);
});

function setup(saved={},playNow=0,floor='catacomb:test:5'){
 const node=()=>{const o={visible:true,x:0,y:0};for(const name of ['setDepth','setOrigin','setScale','add','destroy','setRotation'])o[name]=()=>o;o.setVisible=v=>{o.visible=v;return o;};o.setPosition=(x,y)=>{o.x=x;o.y=y;return o;};return o;};
 const kills=[],scene={playNow,axis:{x:0,y:0},obstacles:[],onMonsterKilled:m=>kills.push(m.id),add:Object.fromEntries(['ellipse','container','triangle','circle','rectangle','text'].map(n=>[n,node])),tweens:{add(){}}};
 const hero=createCharacter({...heroData,...saved});hero.hp=hero.maxHp=100000;
 const content={id:floor,dungeon:true,farmCatacomb:true,dungeonId:'test',difficulty:'easy',towns:[],camps:[{id:'camp',x:2310,y:2000,radius:67,spawns:[{id:'mob',type:'iceWolf',x:2310,y:2000}]}],bosses:[{id:'keeper',type:'frostGolem',x:2310,y:2250,bossType:'dungeon'}]};
 const system=new MonsterSystem(scene,hero,()=>{},content);
 return {hero,system,kills,m:system.monsters.find(m=>m.id==='mob'),boss:system.monsters.find(m=>m.id==='keeper')};
}
test('catacomb ranged arrow triggers sustained pursuit and a melee strike, then resets to the compact leash',()=>{
 const {hero,system,m}=setup({classId:'archer',x:2000,y:2000});
 m.hp=m.maxHp=1e6;
 system.scene.world={isWalkable:(_x,y,radius=0)=>Math.abs(y-2000)+radius<=45};
 system.update(0,0);
 assert.equal(m.behaviorState,'idle');
 assert.equal(system.attack(100),true);
 assert.equal(system.projectiles.length,1);
 let now=100;
 for(;now<7800&&hero.hp===hero.maxHp;now+=50)system.update(now,.05);
 assert.ok(m.hp<m.maxHp,'the real projectile struck');
 assert.ok(m.homeX-m.x>260,'the mob left its 115-unit idle territory');
 assert.ok(hero.hp<hero.maxHp,'the wolf reached and hit the archer');
 assert.equal(leashRadius(m),CATACOMB_RANGED_LEASH);
 // Running off beyond the combat tether disengages even a wounded wolf.
 hero.x=m.homeX-CATACOMB_RANGED_LEASH-35;
 system.update(now,.05);
 assert.equal(m.returning,true);
 assert.equal(m.aggroUntil,0);
 for(let i=1;i<=130&&m.returning;i++)system.update(now+50*i,.05);
 assert.equal(m.returning,false);
 assert.equal(leashRadius(m),115);
 system.destroy();
});

test('ranged combat leash is not granted by alarms, is capped, and is never applied to catacomb bosses',()=>{
 const mob={kind:{farmCatacomb:true,speed:64},alive:true,x:0,y:0,homeX:0,homeY:0};
 const hero={x:330,y:0,hp:100};
 const near={...hero,x:90};
 assert.equal(monsterIntent({...mob},near,1,{visible:true,detection:105}).engaged,true);
 const alarm={...mob};markMonsterThreat(alarm,hero,1);
 assert.equal(monsterIntent(alarm,hero,2,{visible:true}).engaged,false);
 const far={...hero,x:500};
 const tooFar={...mob};markMonsterThreat(tooFar,far,1,{directHit:true});
 assert.equal(monsterIntent(tooFar,far,2,{visible:true}).engaged,false);
 const boss={...mob,kind:{...mob.kind,boss:true,leashRadius:220}};markMonsterThreat(boss,hero,1,{directHit:true});
 assert.equal(leashRadius(boss),220);
 assert.equal(monsterIntent(boss,hero,2,{visible:true}).engaged,false);
 const shot={...mob};markMonsterThreat(shot,hero,1,{directHit:true});
 assert.equal(monsterIntent(shot,hero,2,{visible:false}).engaged,true,'a corner does not instantly erase memory');
 assert.equal(monsterIntent(shot,hero,9000,{visible:false}).returning,true,'unseen target is eventually forgotten');
});

test('catacomb collision blocks pursuit through a wall, but a saved ranged target keeps its leash',()=>{
 const {hero,system,m}=setup({classId:'archer',x:2000,y:2000});
 m.hp=m.maxHp=1e6;
 // The shot and initial pursuit share an open corridor. Block it below after saving.
 system.scene.world={isWalkable:(_x,y,radius=0)=>Math.abs(y-2000)+radius<=42};
 markMonsterThreat(m,hero,10,{directHit:true});
 for(let now=10;now<3000;now+=50)system.update(now,.05);
 assert.ok(m.homeX-m.x>115);
 system.persistHealth(m,3000);
 const saved=Save.normalize(hero),x=m.x;
 system.destroy();
 const restored=setup(saved,3000);
 assert.equal(restored.m.x,x);
 assert.equal(leashRadius(restored.m),CATACOMB_RANGED_LEASH);
 const wall=x-30;
 restored.system.scene.world={isWalkable:(x,y,radius=0)=>Math.abs(y-2000)+radius<=42&&(x+radius<wall-5||x-radius>wall+5)};
 for(let now=3010;now<5500;now+=50)restored.system.update(now,.05);
 assert.ok(restored.m.x>=wall+5,'cannot cut through the stone wall');
 restored.system.destroy();
});

test('farm deaths persist across another floor and save reload, respawning after three or ten minutes',()=>{
 const realNow=Date.now;let time=1000000;Date.now=()=>time;
 try{
  const {hero,system,kills,m,boss}=setup();
  for(const [monster,duration] of [[m,180000],[boss,600000]]){
   system.hit(monster,999999,0);
   assert.equal(monster.visitKilled,false);
   assert.deepEqual(hero.worldState.monsters[monster.key],{deadUntil:time+duration,killedAt:time,hp:0});
  }
  assert.deepEqual(kills,['mob','keeper']);
  const saved=Save.normalize(hero);system.destroy();
  const elseFloor=setup(saved,0,'catacomb:test:4');
  assert.equal(elseFloor.m.alive,true);elseFloor.system.destroy();
  time+=179999;
  const restored=setup(saved,600000);
  assert.equal(restored.m.alive,false);assert.equal(restored.boss.alive,false);
  restored.system.update(600000,0);assert.equal(restored.m.alive,false);
  time++;restored.system.update(600001,0);
  assert.equal(restored.m.alive,true);assert.equal(restored.boss.alive,false);
  time=1599999;restored.system.update(700000,0);
  assert.equal(restored.boss.alive,false);
  time++;restored.system.update(700001,0);
  assert.equal(restored.boss.alive,true);restored.system.destroy();
 }finally{Date.now=realNow;}
});


test('old saved catacomb deadlines get shortened from the original kill time',()=>{
 const realNow=Date.now;Date.now=()=>1190000;
 try{
  const {hero,system,m,boss}=setup({worldState:{monsters:{
   'catacomb:test:5:mob':{killedAt:1000000,deadUntil:1240000,hp:0},
   'catacomb:test:5:keeper':{killedAt:1000000,deadUntil:2800000,hp:0}
  }}});
  assert.equal(hero.worldState.monsters[m.key].deadUntil,1180000);
  assert.equal(hero.worldState.monsters[boss.key].deadUntil,1600000);
  assert.equal(boss.alive,false);system.update(1,0);assert.equal(m.alive,true);system.destroy();
 }finally{Date.now=realNow;}
});

test('a wounded creature preserves its HP fraction across the balance update and repeated save reload',()=>{
 const realNow=Date.now;Date.now=()=>2000000;
 const kind=monsterKind({type:'iceWolf'}),oldHp=kind.hp,wounded=oldHp*.42;
 const key='catacomb:test:5:mob';
 try{
  let saved={worldState:{monsters:{[key]:{hp:wounded,maxHp:oldHp,healthAt:2000000,recoverAfter:2005000,x:2310,y:2000}}}};
  for(let n=0;n<3;n++){
   const {hero,system,m}=setup(saved);
   assert.equal(m.maxHp,oldHp*3);
   assert.ok(Math.abs(m.hp/m.maxHp-.42)<1e-8);
   system.persistHealth(m,0);saved=Save.normalize(hero);system.destroy();
  }
 }finally{Date.now=realNow;}
});
