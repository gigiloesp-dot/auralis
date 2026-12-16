import test from 'node:test';import assert from 'node:assert/strict';
import {getSkills} from '../js/skills/skillData.js';
import {skillDescription,skillAdditionalDetails} from '../js/ui/skillDescriptions.js';
import {prepareSkill,skillEffect} from '../js/combat/skillRuntime.js';
const classes=['warrior','archer','mage','paladin','assassin','cannoneer'];
const h=(classId,rank,index)=>({classId,level:56,mp:999,hp:300,maxHp:400,stats:{intelligence:17,endurance:13},learnedSkills:{[classId+'_'+index]:rank}});
test('every existing skill card renders actual current/next rank power and duration in RU/EN/ES',()=>{for(const classId of classes)for(const lang of ['ru','en','es'])for(const skill of getSkills(classId,lang))for(let rank=1;rank<=5;rank++){
 const hero=h(classId,rank,skill.index),cast=prepareSkill(hero,skill.id,0),effect=skillEffect(classId,skill.index),label=skillDescription(skill,rank,effect,lang);assert.equal(cast.ok,true);assert.ok(label.includes(String(rank)));if(!['heal','guard','aura','evade','rage','focus','veil','smokeScreen','hunterFocus','warriorIntercept','warriorRhythm','warriorSecondWind','paladinCleanse','paladinSeal','paladinOath','paladinSanctuary','paladinBeacon','mageIceStep','mageMirror','mageRenewal','mageAurora','cannonSteamStep','cannonCinders','cannonBeacon','cannonAnchor','cannonOverheat','cannonPatch'].includes(effect))assert.ok(label.includes(String(Math.round(cast.multiplier*100))),classId+'/'+skill.index+'/'+rank);if(['guard','aura','evade','rage','focus','root','slow','poison','burn'].includes(effect))assert.ok(label.includes(String(cast.duration/1000)));for(const line of [label,...skillAdditionalDetails(skill,rank,hero,lang)]){assert.doesNotMatch(line,/NaN|undefined/);if(lang!=='ru')assert.doesNotMatch(line,/[А-Яа-яЁё]/);}
}});
test('rank previews expose real poison, delayed stun, execution, armor break and aura values',()=>{
 const details=(c,i,r)=>skillAdditionalDetails(getSkills(c,'en')[i],r,h(c,r,i),'en').join(' ');
 assert.match(details('assassin',2,4),/12.*7 sec/);assert.match(details('mage',4,3),/145.*12.*3 sec/);assert.match(details('cannoneer',4,2),/165.*800 ms/);assert.match(details('warrior',4,5),/35%/);assert.match(details('warrior',0,3),/50%.*6 sec/);assert.match(details('paladin',3,2),/Aura damage per second: 9.*110/);assert.match(details('paladin',2,2),/112 HP/);
});
