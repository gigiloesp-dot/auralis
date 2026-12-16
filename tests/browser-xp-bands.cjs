const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const records=[[25,8100,32400],[37,12400,74400],[41,110000,770000]];
  for(const [level,oldXp,newTotal] of records){
   const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const previous={version:3,xpCurveVersion:1,name:'Veteran'+level,classId:'warrior',region:'forest',x:1030,y:1140,level,xp:oldXp,gold:321};
   await page.addInitScript(previous=>{if(!localStorage.getItem('xp-boundary-fixture')){localStorage.setItem('auralis_language','ru');localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify(previous));localStorage.setItem('xp-boundary-fixture','1');}},previous);
   const enter=async()=>{
    await page.locator('[data-menu-action=continue]').tap();
    await page.locator('.slot-row').filter({hasText:previous.name}).locator('button.primary').tap();
    await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.hero&&document.querySelector('#xptext')?.textContent?.includes('/'),null,{timeout:45000});
   };
   await page.goto(external||host.url);
   await enter();
   const read=()=>page.evaluate(()=>{
    const h=Auralis.game.scene.getScene('world').hero;
    return {level:h.level,xp:h.xp,gold:h.gold,version:h.xpCurveVersion};
   });
   const expected={level,xp:newTotal/2,gold:321,version:2};
   assert.deepEqual(await read(),expected);
   assert.equal(await page.locator('#xptext').innerText(),newTotal/2+' / '+newTotal);
   await page.evaluate(()=>Auralis.game.scene.getScene('world').save());
   await page.reload();await enter();
   assert.deepEqual(await read(),expected);
   const saved=await page.evaluate(async()=>{const {Save}=await import('/js/systems/save.js');return JSON.parse(Save.exportXpBackup(1,1));});
   assert.deepEqual(saved,previous);
   assert.deepEqual(errors,[]);
   console.log(level+'→'+(level+1)+' save and HUD: '+newTotal/2+' / '+newTotal);
   await page.close();
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
