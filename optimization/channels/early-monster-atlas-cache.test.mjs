import {test} from 'node:test';
import {EventEmitter} from 'node:events';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import {ActorTextureCache} from '../game/js/assets/ActorTextureCache.js';
import {warmVisibleMonsterAtlases} from '../game/js/assets/visibleMonsterAtlasWarmup.js';
import {getRegionContent} from '../game/js/world/regionContent.js';

const entry=key=>({key,url:'assets/'+key+'.webp',atlasURL:'assets/'+key+'.json'});
function setup(){
 const values=new Map(),textures=new EventEmitter(),load=new EventEmitter(),queued=[];
 Object.assign(textures,{get:k=>values.get(k),exists:k=>values.has(k),remove:k=>values.delete(k),addAtlas(k){
  values.set(k,{source:[{width:128,height:128}]});this.emit('addtexture-'+k);
 }});
 Object.assign(load,{atlas:(...args)=>queued.push(args),isLoading:()=>true,start(){}});
 return {cache:new ActorTextureCache({load,textures},{idleCount:1}),textures,load,queued};
}
test('real atlas resolves independently of unrelated Phaser loader completion',async()=>{
 const {cache,textures,queued}=setup();
 const a=cache.acquire(entry('wolf')),b=cache.acquire(entry('wolf'));
 assert.equal(queued.length,1);textures.addAtlas('wolf');
 assert.equal(await a.ready,true);assert.equal(await b.ready,true);
 a.release();b.release();assert.equal(cache.diagnostics.actorIdleAtlases,1);
 const reused=cache.acquire(entry('wolf'));assert.equal(await reused.ready,true);assert.equal(queued.length,1);
 reused.release();cache.destroy();assert.equal(textures.listenerCount('addtexture-wolf'),0);assert.equal(textures.exists('wolf'),false);
});
test('early fetch/decode supplies the same atlas to incoming actors only once',async t=>{
 const originalImage=globalThis.Image,originalFetch=globalThis.fetch;
 let decoded=0,requests=0;
 globalThis.Image=class {async decode(){decoded++;}};
 globalThis.fetch=async p=>{requests++;return p.endsWith('.json')?Response.json({frames:{}}):new Response(new Blob(['fixture']));};
 t.after(()=>{globalThis.Image=originalImage;globalThis.fetch=originalFetch;});
 const {cache,queued}=setup();cache.preloading=true;
 const incoming=cache.acquire(entry('wolf'),{earlyAtlas:true});
 const actor=cache.acquire(entry('wolf'));incoming.release();
 assert.equal(await actor.ready,true);
 assert.equal(queued.length,0);assert.equal(decoded,1);assert.equal(requests,2);assert.equal(cache.diagnostics.actorAtlasEarlyReady,1);
 actor.release();cache.destroy();
});
test('early failure uses existing path only for actual actors; shutdown aborts registration',async t=>{
 const originalImage=globalThis.Image,originalFetch=globalThis.fetch;
 globalThis.Image=class{async decode(){throw new Error('test decode');}};
 globalThis.fetch=async p=>p.endsWith('.json')?Response.json({frames:{}}):new Response('fixture');
 t.after(()=>{globalThis.Image=originalImage;globalThis.fetch=originalFetch;});
 const {cache,queued,textures}=setup();
 const preview=cache.acquire(entry('preview'),{earlyAtlas:true});
 const incoming=cache.acquire(entry('wolf'),{earlyAtlas:true}),actor=cache.acquire(entry('wolf'));
 assert.equal(await preview.ready,false);await tick();
 assert.deepEqual(queued.map(q=>q[0]),['wolf']);textures.addAtlas('wolf');assert.equal(await actor.ready,true);
 incoming.release();actor.release();cache.destroy();
 const second=setup(),pending=second.cache.acquire(entry('late'),{earlyAtlas:true});
 second.cache.destroy();assert.equal(await pending.ready,false);await tick();
 assert.equal(second.textures.exists('late'),false);assert.equal(second.queued.length,0);
});
test('all four destination lookups prioritize original atlases and release preview leases',()=>{
 for(const [region,x,y,filename] of [['forest',9944,13722,'forestWolf'],['north',16556,17428,'north-species-071'],['ancient',7964,14826,'ancient-species-028'],['desert',1060,11131,'desert-species-003']]){
  const calls=[];let releaseCount=0;
  const release=warmVisibleMonsterAtlases({acquire:(e,mode)=>{assert.equal(mode.earlyAtlas,true);calls.push(e.atlasURL);return {release(){releaseCount++;}};}},getRegionContent(region),{x,y});
  assert.ok(calls.length>0&&calls.length<=2);assert.ok(calls.some(p=>p.endsWith('/'+filename+'.json')));
  release();assert.equal(releaseCount,calls.length);
 }
});
test('without an independent decoder, a speculative preview never extends Phaser boot',async()=>{
 if(typeof globalThis.Image?.prototype.decode==='function')return;
 const {cache,queued}=setup();
 const a=cache.acquire(entry('wolf'),{earlyAtlas:true});
 assert.equal(await a.ready,false);assert.equal(queued.length,0);
 a.release();cache.destroy();
});
