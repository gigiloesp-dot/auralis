const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');
const {openPausePanel,closeToGame}=require('./panelNavigation.cjs');
const fixtures=[
 ['ru','Начать приключение','Выкинуть','Да, выкинуть','Не удалось сохранить персонажа','Ур. 7','ФЭНТЕЗИЙНЫЙ ЭКШЕН-РПГ'],
 ['en','Begin adventure','Discard','Yes, discard','Could not save character','Lv 7','FANTASY ACTION RPG'],
 ['es','Comenzar aventura','Descartar','Sí, descartar','No se pudo guardar el personaje','Nv. 7','RPG DE ACCIÓN FANTÁSTICA']
];
(async()=>{
 const host=await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,begin,discard,confirm,expectedError,expectedLevel,subtitle] of fixtures){
   const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   await context.addInitScript(lang=>localStorage.setItem('auralis_language',lang),language);
   await page.goto(host.url);
   assert.equal(await page.locator('.menu-subtitle').textContent(),subtitle);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('input').fill('LocaleQA');
   await page.getByRole('button',{name:begin,exact:true}).tap();
   await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.targetPanel);
   assert.equal(await page.evaluate(language=>{
    const scene=Auralis.game.scene.getScene('world');
    scene.targetPanel.update({id:'target-fixture',level:7,hp:3,maxHp:5,kind:{names:{[language]:'QA'}}});
    const label=document.getElementById('target-level').textContent;
    scene.targetPanel.update(null);
    scene.hero.inventory=[{id:'rustySword',rarity:'common'}];
    // Fail only this test character's persistence while using the real panel.
    scene.save=()=>false;
    return label;
   },language),expectedLevel);
   await openPausePanel(page,'inventory');
   await page.locator('#inventory-panel .inventory-cell.occupied').first().tap();
   await page.getByRole('button',{name:discard,exact:true}).tap();
   await page.getByRole('button',{name:confirm,exact:true}).tap();
   assert.equal(await page.locator('#inventory-panel .inventory-message').textContent(),expectedError);
   assert.equal(await page.locator('#inventory-panel .inventory-cell.occupied').count(),1,'failed save must retain the item');
   await closeToGame(page);
   await page.evaluate(async()=>{
    const scene=Auralis.game.scene.getScene('world');
    const {NPCS}=await import('/js/npc/npcData.js'),mira=NPCS.find(npc=>npc.id==='mira');
    scene.world.load({region:mira.region,x:mira.x,y:mira.y});
   });
   await openNpc(page,'mira');
   const contract=await page.locator('.npc-panel [data-quest-id="forest_contract_1"]').innerText();
   assert.match(contract,{ru:/Лесной волк/,en:/Forest wolf/,es:/Lobo del bosque/}[language]);
   assert.doesNotMatch(contract,/forest-starter-wolves/);
   assert.deepEqual(errors,[]);
   console.log(language,'PASS','localized target level, real discard click, save failure, item rollback');
   await context.close();
  }
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
