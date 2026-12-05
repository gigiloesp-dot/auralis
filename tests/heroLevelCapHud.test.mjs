import test from 'node:test';
import assert from 'node:assert/strict';
import {GAME_CONFIG} from '../js/config/gameConfig.js';
import {grantXp,xpForNextLevel} from '../js/systems/progression.js';
import {updateHud} from '../js/ui/hud.js';

test('42 is not the character cap; XP levels through 56 and never to 57',()=>{
 const hero={level:42,xp:0,hp:1,mp:1,skillPoints:0,skillPointPolicy:2};
 assert.equal(GAME_CONFIG.maxLevel,56);
 assert.equal(grantXp(hero,xpForNextLevel(42)),true);
 assert.equal(hero.level,43);
 for(let level=43;level<56;level++)assert.equal(grantXp(hero,xpForNextLevel(level)),true);
 assert.equal(hero.level,56);
 assert.equal(grantXp(hero,1e9),false);
 assert.equal(hero.level,56);
});

test('the live XP bar displays progress at 42 and the maximum only at 56 in RU/EN/ES',()=>{
 const nodes=new Map();
 for(const id of ['hud-portrait','hero-level','xpbar','xptext'])nodes.set(id,{dataset:{classId:'archer'},style:{}});
 const original=globalThis.document;globalThis.document={getElementById:id=>nodes.get(id)};
 try{
  for(const [lang,prefix] of [['ru','МАКС.'],['en','MAX'],['es','MÁX.']]){
   const hero={classId:'archer',level:42,xp:123};
   updateHud(hero,lang);
   assert.equal(nodes.get('xptext').textContent,'123 / '+xpForNextLevel(42));
   updateHud({...hero,level:56,xp:1e9},lang);
   assert.equal(nodes.get('xptext').textContent,prefix+' 56');
   assert.equal(nodes.get('xpbar').style.width,'100%');
  }
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original;}
});
