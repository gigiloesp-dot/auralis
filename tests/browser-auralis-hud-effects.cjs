const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const overlap=(a,b)=>a.width>0&&a.height>0&&b.width>0&&b.height>0&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
(async()=>{const host=process.env.AURALIS_URL?null:await startServer();let browser;
try{
 browser=await chromium.launch(launchOptions);
 const p=await browser.newPage({viewport:{width:740,height:320},hasTouch:true,isMobile:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.AURALIS_URL||host.url);await p.locator('[data-menu-action=new]').tap();await p.locator('input').fill('EffectsQA');await p.locator('.menu-content>button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.effectsHud&&document.querySelector('#world-loading')?.hidden);
 await p.evaluate(async()=>{const s=Auralis.game.scene.getScene('world');const {acceptQuest}=await import('/js/quests/quests.js');acceptQuest(s.hero,'forestWolves');s.questTracker.update(true);});
 for(const [w,h] of [[520,290],[568,320],[640,360],[740,320],[844,390],[915,412],[1536,695]]){
  await p.setViewportSize({width:w,height:h});
  for(const lang of ['ru','en','es']){
   const state=await p.evaluate(lang=>{
    const s=Auralis.game.scene.getScene('world');s.setLanguage(lang);
    const now=s.playNow+60000;s.monsters.buffs={guard:now,focus:now,rage:now,aura:now,evade:now};s.hero.monsterAfflictions={poison:{until:now},slow:{until:now}};s.effectsHud.update();
    s.questTracker.update(true);s.targetPanel.position();
    s.targetPanel.update({id:'fixture',kind:{name:'Boss'},hp:9090,maxHp:9090,level:40});
    const box=n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const effects=[...document.querySelectorAll('.temporary-effect')].map(e=>({box:box(e),label:e.getAttribute('aria-label'),seconds:e.querySelector('.effect-time').textContent}));
    const other=Object.fromEntries(['.game-chat-preview','#target-panel','#health','#mana','#experience','#minimap','.quest-tracker','#potions','#attack','#joy'].map(sel=>[sel,box(document.querySelector(sel))]));
    const e=effects[0]?.box,hp=other['#health'],mp=other['#mana'];
    const near=innerWidth<=670?Math.abs(e.top-mp.bottom)<=8&&e.left===mp.left:Math.abs(e.left-mp.right)<=8&&Math.abs(e.top-hp.top)<=5;
    s.targetPanel.update(null);return {effects,other,near};
   },lang);
   assert.ok(state.near,JSON.stringify(state));
   assert.ok(state.effects.length>=3,JSON.stringify(state.effects));
   for(const e of state.effects){
    assert.ok(e.box.left>=0&&e.box.right<=w&&e.box.top>=0&&e.box.bottom<=h&&e.label&&e.seconds);
    for(const [sel,r]of Object.entries(state.other))assert.equal(overlap(e.box,r),false,JSON.stringify({w,h,lang,sel,e,r}));
   }
  }
  console.log('PASS effects/resources/target/quest geometry',w,h);
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
