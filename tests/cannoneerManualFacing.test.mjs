import test from 'node:test';
import assert from 'node:assert/strict';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';

test('cannoneer basic attack preserves the direction chosen by the player and hits the same selected target',()=>{
 const target={x:1,y:120,kind:{level:50},alive:true};
 const scene={facing:-1.3,heroMovedThisFrame:false};
 const selected=[],strikes=[];
 const system={hero:{classId:'cannoneer',hp:100,level:56,x:1,y:1,stats:{},equipment:{}},scene,buffs:{},
  combo:0,select(m){selected.push(m);},strike(...a){strikes.push(a);}};
 assert.equal(MonsterSystem.prototype.attack.call(system,900,target),true);
 assert.equal(scene.facing,-1.3);assert.equal(system.combo,1);
 assert.deepEqual(selected,[target]);assert.deepEqual(strikes[0].slice(0,5),[target,900,1,false,true]);assert.deepEqual(strikes[0][8],{basic:true});
});
