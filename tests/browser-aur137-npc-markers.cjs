const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');

const giver='forest-daily',ordinary='task10-village-watch',daily='task10-daily-1';
const greenOffer=['!','#65dc62',1], yellowOffer=['!','#ffd34f',1];
const yellowReward=['?','#ffd34f',1], grayActive=['?','#b5b5b5',.5];
async function marker(page,expected){
 await page.waitForFunction(({id,expected})=>{
  const s=Auralis.game.scene.getScene('world');
  return [...s.world.chunkWorld.chunks.values()].some(c=>c.npcIndicators.some(m=>m.npc.id===id&&(
   expected===null?!m.label.visible:
    m.label.visible&&m.label.text===expected[0]&&m.label.style.color===expected[1]&&m.label.alpha===expected[2])));
 },{id:giver,expected},{timeout:8000});
}
async function reload(page){
 await page.reload();
 await page.locator('[data-menu-action=continue]').tap();
 await page.locator('.slot-row button.primary').first().tap();
 await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
}
async function fixture(page,ordinaryState){
 await page.evaluate(async({giver,ordinary,ordinaryState})=>{
  const s=Auralis.game.scene.getScene('world');
  const {NPCS}=await import('/js/npc/npcData.js');
  const {questDefinition}=await import('/js/quests/quests.js');
  const npc=NPCS.find(n=>n.id===giver);
  s.hero.quests=ordinaryState?{[ordinary]:{state:ordinaryState,progress:ordinaryState==='completed'?questDefinition(ordinary).required:0}}:{};
  s.hero.level=1;s.hero.xp=0;
  s.world.load({region:npc.region,x:npc.x,y:npc.y});
  s.save();
 },{giver,ordinary,ordinaryState});
}
async function hunt(page){
 await page.evaluate(async({daily})=>{
  const s=Auralis.game.scene.getScene('world');
  const {questDefinition,recordKill}=await import('/js/quests/quests.js');
  const q=questDefinition(daily);
  for(let i=0;i<q.required;i++)recordKill(s.hero,q.target,{region:q.region,campId:q.targetCampId,speciesId:q.targetSpeciesId});
  s.save();
 },{daily});
}
(async()=>{
 const host=await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,width,height] of [['ru',640,360],['en',740,320],['es',844,390]]){
   const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await context.addInitScript(lang=>localStorage.setItem('auralis_language',lang),language);
   await page.goto(host.url);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('input').fill('NpcMarker'+language);
   await page.locator('.menu-content>button.primary').tap();
   await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
   const button=id=>page.locator('.npc-panel [data-quest-id="'+id+'"] button:not([data-track-quest])');
   const act=async id=>{
    await openNpc(page,giver);
    const action=button(id);assert.equal(await action.count(),1);
    await action.tap();
    await page.locator('.npc-heading button').tap();
   };
   await fixture(page,'active');
   await marker(page,greenOffer);
   await hunt(page);
   await marker(page,yellowReward);
   await reload(page);
   await marker(page,yellowReward);
   await act(ordinary);
   await marker(page,greenOffer);
   // Reset only the synthetic fixtures to check the reverse pickup order.
   await fixture(page,null);
   await marker(page,greenOffer);
   await act(daily);
   await marker(page,yellowOffer);
   await act(ordinary);
   await marker(page,grayActive);
   await hunt(page);
   await marker(page,yellowReward);
   await act(ordinary);
   await marker(page,yellowReward); // daily reward remains and is also yellow
   await act(daily);
   await marker(page,null);
   await reload(page);
   await marker(page,null);
   assert.deepEqual(errors,[]);
   console.log(language,width,height,'PASS','green and yellow offers, gray active, yellow turn-in, no marker, touch claim and reload');
   await context.close();
  }
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
