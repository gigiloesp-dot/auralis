const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
const words={ru:['Продолжить','Сумрачный росчерк','Дымовая завеса'],en:['Continue','Dusk Slash','Smoke Screen'],es:['Continuar','Tajo crepuscular','Cortina de humo']};
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  for(const [lang,[play,cut,smoke]] of Object.entries(words)){
   const size={width:844,height:390};
   const c=await browser.newContext({...devices['Pixel 7'],viewport:size,screen:size});
   try{
    await c.addInitScript(lang=>{
     localStorage.setItem('auralis_language',lang);
     const key='auralis_save_v2_slot_1';
     if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({name:'OldElf',version:2,classId:'assassin',region:'forest',x:1030,y:1020,level:5,gold:321,hp:195,mp:42,skillPoints:9,learnedSkills:{assassin_0:2,assassin_1:4},skillSlots:[null,null,'assassin_1',null],equipment:{},inventory:[],quests:{},worldState:{monsters:{}}}));
    },lang);
    const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    const enter=async()=>{
     await p.getByRole('button',{name:play,exact:true}).tap();
     await p.locator('.slot-row').filter({hasText:'OldElf'}).getByRole('button',{name:play,exact:true}).tap();
     await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
    };
    await p.goto(process.env.AURALIS_URL||host.url);
    await enter();
    const snapshot=()=>p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {level:h.level,gold:h.gold,slots:h.skillSlots,ranks:h.learnedSkills};});
    assert.deepEqual(await snapshot(),{level:5,gold:321,slots:[null,null,'assassin_1',null],ranks:{assassin_0:2,assassin_1:4}});
    await openPausePanel(p,'skills');
    const card=id=>p.locator('[data-skill-id='+id+']'),plus=id=>p.locator('[data-learn-skill='+id+']');
    const closePopup=()=>p.locator('.skill-popup-close').tap();
    const closePanel=async()=>{await p.locator('.skill-heading button').tap();await resumeGame(p);};
    assert.equal(await p.locator('.skill-select').count(),15);
    assert.ok(await plus('assassin_5').isEnabled());assert.ok(await plus('assassin_6').isDisabled());assert.ok(await plus('assassin_1').isDisabled());
    await card('assassin_5').tap();assert.equal(await p.locator('.skill-popup h3').textContent(),cut);assert.match(await p.locator('.skill-next-level').textContent(),/3/);await closePopup();
    await closePanel();
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');Object.assign(s.hero,{level:54,skillPoints:12});s.save();});
    await openPausePanel(p,'skills');
    await p.locator('#skills-tab-passive').tap();
    assert.equal(await p.locator('.skill-select').count(),6);
    await plus('passive_assassin_guard').tap();await plus('passive_assassin_reserve').tap();
    await p.locator('.skill-save').tap();await card('passive_assassin_guard').tap();
    assert.equal(await p.locator('.skill-slot-choices').count(),0);await closePopup();
    await p.locator('#skills-tab-active').tap();
    for(const id of ['assassin_5','assassin_6'])await plus(id).tap();
    await p.locator('.skill-save').tap();
    for(const [i,id] of ['assassin_5','assassin_6'].entries()){
     await card(id).tap();assert.equal(await p.locator('.skill-popup h3').textContent(),i?smoke:cut);
     assert.match(await p.locator('.skill-cost-summary').textContent(),i?/16/:/12/);
     await p.locator('.skill-slot-choices button').nth(i).tap();await closePopup();
    }
    await closePanel();
    await p.evaluate(()=>{
     const s=Auralis.game.scene.getScene('world');
     s.world.load({region:'forest',x:1330,y:1240});const h=s.hero,ms=s.monsters;
     const m=ms.monsters.find(x=>x.id==='forest-starter-wolf-0')??ms.spawn(ms.stream.descriptors.find(x=>x.id==='forest-starter-wolf-0'));
     let lane;
     for(let y=1190;y<=1290&&!lane;y+=10)for(let x=1290;x<=1370;x+=10){
      if(s.world.isWalkable(x,y)&&s.world.isWalkable(x+85,y)&&ms.sight({x,y},{x:x+85,y})){lane={x,y};break;}
     }
     if(!lane)throw Error('Missing clear lane');
     h.x=lane.x;h.y=lane.y;h.mp=12;h.maxMp=300;h.hp=h.maxHp=100000;
     Object.assign(m,{x:lane.x+85,y:lane.y,homeX:lane.x+85,homeY:lane.y,attack:0,hp:50000,maxHp:50000,alive:true,returning:false});
     m.kind={...m.kind,speed:0,attack:0,detection:0};ms.setMonsterVisible(m,true);
     ms.selected=m;window.assassinFixture=m;
     s.refreshHud();s.refreshSkillSlots();
    });
    const hud=p.locator('#skills .skill');
    await hud.nth(0).tap();
    assert.deepEqual(await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),m=window.assassinFixture;return [s.hero.mp,m.hp<50000,m.slowUntil>s.playNow,s.hero.castAnimation.skillId];}),[0,true,true,'assassin_5']);
    assert.ok(await hud.nth(0).isDisabled());
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.hero.mp=16;s.refreshHud();s.refreshSkillSlots();});
    await hud.nth(1).tap();await p.locator('[data-effect-id=assassin_6]').waitFor({state:'visible'});
    assert.deepEqual(await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return [s.hero.mp,s.monsters.buffs.assassinSmoke.reduction];}),[0,.24]);
    await p.evaluate(()=>Auralis.game.scene.getScene('world').save());await p.reload();await enter();
    assert.deepEqual(await snapshot(),{level:54,gold:321,slots:['assassin_5','assassin_6','assassin_1',null],ranks:{assassin_0:2,assassin_1:4,assassin_5:1,assassin_6:1,passive_assassin_guard:1,passive_assassin_reserve:1}});
    assert.deepEqual(errors,[]);console.log('PASS Assassin old rank gates, active/passive training, real touch combat and save/reload:',lang);
   }finally{await c.close();}
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
