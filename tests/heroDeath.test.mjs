import test from 'node:test';
import assert from 'node:assert/strict';
import {HeroRig} from '../js/characters/HeroRig.js';
import {heroDeathDuration,heroDeathPose} from '../js/characters/animations/heroDeath.js';
const classes=['warrior','archer','mage','paladin','assassin','cannoneer'];
const node=(x=0,y=0)=>({x,y,rotation:0,scaleX:1,scaleY:1,alpha:1,list:[],visible:true,
 add(child){this.list.push(child);child.parentContainer=this;return this;},
 setOrigin(){return this;},setStrokeStyle(){return this;},
 setVisible(value){this.visible=value;return this;},setFillStyle(){return this;},
});
test('six choreographed falls start at rest, settle into distinct subdued shapes and mirror away from facing',()=>{
 const silhouettes=new Set();
 for(const id of classes){
  const end=heroDeathDuration(id);
  const a=heroDeathPose(id,Math.PI,0),b=heroDeathPose(id,0,410),c=heroDeathPose(id,Math.PI,410),
   rest=heroDeathPose(id,Math.PI,end);
  assert.deepEqual([a.x,a.y,a.rotation,a.scaleY,a.alpha],[0,0,0,1,1]);
  assert.equal(b.rotation,-c.rotation);assert.equal(b.x,-c.x);assert.equal(b.y,c.y);
  assert.ok(c.rotation>.2&&c.rotation<1.6);assert.ok(Math.abs(rest.rotation)>1.4);
  assert.ok(rest.alpha>.6&&rest.alpha<.9);assert.equal(heroDeathPose(id,Math.PI,end+1000).elapsed,end);
  silhouettes.add([c.x,c.y,c.rotation,c.scaleY,rest.duration].join('/'));
  let prev=a;for(let t=1;t<=end;t++){const p=heroDeathPose(id,Math.PI,t);assert.ok(Math.abs(p.rotation-prev.rotation)<.03);assert.ok(Math.abs(p.y-prev.y)<.22);prev=p;}
 }
 assert.equal(silhouettes.size,6);
});
test('a dressed painted hero keeps the registered texture, slots and grip without per-frame wardrobe work',()=>{
 const allGear={weapon:{id:'weapon_paladin_11'},shield:{id:'shield_11'}};
 const hero={classId:'paladin',hp:100,equipment:allGear},world=node(212,601),scene={hero,add:new Proxy({},{get:()=>((x,y)=>node(x,y))})};
 const rig=new HeroRig(scene,world);
 let paintedCalls=0,clearEffects=0;
 rig.paintedActive=true;rig.painted={update(){paintedCalls++;},mageSkillEffects:{clear(){return this;},setVisible(value){assert.equal(value,false);clearEffects++;}}};
 const layer=node(-6,-24),body=node(0,0),nearWeapon=node(11,-18),rearShield=node(-6,-24);
 rig.poseRoot.add(rearShield).add(body).add(layer).add(nearWeapon);
 rig.update(.016,{x:0,y:0},{active:false},Math.PI);
 assert.equal(paintedCalls,1);
 hero.hp=0;
 const stable=[layer,body,nearWeapon,rearShield].map(part=>[part.x,part.y,part.rotation]);
 const result=rig.updateDeath(480,0);assert.ok(result.rotation>0,'fall uses last rendered facing, not a fresh input');
 rig.updateDeath(805,0);assert.equal(paintedCalls,1);assert.equal(clearEffects,1);
 assert.deepEqual([layer,body,nearWeapon,rearShield].map(part=>[part.x,part.y,part.rotation]),stable);
 assert.ok([layer,body,nearWeapon,rearShield].every(part=>part.parentContainer===rig.poseRoot));
 assert.deepEqual([world.x,world.y,world.rotation,world.scaleY,world.alpha],[212,601,0,1,1]);
 assert.equal(hero.equipment,allGear);
 hero.hp=100;rig.update(.01,{x:0,y:0},{active:false},0);
 assert.equal(paintedCalls,2);
 assert.deepEqual([rig.poseRoot.x,rig.poseRoot.y,rig.poseRoot.rotation,rig.poseRoot.scaleY,rig.poseRoot.alpha],[0,0,0,1,1]);
});
test('joint fallback bends anatomically but does not displace weapon from hand or any clothing slot',()=>{
 for(const classId of classes){
  const world=node(),hero={classId,hp:100,equipment:{weapon:{id:'x',rarity:'legendary'},chest:{id:'x',rarity:'epic'}}};
  const rig=new HeroRig({hero,add:new Proxy({},{get:()=>((x,y)=>node(x,y))})},world);
  rig.update(.05,{x:1,y:0},null,0,2);
  const savedHip=rig.hips.y,savedForearm=rig.rightForearm.rotation;
  hero.hp=0;rig.updateDeath(0,0);assert.equal(rig.hips.y,savedHip);
  rig.updateDeath(heroDeathDuration(classId),0);
  assert.ok(rig.rightShin.rotation>.85&&rig.rightShin.rotation<=.9);assert.equal(rig.rightForearm.rotation,savedForearm);
  assert.equal(rig.sword.parentContainer,rig.hand);assert.equal(rig.chestArmor.parentContainer,rig.torso);
  assert.equal(rig.hips.parentContainer,rig.poseRoot);assert.equal(world.list[0],rig.poseRoot);
 }
});
