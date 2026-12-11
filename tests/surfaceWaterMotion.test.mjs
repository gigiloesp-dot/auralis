import {test} from 'node:test';
import assert from 'node:assert/strict';
import {REGIONS} from '../js/world/worldData.js';
import {buildRiverhavenCitadel,citadelWater} from '../js/world/riverhavenCitadel.js';
import {channelHalfWidth,channelX,oasisBridge} from '../js/world/regionalBridges.js';
import {chunkWaterRipples,SurfaceWaterMotion} from '../js/world/render/SurfaceWaterMotion.js';

const chunk=(x,y)=>({x,y,width:512,height:512});
const chunkAt=(x,y)=>chunk(Math.floor(x/512)*512,Math.floor(y/512)*512);
const fixture=id=>({...REGIONS[id],river:id==='desert'?false:REGIONS[id].river,wideRiverRevision:1});

test('each regional channel has continuous motion safe inside the painted banks',()=>{
 for(const id of ['forest','north','ancient','desert']){
  const content=fixture(id),y=id==='desert'?oasisBridge(content).y:5200,x=channelX(content,y);
  const c=chunkAt(x,y);
  const ripples=[c,chunk(c.x-512,c.y),chunk(c.x+512,c.y)].flatMap(k=>chunkWaterRipples(content,k)).filter(r=>r.kind==='flow');
  assert.ok(ripples.length>12,id);
  assert.equal(new Set(ripples.map(r=>r.phase)).size,3);
  for(const r of ripples)for(const p of r.points)for(const dy of [-8,0,8]){
   assert.ok(Math.abs(p.x-channelX(content,p.y+dy))<channelHalfWidth(content,p.y+dy),id);
  }
  assert.deepEqual(chunkWaterRipples(content,chunk(0,0)),[],id);
 }
});

test('all oasis pools, citadel moat and the fountain have matching glints',()=>{
 const desert=fixture('desert');
 for(const [x,y] of [[1957.5,1560],[12140,7320],[7695,16560]]){
  assert.ok(chunkWaterRipples(desert,chunkAt(x,y)).some(r=>r.kind==='pool'),x);
 }
 const content=buildRiverhavenCitadel(fixture('forest'),{id:'riverhaven',x:5200,y:5000});
 const ripples=chunkWaterRipples(content,chunkAt(5780,5000)).filter(r=>r.kind==='pool');
 assert.ok(ripples.length>10);
 for(const ripple of ripples)for(const p of ripple.points)assert.ok(citadelWater(content.riverhavenCitadel,p.x,p.y));
 const fountain=content.capitalProps.map(p=>p.decoration).find(p=>p.kind==='capitalFountain'), c=chunkAt(fountain.x,fountain.y);
 const jets=chunkWaterRipples(content,{...c,decorations:[fountain]}).filter(r=>r.kind==='jet');
 assert.equal(jets.length,30);
 assert.ok(jets.every(r=>r.screen&&r.depth>fountain.contactDepth));
});

test('only the painted cistern’s liquid basin receives interior ripple geometry',()=>{
 const room={x:100,y:100,width:180,height:240};
 const content={id:'desert',width:512,height:512,dungeon:true,dungeonId:'dungeon13',rooms:[room],walkableRects:[room]};
 const basin=chunkWaterRipples(content,chunk(0,0));
 assert.equal(basin.length,3);
 assert.deepEqual(chunkWaterRipples({...content,dungeonId:'dungeon16'},chunk(0,0)),[]);
 assert.deepEqual(chunkWaterRipples({...content,arena:true},chunk(0,0)),[]);
});

test('streamed nodes never redraw geometry per tick, honor reduced motion and tear down',()=>{
 const nodes=[];
 const scene={time:{now:0},add:{graphics(){
  const o={draws:0,setDepth(depth){this.depth=depth;return this;},setAlpha(a){this.alpha=a;return this;},
    setPosition(x,y){this.xy=[x,y];return this;},lineStyle(){return this;},strokePoints(){this.draws++;return this;},
    destroy(){this.gone=true;}};
  nodes.push(o);return o;
 }}};
 const media={matches:false};
 const content=fixture('north'),y=5200,x=channelX(content,y),c=chunkAt(x,y);
 const motion=new SurfaceWaterMotion(scene,content,{media});
 motion.addChunk('water',c);motion.addChunk('water',c);motion.addChunk('land',chunk(0,0));
 assert.ok(nodes.length>0&&nodes.length<=3);
 const draws=nodes.reduce((n,o)=>n+o.draws,0), alpha=nodes.map(o=>o.alpha), xy=nodes.map(o=>o.xy);
 motion.update(100);motion.update(750);
 assert.notDeepEqual(nodes.map(o=>o.alpha),alpha);
 assert.notDeepEqual(nodes.map(o=>o.xy),xy);
 assert.equal(nodes.reduce((n,o)=>n+o.draws,0),draws);
 media.matches=true;motion.update(800);
 assert.ok(nodes.every(n=>n.alpha===.36&&n.xy.every(v=>v===0)));
 motion.update(2500);assert.ok(nodes.every(n=>n.alpha===.36));
 motion.removeChunk('water');
 assert.ok(nodes.every(n=>n.gone));
 assert.equal(motion.chunks.size,0);
 motion.addChunk('water',c);motion.destroy();
 assert.ok(nodes.every(n=>n.gone));
 assert.equal(motion.chunks.size,0);
});
