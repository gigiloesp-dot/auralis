import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {itemArt,itemSummary} from '../js/ui/itemPresentation.js';
import {ITEM_DEFS} from '../js/equipment/items.js';
import {itemIcon} from '../js/ui/itemIcons.js';
import {nextStarterGift} from '../js/systems/starterGift.js';
import {ASSASSIN_WARDROBE_DIR,ASSASSIN_A_DAGGERS,ASSASSIN_A_PIECES} from '../js/characters/AssassinStarterWardrobe.js';
import {drawAssassinDaggerA,drawAssassinDaggerHilt,restingAssassinDaggers} from '../js/characters/animations/assassinStarterDaggers.js';
const node=()=>({dataset:{},children:[],style:{},append(...children){this.children.push(...children);}});
globalThis.document={createElement:node};
const classes=['archer','assassin','mage','warrior','cannoneer','paladin'];
test('exact four independent garment frames cover every current body pose',()=>{
 const {textures}=JSON.parse(readFileSync(ASSASSIN_WARDROBE_DIR+'atlas.json'));
 const frames=new Map();
 for(const tex of textures){
  assert.ok(existsSync(ASSASSIN_WARDROBE_DIR+tex.image));
  assert.ok(tex.size.w<=1024&&tex.size.h<=1024);
  for(const entry of tex.frames){
   assert.ok(!frames.has(entry.filename));frames.set(entry.filename,entry);
   assert.ok(entry.frame.x+entry.frame.w<=tex.size.w&&entry.frame.y+entry.frame.h<=tex.size.h);
   assert.ok(entry.spriteSourceSize.x+entry.frame.w<=entry.sourceSize.w&&entry.spriteSourceSize.y+entry.frame.h<=entry.sourceSize.h);
  }
 }
 const dirs=['e','se','s','sw','w','nw','n','ne'];
 const names=[
  ...['idle','run-a','run-b','attack'].flatMap(b=>dirs.map(d=>'base/'+b+'/'+d)),
  ...Array.from({length:320},(_,i)=>'gait/'+i),
  ...Array.from({length:504},(_,i)=>'combo/'+i),
 ];
 assert.equal(frames.size,4*names.length);
 for(const name of names)for(const slot of Object.keys(ASSASSIN_A_PIECES)){
  const f=frames.get(slot+'/'+name);
  assert.ok(f,slot+'/'+name);
  const family=name.split('/')[0];
  assert.deepEqual(f.sourceSize,family==='base'?{w:96,h:128}:family==='gait'?{w:80,h:112}:{w:128,h:112});
 }
});
test('the existing starter chest grants the five A pieces with unchanged IDs and stats',()=>{
 const ids=nextStarterGift({classId:'assassin',level:1}).items.map(i=>i.id);
 assert.deepEqual(ids,['chest_0','gloves_0','pants_0','boots_0',ASSASSIN_A_DAGGERS]);
 for(const id of ids)assert.equal(ITEM_DEFS[id].level,1);
 assert.equal(ITEM_DEFS[ASSASSIN_A_DAGGERS].kind,'daggers');
 for(const c of classes.filter(c=>c!=='assassin')){
  const other=nextStarterGift({classId:c,level:1}).items.map(i=>i.id);
  assert.deepEqual(other.slice(0,4),ids.slice(0,4));
  assert.notEqual(other.at(-1),ASSASSIN_A_DAGGERS);
 }
});
test('matching bag/equipment/item-summary art, independently for each piece and all locales',()=>{
 for(const [slot,ids] of [...Object.entries(ASSASSIN_A_PIECES),['weapon',[ASSASSIN_A_DAGGERS]]]){
  const item={id:ids[0],rarity:'common',quantity:1};
  const bag=itemArt(item,undefined,'assassin').innerHTML;
  assert.ok(bag.includes('data-fitted-art="assassin-'+(slot==='weapon'?'daggers-a':slot)+'"'));
  for(const language of ['ru','en','es'])assert.equal(itemSummary(item,{classId:'assassin',language}).children[0].innerHTML,bag);
  if(ids[1])assert.equal(itemArt({...item,id:ids[1]},undefined,'assassin').innerHTML,bag);
  if(slot!=='weapon'){
   for(const c of classes.filter(c=>c!=='assassin'&&c!=='archer'))assert.equal(itemArt(item,undefined,c).innerHTML,itemIcon(item,ITEM_DEFS[item.id]));
   const higher={id:slot+'_1',rarity:'rare'};
   assert.equal(itemArt(higher,undefined,'assassin').innerHTML,itemIcon(higher,ITEM_DEFS[higher.id]));
  }
 }
});
test('the paired straight blade art has a steel edge, bronze crossguard and wood grip at the existing visual reach',()=>{
 const calls=[];let g={};
 for(const fn of ['fillStyle','lineStyle','beginPath','moveTo','lineTo','closePath','fillPath','strokePath'])
  g[fn]=(...x)=>{calls.push([fn,...x]);return g;};
 drawAssassinDaggerA(g,19.2,80);
 assert.ok(calls.some(([f,a])=>f==='fillStyle'&&a===0xb7aa9c));
 assert.ok(calls.some(([f,a,b])=>f==='lineStyle'&&b===0xc69a63));
 assert.ok(calls.some(([f,a,b])=>f==='lineStyle'&&b===0x69513e));
 assert.ok(calls.some(([f,a,b])=>f==='lineTo'&&a===19.2&&b===0));
});

test('hilt occlusion can leave steel visible without drawing any wood over the palm',()=>{
 const calls=[];const g={};for(const fn of ['fillStyle','lineStyle','beginPath','moveTo','lineTo','closePath','fillPath','strokePath'])
  g[fn]=(...x)=>{calls.push([fn,...x]);return g;};
 drawAssassinDaggerA(g,19.2,80,false);
 assert.ok(calls.some(([f,a])=>f==='fillStyle'&&a===0xb7aa9c));
 assert.ok(!calls.some(([f,a,b])=>f==='lineStyle'&&b===0x69513e));
 calls.length=0;drawAssassinDaggerHilt(g,80);
 assert.ok(calls.some(([f,a,b])=>f==='lineStyle'&&b===0x69513e));
 assert.ok(!calls.some(([f])=>f==='fillStyle'));
 for(const [d,rx,lx] of [['s',-14,13],['n',13,-14]]){
  const [a,b]=restingAssassinDaggers(d,{x:rx},{x:lx});
  assert.equal(Math.sign(Math.cos(a)),Math.sign(rx));assert.equal(Math.sign(Math.cos(b)),Math.sign(lx));
  assert.ok(Math.sin(a)>.97&&Math.sin(b)>.97);
 }
 assert.equal(restingAssassinDaggers('e',{x:-14},{x:13}),null);
});
