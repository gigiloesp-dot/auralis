import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const input=process.env.AURALIS_MONSTER_TEST_SOURCE;
if(!input)throw Error('AURALIS_MONSTER_TEST_SOURCE required');
const source=pathToFileURL(resolve(input)+'/');

const {getRegionContent}=await import(new URL('game/js/world/regionContent.js',source));
const {monsterDescriptors}=await import(new URL('game/js/monsters/MonsterStream.js',source));
const ids=['forest','north','ancient','desert'];
const load=async(enabled)=>{
 process.env.AURALIS_MONSTER_ACTIVATION_GRID=enabled?'1':'0';
 return (await import(new URL('server/sharedMonsters.mjs?grid='+Number(enabled),source))).createSharedMonsters;
};
const base=await load(false),fast=await load(true);
const rooms=ids.map(getRegionContent);
const candidates=rooms.map(c=>monsterDescriptors(c).filter(p=>p.x>100&&p.y>100&&p.x<c.width-100&&p.y<c.height-100).slice(0,800));
const sample=(make,turns=24)=>{
 let time=100000;
 const mons=make({now:()=>time,snapshotGrid:true});
 for(const c of rooms)mons.activate(c);
 let ms=0;const digest=createHash('sha256');let strikes=0,effects=0;
 for(let i=0;i<turns;i++){
  time+=104;
  for(const [j,c] of rooms.entries()){
   const p=candidates[j];
   const players=Array.from({length:25},(_,k)=>{
    const anchor=p[((k*37+Math.floor(i/8)*61)%p.length)];
    return {id:'test-'+k,x:anchor.x+(i%5-2)*17,y:anchor.y+(i%7-3)*13,hp:(k%9===0?0:10000),combatant:{level:56}};
   });
   if(i%4===0){
    const hero=players[1];
    const hit=mons.peekView(c,{x:hero.x,y:hero.y,radius:180}).find(x=>x.hp>0);
    if(hit){
     const result=mons.resolveStrike(c,{id:hit.id,life:hit.life,attacker:hero.id,damage:i%8===0?37:100000,pose:hero});
     digest.update(JSON.stringify(result));
    }
   }
   if(i===turns-1)players.push({id:'outside',x:1e301,y:-1e301,hp:0});
   const began=performance.now();
   mons.step(c,players,(target,monster,t,hit)=>{
    strikes++;if(hit)effects++;
    digest.update(JSON.stringify([target.id,monster.post.id,t,hit??null]));
   },true);
   ms+=performance.now()-began;
   const views=[players[1],players[14],players[21]].flatMap(x=>mons.peekView(c,x,true));
   digest.update(JSON.stringify(views));
  }
 }
 return {ms,sum:digest.digest('hex'),strikes,effects};
};
const results=[];
for(let i=0;i<3;i++){
 const row={};for(const flag of i%2?[1,0]:[0,1])row[flag?'fast':'base']=sample(flag?fast:base);
 assert.equal(row.base.sum,row.fast.sum);assert.equal(row.base.strikes,row.fast.strikes);assert.equal(row.base.effects,row.fast.effects);results.push(row);
}
console.log(JSON.stringify({scenes:rooms.length,players:100,ticks:24,results}));
