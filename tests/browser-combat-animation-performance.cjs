const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions}=require('./browserHarness.cjs');

const summary=values=>{
 const sorted=[...values].sort((a,b)=>a-b),p=q=>+(sorted[Math.min(sorted.length-1,Math.floor(sorted.length*q))]||0).toFixed(2);
 return {samples:sorted.length,p50:p(.5),p95:p(.95),max:p(1)};
};
async function sample(browser,url,label){
 const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:740,height:320},screen:{width:740,height:320}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-archer)').tap();
  await p.locator('input').fill('CombatAnimationQA');
  await p.locator('.menu-content>button.primary').tap();
  const ready=()=>Auralis.game.scene.getScene('world')?.world && document.querySelector('#world-loading')?.hidden;
  await p.waitForFunction(ready,null,{timeout:85000});
  const setup=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world');
   const {getRegionContent}=await import('/js/world/regionContent.js');
   const {createCharacter}=await import('/js/characters/Character.js');
   const desert=getRegionContent('desert');
   const spawn=desert.camps.flatMap(c=>c.spawns).find(m=>m.speciesId==='desert-species-023'&&m.level===56);
   if(!spawn)throw Error('Missing Lv56 mantis spawn');
   const equip=Object.fromEntries(['chest','pants','boots','gloves','weapon'].map(k=>[k,{id:k==='weapon'?'weapon_archer_11':k+'_11',rarity:'epic',quantity:1}]));
   Object.assign(s.hero,createCharacter({classId:'archer',level:56,region:'desert',x:spawn.x-70,y:spawn.y-65,equipment:equip}));
   s.hero.hp=s.hero.maxHp=100000;
   await s.withWorldLoading('desert',()=>s.world.load());
   return spawn.id;
  });
  await p.waitForFunction(ready,null,{timeout:85000});
  // Let all local atlas requests and the render loop settle before comparison.
  await p.waitForFunction(id=>{const s=Auralis.game.scene.getScene('world');return s.rig.paintedActive&&s.monsters.monsters.find(m=>m.id===id)?.paintedActive;},setup,{timeout:45000});
  const run=await p.evaluate(async id=>{
   const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters.find(x=>x.id===id);
   if(!m?.active||s.monsters.safe())throw Error('Expected live active desert fight outside town');
   const callbacks={monster:[],hero:[]},textures=[],observed={monster:[],hero:[]};
   const ms=s.monsters,rig=s.rig,orig=ms.update,death=rig.updateDeath;
   let phase='wait';
   ms.update=function(...args){const start=performance.now();try{return orig.apply(this,args);}finally{if(phase==='monster')callbacks.monster.push(performance.now()-start);}};
   if(death)rig.updateDeath=function(...args){const start=performance.now();try{return death.apply(this,args);}finally{if(phase==='hero')callbacks.hero.push(performance.now()-start);}};
   const onTexture=key=>{if(phase!=='wait'&&phase!=='respawn'&&!s.loadingTicket)textures.push(String(key));};
   s.textures.on('addtexture',onTexture);
   const raf=()=>new Promise(requestAnimationFrame);
   const windowFor=async(ms,read,stop)=>{const gaps=[];let last=await raf(),end=last+ms;while(last<end){const t=await raf();if(stop?.())break;gaps.push(t-last);last=t;read?.();}return gaps;};
   await windowFor(350);
   phase='monster';
   const oldHp=m.hp;
   ms.hit(m,oldHp+1000,s.playNow,false,false);
   const deadline=m.dyingUntil;
   const monster=await windowFor((deadline-s.playNow)+35,()=>{if(m.body.visible)observed.monster.push([m.animation?.state||'death',m.body.rotation,m.body.alpha]);});
   if(m.alive||m.hp!==0)throw Error('Monster kill did not apply');
   phase='hero';
   const frozen=[s.hero.x,s.hero.y];
   ms.hurtHero(1e9,s.playNow);
   if(s.hero.hp!==0)throw Error('Hero knockout did not apply');
   const hero=await windowFor(death?1010:515,()=>{if(s.hero.hp===0)observed.hero.push([rig.animationState,rig.poseRoot?.rotation??s.body.rotation,s.hero.x,s.hero.y,rig.painted.currentFrame]);},()=>s.loadingTicket||s.hero.hp>0);
   phase='respawn';
   return {gaps:{monster,hero},callbacks,textures,observed,frozen};
  },setup);
  await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return s.hero.hp>0&&document.querySelector('#world-loading')?.hidden;},null,{timeout:30000});
  assert.ok(run.observed.monster.length>2 && run.observed.hero.length>2, label+' visible animations');
  assert.ok(run.observed.hero.every(x=>x[2]===run.frozen[0]&&x[3]===run.frozen[1]),label+' collision/save position stays planted');
  if(label==='candidate')assert.ok(run.observed.hero.some(x=>Math.abs(x[1])>.35),label+' visible body motion');
  assert.deepEqual(errors,[]);
  return {label,monster:summary(run.gaps.monster),hero:summary(run.gaps.hero),monsterCpu:summary(run.callbacks.monster),heroDeathCpu:summary(run.callbacks.hero),textures:run.textures,monsterStates:[...new Set(run.observed.monster.map(x=>x[0]))],heroFrames:[...new Set(run.observed.hero.map(x=>x[4]))]};
 }finally{await p.close();}
}
(async()=>{
 assert.ok(process.env.AURALIS_URL,'Run against a staged release or master-test URL');
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  if(process.env.AURALIS_BASELINE_URL)console.log(JSON.stringify(await sample(browser,process.env.AURALIS_BASELINE_URL,'baseline')));
  const result=await sample(browser,process.env.AURALIS_URL,'candidate');
  assert.ok(result.monsterStates.includes('death'));
  assert.ok(result.heroDeathCpu.samples>0);
  assert.deepEqual(result.textures.filter(key=>/death|wardrobe|outfit/i.test(key)),[]);
  console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
