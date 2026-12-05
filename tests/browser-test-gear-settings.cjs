const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions}=require('./browserHarness.cjs');
const local=process.env.AURALIS_URL;
if(!local)throw Error('Set AURALIS_URL to the HTTP staged build on 127.0.0.1.');
const devHost='auralis-master-test.alertpine18.chatgpt.site';
const dev=new URL(local);dev.hostname=devHost;dev.protocol='https:';
(async()=>{
 const b=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route(url=>url.hostname===devHost,async route=>{
   const url=new URL(route.request().url()),fixture=new URL(url.pathname+url.search,local);
   await route.fulfill({response:await p.request.get(fixture.href)});
  });
  const openSettings=async()=>{
   await p.locator('#pause-btn').tap();await p.locator('[data-pause-action=settings]').tap();
   await p.locator('[data-gear-test] summary').tap();
  };
  const submit=selector=>p.locator('[data-gear-test-action='+selector+']').tap();
  const select=(name,value)=>p.locator('[data-gear-test-select='+name+']').selectOption(value);
  function openSave(name){return p.locator('.slot-row').filter({hasText:name}).locator('button.primary').tap();}
  await p.goto(dev.href);
  await p.locator('[data-menu-action=settings]').tap();
  assert.equal(await p.locator('[data-gear-test]').count(),0,'no saved character testing from home');
  await p.locator('.menu-content>button').last().tap();
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-assassin)').tap();await p.locator('input').fill('TestGearQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.locator('#world-loading').waitFor({state:'hidden'});
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  const before=await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {level:h.level,equipment:h.equipment,inventory:h.inventory,quests:h.quests};});
  const otherSlot=await p.evaluate(()=>localStorage.getItem(Auralis.Save.key(2)));
  await openSettings();
  await select('slot','weapon');
  assert.ok(!(await p.locator('[data-gear-test-select=item] option').evaluateAll(o=>o.map(x=>x.value))).some(v=>v.startsWith('weapon_mage')));
  await select('item','weapon_assassin_0');
  assert.ok(!(await p.locator('[data-gear-test-select=rarity] option').evaluateAll(o=>o.map(x=>x.value))).includes('legendary'));
  await submit('boost');
  assert.equal(await p.locator('[data-gear-test-action=boost]').isDisabled(),true);
  await select('item','weapon_assassin_11');await select('rarity','legendary');
  assert.equal(await p.locator('.test-gear-preview [data-fitted-art]').getAttribute('data-fitted-art'),'assassin-weapon-tier-11');
  await submit('give');await select('slot','chest');await select('item','chest_11');await select('rarity','epic');await submit('give');
  await p.reload();await p.locator('[data-menu-action=continue]').tap();await openSave('TestGearQA');
  await p.locator('#world-loading').waitFor({state:'hidden'});
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  const saved=await p.evaluate(()=>{const slot=Auralis.Save.activeSlot;const h=Auralis.Save.load(slot);return {level:h.level,gear:h.inventory.filter(i=>i.id.endsWith('_11')),equipment:h.equipment,other:localStorage.getItem(Auralis.Save.key(2))};});
  assert.equal(saved.level,56);assert.deepEqual(saved.equipment,before.equipment);assert.equal(saved.other,otherSlot);
  assert.equal(saved.gear.length,2);assert.equal(saved.gear[0].id,'weapon_assassin_11');assert.equal(saved.gear[0].rarity,'legendary');assert.ok(saved.gear[0].affix);
  assert.equal(saved.gear[1].id,'chest_11');assert.equal(saved.gear[1].rarity,'epic');
  await openSettings();p.once('dialog',d=>d.accept());await submit('restore');
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero?.level===1&&Auralis.menu.page==='pause');
  await p.locator('#world-loading').waitFor({state:'hidden'});
  const restored=await p.evaluate(()=>{const h=Auralis.Save.load();return {level:h.level,equipment:h.equipment,inventory:h.inventory,quests:h.quests};});
  assert.deepEqual(restored,before);
  await p.goto(local);
  await p.locator('[data-menu-action=new]').tap();await p.locator('input').fill('NormalGearQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.locator('#world-loading').waitFor({state:'hidden'});
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  await p.locator('#pause-btn').tap();await p.locator('[data-pause-action=settings]').tap();
  assert.equal(await p.locator('[data-gear-test]').count(),0,'never mount on non-test host');
  const denied=await p.evaluate(async()=>{const {commitGearTest}=await import('/js/systems/testGear.js');const s=Auralis.game.scene.getScene('world');return commitGearTest(s,()=>({patch:{level:56}}));});
  assert.equal(denied,'invalid');assert.deepEqual(errors,[]);
  console.log('PASS master-test-only settings and actions, selected legendary weapon and epic armor, level 56, original slot checkpoint, reload and rollback.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
