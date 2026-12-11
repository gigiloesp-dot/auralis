import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SwordsmanTierWardrobe,SWORDSMAN_ARMOR_SLOTS} from '../js/characters/SwordsmanTierWardrobe.js';
import {SWORDSMAN_TIER_KEY,SWORDSMAN_TIER_URL} from '../js/characters/SwordsmanTierProfile.js';
import {fittedWarriorItemArt} from '../js/ui/warriorStarterItemArt.js';
import {swordsmanPose,SWORDSMAN_DIRECTIONS} from '../js/characters/animations/swordsmanGait.js';
import {ITEM_DEFS} from '../js/equipment/items.js';

function container(){
 return {list:[],add(nodes){this.list.push(...[nodes].flat());},bringToTop(node){this.list=this.list.filter(n=>n!==node);this.list.push(node);},destroy(){this.list=[];}};
}
function sprite(x,y,key,frame){
 return {x,y,key,frame:{name:frame},visible:true,
  setFrame(f){this.frame={name:f};return this;},
  setPosition(x,y){this.x=x;this.y=y;return this;},
  setOrigin(x,y){this.originX=x;this.originY=y;return this;},
  setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h;return this;},
  setRotation(r){this.rotation=r;return this;},
  setVisible(v){this.visible=v;return this;},
  setFlipX(v){this.flipX=v;return this;},
  setTint(v){this.tint=v;return this;},clearTint(){delete this.tint;return this;}};
}
test('all eleven static tier concepts fit separate slots throughout exact registered animation sockets',()=>{
 const frames={};
 const texture={add(name,_source,x,y,w,h){frames[name]={x,y,w,h};},has:key=>Object.hasOwn(frames,key)};
 const scene={add:{container,image:sprite},textures:{exists:key=>key===SWORDSMAN_TIER_KEY,get:()=>texture,
  createCanvas(){throw Error('Armor must not upload textures while moving');}}};
 const hero={classId:'warrior',equipment:{}},front=container(),entry={scale:.4,refreshWarrior:true};
 const armor=new SwordsmanTierWardrobe(scene,front,entry,hero);
 const items=(tier,rarity='common')=>Object.fromEntries(SWORDSMAN_ARMOR_SLOTS.map(slot=>[slot,{id:slot+'_'+tier,rarity}]));
 const allIcons=new Set();
 for(let tier=1;tier<=11;tier++){
  hero.equipment=items(tier);
  for(const slot of [...SWORDSMAN_ARMOR_SLOTS,'weapon']){
   const item=slot==='weapon'?{id:'weapon_warrior_'+tier,rarity:'common'}:hero.equipment[slot],def=ITEM_DEFS[item.id];
   const icon=fittedWarriorItemArt(item,def,'warrior');
   assert.equal(icon.key,'tier-'+tier+'-'+slot);
   assert.ok(icon.shape.includes(SWORDSMAN_TIER_URL));
   assert.deepEqual(icon,fittedWarriorItemArt({...item,rarity:'legendary'},def,'warrior'));
   if(slot!=='weapon')assert.equal(fittedWarriorItemArt(item,def,'archer'),null);
   allIcons.add(icon.shape);
  }
  for(const direction of SWORDSMAN_DIRECTIONS)for(const pace of ['walk','run',null])for(const phase of [.05,.43,.83]){
   const pose=swordsmanPose(direction,'idle',pace,phase,entry.scale);
   assert.deepEqual([...armor.update(direction,pose.anchors,{})],SWORDSMAN_ARMOR_SLOTS);
   assert.equal(armor.visibleParts,14);
   assert.ok(armor.getImages().every(i=>['x','y','displayWidth','displayHeight','rotation'].every(k=>Number.isFinite(i[k]))&&i.displayWidth>0&&i.displayHeight>0));
  }
 }
 assert.equal(allIcons.size,55);
 assert.equal(Object.keys(frames).length,99);
 hero.equipment={chest:{id:'chest_3',rarity:'common'},gloves:{id:'gloves_8',rarity:'legendary'},boots:{id:'boots_0'}};
 const a=swordsmanPose('se','idle',null,0,entry.scale).anchors;
 assert.deepEqual([...armor.update('se',a,{})],['chest','gloves']);
 assert.ok(armor.nodes.chest.frame.name.startsWith('armor/3/'));
 assert.ok(armor.nodes['bracer-left'].frame.name.startsWith('armor/8/'));
 assert.equal(armor.nodes['boot-left'].visible,false);
 assert.equal(armor.nodes.waist.visible,false);
 armor.destroy();
});
