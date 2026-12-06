const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,openQuestNpc}=require('./browserHarness.cjs');
(async()=>{
 const host=await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [width,height,next] of [[844,390,true],[640,276,false]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
   const errors=[];page.on('pageerror',error=>errors.push(String(error)));
   await page.goto(host.url);
   await page.getByRole('button',{name:'Продолжить',exact:true}).tap();
   await page.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
   await page.locator('input').fill('StoryAudit');
   await page.getByRole('button',{name:'Начать приключение',exact:true}).tap();
   await openQuestNpc(page,'mira');
   const story=page.locator('[data-quest-id="forestWolves"]');
   assert.equal(await story.getAttribute('data-quest-kind'),'story');
   assert.match(await story.locator('.npc-story-teaser').innerText(),/телег/i);
   assert.equal(await story.locator('[data-quest-accept]').isVisible(),true);
   assert.equal(await page.locator('[data-quest-kind="repeat"] [data-quest-story-open]').count(),0);
   await story.locator('[data-quest-story-open]').tap();
   const reader=story.locator('.npc-story-reader');
   assert.equal(await reader.isVisible(),true);
   assert.equal(await story.locator('[data-quest-accept]').isVisible(),false);
   const before=await reader.locator('.npc-story-page').innerText();
   if(next){
    await reader.locator('[data-quest-story-next]').tap();
    assert.notEqual(await reader.locator('.npc-story-page').innerText(),before);
    await reader.getByRole('button',{name:'Назад',exact:true}).tap();
    assert.equal(await reader.locator('.npc-story-page').innerText(),before);
    for(let i=0;i<8&&await reader.isVisible();i++)await reader.locator('[data-quest-story-next]').tap();
   }else await reader.locator('[data-quest-story-skip]').tap();
   assert.equal(await reader.isVisible(),false);
   const state=()=>page.evaluate(async()=>{const {questProgress}=await import('/js/quests/quests.js');return questProgress(Auralis.game.scene.getScene('world').hero,'forestWolves').state;});
   assert.equal(await state(),'available');
   await story.locator('[data-quest-accept]').tap();
   assert.equal(await state(),'active');
   assert.deepEqual(errors,[]);
   console.log('PASS actual touch story '+width+'×'+height+(next?' read full, back':' skip')+', then accept');
   await page.close();
  }
 }finally{if(browser)await browser.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
