const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const viewport={width:844,height:390};
  const page=await browser.newPage({...devices['Pixel 7'],viewport,screen:viewport});
  await page.goto(external||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('NearestNPCQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden);
  const two=await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),c=s.regionContent;
   const town=c.towns.find(t=>t.id===c.capital.townId);
   s.world.load({region:c.id,...town.spawn});
   const ns=s.world.npcResidents();
   for(const a of ns)for(const b of ns){
    const d=Math.hypot(a.x-b.x,a.y-b.y);
    if(a.id===b.id||d>160||d<38||!s.world.isWalkable(a.x,a.y)||!s.world.isWalkable(b.x,b.y))continue;
    s.hero.x=a.x;s.hero.y=a.y;s.world.update();
    if(s.npcPanel.nearest()?.id===a.id)return {first:a.id,second:b.id,x:a.x,y:a.y};
   }
   throw Error('Could not find two nearby services');
  });
  await openNpc(page,two.first);
  assert.equal(await page.locator('.npc-selector').count(),0);
  await page.locator('[data-npc-close]').tap();
  await openNpc(page,two.second);
  assert.equal(await page.locator('.npc-selector').count(),0);
  assert.ok(await page.evaluate(two=>{const h=Auralis.game.scene.getScene('world').hero;return Math.hypot(h.x-two.x,h.y-two.y)>2;},two),'The real joystick moved toward the second resident.');
  console.log('PASS: moved to a second NPC with the real joystick; no NPC-switch selector.');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
