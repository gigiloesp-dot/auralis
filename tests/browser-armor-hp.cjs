const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  const ready=()=>p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.inventoryPanel&&document.querySelector('#world-loading')?.hidden);
  await p.goto(server.url);await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-archer)').tap();await p.locator('input').fill('ArmorHPQA');
  await p.locator('.menu-content>button.primary').tap();await ready();
  await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{maxResources}=await import('/js/systems/attributes.js');
   const h=s.hero;Object.assign(h,{level:56,equipment:{weapon:{id:'weapon_archer_11',rarity:'epic'}},inventory:['chest','pants','gloves','boots'].map(slot=>({id:slot+'_11',rarity:'epic',quantity:1})),hp:640});
   Object.assign(h,maxResources(h));s.refreshHud();s.save();
  });
  await openPausePanel(p,'inventory');
  const bag=p.locator('#inventory-panel');
  for(const [i,slot] of ['chest','pants','gloves','boots'].entries()){
   await bag.locator('[data-bag-slot="0"]').tap();
   if(i===0)assert.match(await bag.locator('.item-detail').innerText(),/Макс\. ОЗ.+879/);
   await bag.getByRole('button',{name:'Надеть',exact:true}).tap();
   assert.equal(await p.evaluate(slot=>Auralis.game.scene.getScene('world').hero.equipment[slot]?.id,slot),slot+'_11');
  }
  assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.hp,h.maxHp];}),[640,3342]);
  await bag.locator('.inventory-heading button').tap();await resumeGame(p);
  assert.match(await p.locator('#hptext').innerText(),/\/\s*3342/);
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'ArmorHPQA'}).locator('button.primary').tap();await ready();
  assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.maxHp),3342);
  assert.match(await p.locator('#hptext').innerText(),/\/\s*3342/);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile bag stats, four real equip actions, HP ceiling HUD and reload');
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
