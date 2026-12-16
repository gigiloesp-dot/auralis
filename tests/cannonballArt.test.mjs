import test from 'node:test';
import assert from 'node:assert/strict';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {CANNONBALL_IRON} from '../js/characters/CannonballArt.js';
import {projectileSpec} from '../js/combat/projectiles.js';
test('normal Cannonball is shaded solid iron from the same muzzle, with untouched physics',()=>{
 const ops=[];
 const g={fillStyle(...args){ops.push(['paint',...args]);return this;},
  fillCircle(...args){ops.push(['circle',...args]);return this;},
  fillEllipse(...args){ops.push(['ellipse',...args]);return this;},
  setPosition(x,y){this.x=x;this.y=y;return this;},
  setDepth(d){this.depth=d;return this;}};
 const system={hero:{x:1,y:2,classId:'cannoneer'},scene:{add:{graphics:()=>g},rig:{weaponMuzzleScreen:()=>({x:15,y:16})}},projectiles:[],view:(x,y)=>({x,y}),sight:()=>true,depth:()=>3};
 const target={x:100,y:2},impact=()=>{};
 assert.equal(MonsterSystem.prototype.launch.call(system,target,impact,0xff8822),true);
 assert.equal(system.projectiles.length,1);
 const p=system.projectiles[0],spec=projectileSpec('cannonball');
 assert.deepEqual([p.x,p.y,p.speed,p.radius,p.impact,p.target],[26,2,spec.speed,spec.radius,impact,target]);
 assert.deepEqual([g.x,g.y,g.depth],[15,16,8]);
 assert.ok(ops.some(q=>q[0]==='paint'&&q[1]===CANNONBALL_IRON));
 assert.deepEqual(ops[1],['circle',0,0,spec.radius/2]);
 assert.ok(ops.filter(q=>q[0]==='paint').every(q=>q[1]!==0xff8822));
});
