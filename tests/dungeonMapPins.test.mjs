import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMapProjection} from '../js/ui/RegionMapArt.js';
import {MapPanel} from '../js/ui/MapPanel.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS,createDungeonContent} from '../js/dungeons/dungeonData.js';
import {CATACOMBS,createCatacombContent} from '../js/dungeons/catacombData.js';

function element(tag,width,height){
 const attrs=new Map(), listeners=new Map();
 return {tag,attrs,children:[],dataset:{},clientWidth:width,clientHeight:height,textContent:'',
  append(...nodes){for(const node of nodes){node.remove();node.parent=this;this.children.push(node);}},
  insertBefore(node,ref){node.remove();node.parent=this;this.children.splice(this.children.indexOf(ref),0,node);},
  replaceChildren(){this.children.length=0;},remove(){if(this.parent){const i=this.parent.children.indexOf(this);if(i>=0)this.parent.children.splice(i,1);this.parent=null;}},
  setAttribute(k,v){attrs.set(k,v);},getComputedTextLength(){return this.textContent.length*4.8;},
  addEventListener(k,fn){listeners.set(k,fn);},fire(k,event={}){listeners.get(k)?.(event);}
 };
}
const descendants=e=>[e,...e.children.flatMap(descendants)];
function render(content,language,width,height){
 const palette={...content,names:content.names||{ru:content.id}},root=element('section',width,height),point=content.spawn||content.entry;
 const panel=Object.assign(Object.create(MapPanel.prototype),{root,scene:{language,regionContent:palette,hero:point,facing:0}});
 panel.render();return {root,all:descendants(root)};
}
test('all 17 dungeon pins project exact landmarks and expose a localized touch/keyboard info card',()=>{
 const orig={document:globalThis.document,visualViewport:globalThis.visualViewport,fetch:globalThis.fetch};
 try{
  // Exercise the real map renderer without depending on the separate map-art decoder.
  globalThis.fetch=async()=>{throw new DOMException('isolated DOM check','AbortError');};
  globalThis.visualViewport={width:844,height:390};
  globalThis.document={createElement:n=>element(n,844,390),createElementNS:(_,n)=>element(n,844,390)};
  for(const size of [[844,390],[640,320]])for(const language of ['ru','en','es']){
   for(const region of ['forest','north','ancient','desert']){
    const dungeons=DUNGEONS.filter(d=>d.region===region),content={...getRegionContent(region),dungeons};
    const {all}=render(content,language,...size);
    const pins=all.filter(n=>n.attrs.has('data-dungeon-pin')),card=all.find(n=>n.className==='map-dungeon-info');
    assert.equal(pins.length,dungeons.length);assert.equal(card.dataset.selected,'false');
    for(const d of dungeons){
     const pin=pins.find(n=>n.attrs.get('data-dungeon-pin')===d.id),p=makeMapProjection(content,...size).point(d);
     assert.equal(pin.attrs.get('transform'),`translate(${p.x} ${p.y})`);
     assert.equal(pin.attrs.get('role'),'button');assert.equal(pin.attrs.get('tabindex'),'0');
     assert.ok(pin.attrs.get('aria-label').startsWith(d.names[language]));
     assert.equal(pin.children.find(n=>n.tag==='circle').attrs.get('r'),'20');
     pin.fire('click');assert.equal(pin.attrs.get('aria-pressed'),'true');assert.equal(card.dataset.selected,'true');
     assert.equal(card.children[1].children[0].textContent,d.names[language]);
     assert.match(card.children[1].children[1].textContent,new RegExp(d.level+'$'));
     let stopped=false;pin.fire('keydown',{key:'Enter',preventDefault(){stopped=true;}});
     assert.ok(stopped);assert.equal(pin.attrs.get('aria-pressed'),'false');assert.equal(card.dataset.selected,'false');
    }
    assert.ok(!all.some(n=>['enemy','monster','boss','camp','objective'].includes(n.attrs.get('data-map-kind'))));
   }
  }
  const {all}=render(createDungeonContent('dungeon1'),'ru',844,390);
  assert.ok(all.some(n=>n.attrs.get('data-map-kind')==='exit'));
  assert.ok(!all.some(n=>n.attrs.has('data-dungeon-pin')||n.className==='map-dungeon-info'));
 }finally{Object.assign(globalThis,orig);}
});

test('all dungeon maps draw one exact floor footprint and no road cap overlay; city road branches share one layer',()=>{
 const orig={document:globalThis.document,visualViewport:globalThis.visualViewport,fetch:globalThis.fetch};
 try{
  globalThis.fetch=async()=>{throw new DOMException('isolated DOM check','AbortError');};
  globalThis.visualViewport={width:844,height:390};
  globalThis.document={createElement:n=>element(n,844,390),createElementNS:(_,n)=>element(n,844,390)};
  const instances=[
   ...[...DUNGEONS.map(d=>d.id),'viper-keep','gala-sanctum'].flatMap(id=>['easy','medium','hard'].map(mode=>createDungeonContent(id,mode))),
   ...CATACOMBS.flatMap(d=>[1,2,3,4,5].map(floor=>createCatacombContent(d.id,floor)))
  ];
  for(const content of instances){
   const {all}=render(content,'ru',844,390),floors=all.filter(n=>n.attrs.get('data-map-kind')==='floor');
   assert.equal(floors.length,1,content.id);assert.equal(floors[0].tag,'path');
   assert.equal(floors[0].attrs.get('fill-rule'),'nonzero');
   assert.equal(floors[0].attrs.get('d').match(/M/g).length,content.walkableRects.length);
   assert.equal(all.filter(n=>n.attrs.has('data-map-floor-edge')).length,1);
   assert.ok(!all.some(n=>n.attrs.get('data-map-kind')==='road'),content.id);
  }
  for(const region of ['forest','north','ancient','desert']){
   const {all}=render(getRegionContent(region),'ru',844,390);
   const casing=all.find(n=>n.attrs.get('data-map-road-layer')==='outline'),
    surface=all.find(n=>n.attrs.get('data-map-road-layer')==='surface');
   assert.ok(all.indexOf(casing)<all.indexOf(surface));
   assert.ok(casing.children.length>0&&casing.children.length===surface.children.length);
   assert.equal(new Set(surface.children.map(n=>n.attrs.get('stroke'))).size,1);
   assert.ok(surface.children.every(n=>!n.attrs.has('opacity')));
  }
 }finally{Object.assign(globalThis,orig);}
});
