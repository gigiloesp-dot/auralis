const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(external||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('.class-card:has(.hero-assassin)').tap();
  await page.locator('input').fill('VenomQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.targetPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  for(const boss of [false,true]){
   const id=await page.evaluate(boss=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero;
    h.level=56;
    s.world.load(boss?{region:'arena',x:585,y:600}:{region:'forest',x:1330,y:1240});
    h.hp=h.maxHp=100000;h.mp=h.maxMp=1000;h.learnedSkills.assassin_2=1;h.skillSlots=['assassin_2',null,null,null];
    s.monsters.cooldowns.delete('assassin_2');s.refreshSkillSlots();
    const m=s.monsters.monsters.find(m=>boss?m.kind.boss:m.id==='forest-starter-wolf-0');
    if(!m)throw Error('Real test target missing for boss='+boss);
    for(const t of s.monsters.monsters)if(t!==m){
     t.alive=false;t.respawnAt=Date.now()+3600000;s.monsters.setMonsterVisible(t,false);
    }
    const p=s.project(h.x,h.y);s.body.setPosition(p.x,p.y);s.cameras.main.centerOn(p.x,p.y);
    // Keep an actual wolf/arena boss in melee range without changing the combat clock.
    m.x=m.homeX=h.x+55;m.y=m.homeY=h.y;m.hp=m.maxHp=Math.max(5000,m.maxHp);m.kind={...m.kind,speed:0};
    m.attack=0;m.lastEngagedAt=s.playNow;
    s.monsters.update(s.playNow,0);
    if(!s.monsters.select(m,s.playNow))throw Error('Test target not selectable: '+m.id);
    return m.id;
   },boss);
   await page.waitForFunction(()=>document.querySelector('#world-loading')?.hidden);
   const badge=page.locator('#target-poison');
   assert.equal(await badge.isVisible(),false);
   await page.locator('#skills .skill').first().tap();
   await badge.waitFor({state:'visible',timeout:8500});
   assert.equal(await page.locator('#target-panel').getAttribute('data-monster-id'),id);
   assert.match(await badge.innerText(),/^Яд · [1-4] с$/);
   await page.waitForFunction(id=>{
    const s=Auralis.game.scene.getScene('world'),m=s.targetState.target;
    return m?.id===id&&s.playNow<m.poison?.until&&document.querySelector('#target-poison').textContent==='Яд · 2 с';
   },id,{timeout:11000});
   await badge.waitFor({state:'hidden',timeout:12000});
   assert.deepEqual(errors,[]);
   console.log('PASS actual poison cast, tick countdown, and expiry for '+(boss?'arena boss':'ordinary wolf'));
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
