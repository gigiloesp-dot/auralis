import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {grantXp} from '../js/systems/progression.js';
import {Save} from '../js/systems/save.js';
import {XP_CURVE_VERSION,v1XpForNextLevel,xpForNextLevel} from '../js/systems/xpCurve.js';

test('approved XP bands affect exactly the transitions after levels 25, 37 and 41',()=>{
 for(let level=1;level<56;level++){
  const factor=level<25?1:level<37?2:level<41?3:3.5;
  assert.equal(xpForNextLevel(level),Math.ceil(factor*v1XpForNextLevel(level)),String(level));
 }
 assert.deepEqual([25,37,41].map(xpForNextLevel),[32400,74400,770000]);
});

test('one XP below each threshold cannot level up; the last point does on any map and class',()=>{
 for(const classId of ['archer','assassin','cannoneer','mage','paladin','warrior']){
  for(const region of ['forest','north','ancient','desert']){
   for(const level of [24,25,36,37,40,41,55]){
    const hero=createCharacter({classId,region,level,xp:0});
    assert.equal(grantXp(hero,xpForNextLevel(level)-1),false);
    assert.equal(hero.level,level);
    assert.equal(grantXp(hero,1),true);
    assert.equal(hero.level,level+1);
    assert.equal(hero.xp,0);
   }
  }
 }
});

test('v137 saves retain their level and fraction of the bar once, with separate rollback data',()=>{
 const store=new Map(),orig=globalThis.localStorage;
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 try{
  const fixtures=[25,37,41].map((level,i)=>JSON.stringify({name:'Existing'+i,version:3,x:1000,y:1000,level,
   xpCurveVersion:1,xp:Math.floor(v1XpForNextLevel(level)*.6),gold:1000+i,region:'north'}));
  for(const [i,json] of fixtures.entries()){
   const slot=i+1,source=JSON.parse(json);
   localStorage.setItem(Save.key(slot),json);
   localStorage.setItem(Save.xpBackupKey(slot),'historic backup');
   const h=Save.load(slot);
   assert.equal(h.xpCurveVersion,XP_CURVE_VERSION);
   assert.equal(h.level,source.level);
   assert.equal(h.gold,source.gold);
   assert.equal(h.xp,Math.floor(source.xp*xpForNextLevel(source.level)/v1XpForNextLevel(source.level)));
   assert.equal(Save.exportXpBackup(slot),'historic backup');
   assert.equal(Save.exportXpBackup(slot,1),json);
   assert.equal(Save.write(h,slot),true);
   assert.equal(Save.load(slot).xp,h.xp);
  }
 }finally{if(orig===undefined)delete globalThis.localStorage;else globalThis.localStorage=orig;}
});
