const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,openQuestNpc}=require('./browserHarness.cjs');
(async()=>{
 const host=await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [width,height,read] of [[844,390,true],[640,276,false]]){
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
   const dialogue=story.locator('.npc-story-dialogue');
   assert.match(await dialogue.innerText(),/телег/i);
   assert.equal(await dialogue.isVisible(),true);
   assert.equal(await story.locator('[data-quest-accept]').isVisible(),true);
   assert.equal(await page.locator('[data-quest-kind="repeat"] .npc-story-dialogue').count(),0);
   assert.equal(await story.locator('[data-quest-story-open],.npc-story-reader').count(),0);
   if(read){
    assert.ok(await dialogue.locator('p').count()>1);
    assert.ok(await dialogue.evaluate(e=>{e.scrollTop=e.scrollHeight;return e.scrollTop>0;}));
   }
   const state=()=>page.evaluate(async()=>{const {questProgress}=await import('/js/quests/quests.js');return questProgress(Auralis.game.scene.getScene('world').hero,'forestWolves').state;});
   assert.equal(await state(),'available');
   await story.locator('[data-quest-accept]').tap();
   assert.equal(await state(),'active');
   assert.deepEqual(errors,[]);
   console.log('PASS actual touch story '+width+'×'+height+(read?' scroll dialogue':' skip dialogue')+', then accept');
   await page.close();
  }
 }finally{if(browser)await browser.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
