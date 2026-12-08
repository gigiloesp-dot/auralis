const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const publicUrl=process.env.AURALIS_URL;
 const server=publicUrl?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(publicUrl||server.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('BossBalanceQA');
  await p.locator('.menu-content>button.primary').tap();
  const ready=()=>p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.dungeonPanel&&document.querySelector('#world-loading')?.hidden);
  await ready();
  await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js');
   const camp=getRegionContent('forest').camps.find(c=>c.id==='forest-starter-wolves'),d=camp.spawns[0];
   s.world.load({region:'forest',x:d.x,y:d.y});
  });
  await ready();
  assert.ok(await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),camp=s.regionContent.camps.find(c=>c.id==='forest-starter-wolves'),d=camp.spawns[0];
   const {monsterKind}=await import('/js/monsters/monsters.js');
   s.monsters.stream.update();
   const m=s.monsters.monsters.find(x=>x.id===d.id),prior=monsterKind(d);
   if(m?.maxHp!==Math.round(prior.hp*.75)||m?.attack!==prior.attack)throw Error('Incorrect live small forest monster HP or attack');
   return true;
  }));
  await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{dungeonDefinition}=await import('/js/dungeons/dungeonData.js'),d=dungeonDefinition('dungeon3');
   s.hero.level=20;s.hero.hp=s.hero.maxHp;s.world.load({region:'forest',x:d.x,y:d.y});
  });
  await p.locator('.dungeon-interact.active-interaction').tap();
  await p.getByRole('button',{name:'Сложная',exact:true}).tap();await ready();
  assert.ok(await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),c=s.regionContent,[boss]=c.bosses;
   const {monsterKind}=await import('/js/monsters/monsters.js');
   Object.assign(s.hero,{x:boss.x-60,y:boss.y});
   const at=s.project(s.hero.x,s.hero.y);s.cameras.main.centerOn(at.x,at.y);
   s.world.chunkWorld.update(s.hero,undefined,true);s.monsters.stream.update();
   const m=s.monsters.monsters.find(x=>x.id===boss.id),prior=monsterKind(boss,'north');
   if(c.id!=='dungeon:dungeon3:hard'||prior.hp!==43350||m?.hp!==17340||m.maxHp!==17340||m.attack!==prior.attack/2.5)throw Error('Incorrect live boss HP/attack');
   return true;
  }));
  await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world');
   s.hero.level=56;
   s.world.load({region:'forest',x:2280,y:1220});s.world.update();
  });
  await ready();
  await p.locator('.world-travel').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.regionContent?.id==='arena'&&document.querySelector('#world-loading')?.hidden);
  assert.ok(await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),c=s.regionContent,[boss]=c.bosses;
   const {monsterKind}=await import('/js/monsters/monsters.js');
   Object.assign(s.hero,{x:boss.x-60,y:boss.y});
   const at=s.project(s.hero.x,s.hero.y);s.cameras.main.centerOn(at.x,at.y);
   s.world.chunkWorld.update(s.hero,undefined,true);s.monsters.stream.update();
   const m=s.monsters.monsters.find(x=>x.id===boss.id),prior=monsterKind(boss,'north');
   if(c.id!=='arena'||m?.maxHp!==prior.hp||m?.attack!==prior.attack/2.5)throw Error('Incorrect live Arena Master HP/attack');
   return true;
  }));
  assert.deepEqual(errors,[]);
  console.log('PASS mobile first map: Forest starter HP −25%; hard dungeon and Lv56 Arena Master: prior HP preserved, attack divided by 2.5');
 }finally{await browser.close();await server?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
