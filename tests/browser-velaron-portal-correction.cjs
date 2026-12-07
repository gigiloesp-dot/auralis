const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(server.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('VelaronQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.dungeonPanel&&document.querySelector('#world-loading')?.hidden);
  await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.hero.level=56;s.hero.hp=s.hero.maxHp;s.world.load({region:'forest',x:8187,y:12567});});
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').interactions?.current?.target?.id==='forest-teleporter'||document.querySelector('.npc-interact.active-interaction')?.textContent.includes('Телепорт'));
  const check=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),c=s.cameras.main;
   const objects=[...s.world.chunkWorld.chunks.values()].flatMap(chunk=>chunk.objects);
   const arch=objects.filter(o=>o.getData?.('settlementPortal')==='forest-teleporter');
   const [gold]=arch,at=s.project(8163,12539);
   if(!gold?.list.some(o=>o.texture?.key==='portal-stone-gold')||gold.x!==at.x||gold.y!==at.y)throw Error('Incorrect gold portal');
   const pos=c.matrix.transformPoint(gold.x-c.scrollX,gold.y-c.scrollY-46),rect=s.game.canvas.getBoundingClientRect();
   return {count:arch.length,x:rect.x+pos.x*rect.width/c.width,y:rect.y+pos.y*rect.height/c.height};
  });
  assert.equal(check.count,1);
  if(process.env.PORTAL_SCREENSHOT)await p.screenshot({path:process.env.PORTAL_SCREENSHOT,type:'jpeg',quality:81});
  await p.touchscreen.tap(check.x,check.y);
  const option=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{npcTravelOptions}=await import('/js/world/npcTravel.js');
   return npcTravelOptions(s.hero,s.regionContent.npcs.find(n=>n.id==='forest-teleporter')).find(n=>n.region==='north'&&n.home);
  });
  await p.locator('[data-travel-receiver="'+option.id+'"]').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='north'&&document.querySelector('#world-loading')?.hidden);
  assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.x,h.y];}),[option.x,option.y]);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile world touch: exact gold portal location, single arch, intercity menu and northern arrival');
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
