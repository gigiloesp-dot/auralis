const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,openQuestNpc}=require('./browserHarness.cjs');

(async()=>{
 const external=process.env.AURALIS_URL;
 const hosting=external?{url:external,close:async()=>{}}:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(hosting.url);
  await page.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await page.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await page.locator('input').fill('RepeatAudit');
  await page.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden);
  const q=await page.evaluate(async()=>{
   const {REPEAT_QUESTS}=await import('/js/quests/quests.js');
   const {NPCS}=await import('/js/npc/npcData.js'),q=REPEAT_QUESTS[0],npc=NPCS.find(n=>n.id===q.npcId);
   const s=Auralis.game.scene.getScene('world');
   s.world.load({region:q.region,x:npc.x,y:npc.y});
   return {...q,npc};
  });
  const state=()=>page.evaluate(async q=>{
   const {questProgress}=await import('/js/quests/quests.js'),h=Auralis.game.scene.getScene('world').hero;
   return {...questProgress(h,q.id),gold:h.gold};
  },q);
  const card=page.locator(`[data-quest-id="${q.id}"][data-quest-kind=repeat]`);
  for(let run=0;run<2;run++){
   await openQuestNpc(page,q.npcId);
   assert.match(await card.textContent(),/Повтор.*0\/30/);
   assert.equal(await card.locator('[data-quest-story-open]').count(),0);
   await card.locator('[data-quest-accept]').tap();
   assert.equal((await state()).state,'active');
   const progress=await page.evaluate(async q=>{
    const {questProgress}=await import('/js/quests/quests.js'),s=Auralis.game.scene.getScene('world');
    s.closePanels();
    for(let i=0;i<12&&questProgress(s.hero,q.id).state!=='completed';i++){
     s.hero.worldState.monsters={};
     s.world.load({region:q.region,x:q.location.x,y:q.location.y});
     const targets=s.monsters.monsters.filter(m=>m.alive&&m.campId===q.targetCampId);
     if(!targets.length)throw Error('Missing target outdoor monsters');
     for(const m of targets){
      s.monsters.hit(m,100000000,s.playNow);
      if(questProgress(s.hero,q.id).state==='completed')break;
     }
    }
    const p=questProgress(s.hero,q.id);
    s.world.load({region:q.region,x:q.npc.x,y:q.npc.y});
    return p;
   },q);
   assert.deepEqual(progress,{state:'completed',progress:30,required:30});
   await openQuestNpc(page,q.npcId);
   const before=await state();
   await card.locator('[data-quest-claim]').tap();
   const after=await state();
   assert.deepEqual(after,{state:'available',progress:0,required:30,gold:before.gold+q.gold});
   assert.equal(await card.locator('[data-quest-claim]').count(),0);
   await page.evaluate(()=>Auralis.game.scene.getScene('world').closePanels());
  }
  assert.deepEqual(errors,[]);
  console.log('PASS touch acceptance, 2 × 30 runtime outdoor kills and two exact rewards in mobile Chromium; fixture only skips walks and respawn delays');
 }finally{if(browser)await browser.close();await hosting.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
