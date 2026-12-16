const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
const ui={ru:['Продолжить','Создать персонажа','Начать приключение','Сквозная стрела'],en:['Continue','Create character','Begin adventure','Throughshot'],es:['Continuar','Crear personaje','Comenzar aventura','Flecha penetrante']};
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  for(const [lang,[play,make,start,first]] of Object.entries(ui)){
   const c=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   try{
    await c.addInitScript(lang=>localStorage.setItem('auralis_language',lang),lang);
    const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.env.AURALIS_URL||host.url);
    await p.getByRole('button',{name:play,exact:true}).tap();
    await p.getByRole('button',{name:make,exact:true}).first().tap();
    await p.locator('.class-card:has(.hero-archer)').tap();
    await p.locator('input').fill('RangerQA');
    await p.getByRole('button',{name:start,exact:true}).tap();
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
    await p.evaluate(()=>{
     const s=Auralis.game.scene.getScene('world'),h=s.hero;
     Object.assign(h,{level:5,skillPoints:9,learnedSkills:{archer_1:1}});
    });
    await openPausePanel(p,'skills');
    const trap=p.locator('[data-skill-id=archer_1]');
    assert.equal(await p.locator('[data-learn-skill=archer_1]').isDisabled(),true);
    await trap.tap();
    assert.match(await p.locator('.skill-next-level').textContent(),/10/);
    await p.locator('.skill-popup-close').tap();await p.locator('.skill-heading button').tap();await resumeGame(p);
    await p.evaluate(()=>{
     const s=Auralis.game.scene.getScene('world'),h=s.hero;
     Object.assign(h,{level:56,skillPoints:9,maxHp:100000,hp:100000,learnedSkills:{archer_0:2,archer_11:1,archer_14:1,passive_archer_quiver:2,passive_archer_breath:3,passive_archer_rhythm:2},skillSlots:[null,'archer_11','archer_0','archer_14']});
     s.save();s.refreshHud();s.refreshSkillSlots();
    });
    await openPausePanel(p,'skills');
    assert.equal(await p.locator('.skill-select').count(),15);
    await p.locator('[data-skill-id=archer_14]').tap();
    assert.equal(await p.locator('.skill-popup').getAttribute('data-detail-skill'),'archer_14');
    await p.locator('.skill-popup-close').tap();
    await p.locator('#skills-tab-passive').tap();
    assert.equal(await p.locator('.skill-select').count(),6);
    assert.equal(await p.locator('.skill-node-plus').count(),6);
    await p.locator('[data-learn-skill=passive_archer_guard]').tap();
    await p.locator('.skill-save').tap();
    await p.locator('[data-skill-id=passive_archer_guard]').tap();
    assert.equal(await p.locator('.skill-slot-choices').count(),0);
    await p.locator('.skill-popup-close').tap();
    await p.locator('#skills-tab-active').tap();
    await p.locator('[data-learn-skill=archer_5]').tap();
    await p.locator('.skill-save').tap();
    await p.locator('[data-skill-id=archer_5]').tap();
    assert.equal(await p.locator('.skill-popup h3').textContent(),first);
    await p.locator('.skill-slot-choices button').first().tap();
    assert.equal(await p.locator('.skill-slot-choices button').count(),4);
    await p.locator('.skill-popup-close').tap();await p.locator('.skill-heading button').tap();await resumeGame(p);
    if(lang==='ru'){
     await p.evaluate(()=>{
      const s=Auralis.game.scene.getScene('world');
      s.world.load({region:'forest',x:1330,y:1240});
      const h=s.hero,ms=s.monsters;
      const spec=ms.stream?.descriptors.find(x=>x.id==='forest-starter-wolf-0');
      const m=ms.monsters.find(x=>x.id==='forest-starter-wolf-0')??(spec&&ms.spawn(spec));
      if(!m)throw Error('Missing ordinary monster');
      let lane;
      for(let y=1190;y<=1290&&!lane;y+=10)for(let x=1290;x<=1370;x+=10){
       if(s.world.isWalkable(x,y)&&s.world.isWalkable(x+85,y)&&ms.sight({x,y},{x:x+85,y})){lane={x,y};break;}
      }
      if(!lane)throw Error('Missing clear lane');
      h.x=lane.x;h.y=lane.y;h.mp=12;h.maxMp=300;h.hp=h.maxHp=100000;
      Object.assign(m,{x:lane.x+85,y:lane.y,homeX:lane.x+85,homeY:lane.y,attack:0,hp:50000,maxHp:50000,alive:true});
      m.kind={...m.kind,speed:0,attack:0,detection:0};ms.setMonsterVisible(m,true);
      ms.selected=m;window.archerFixture=m;
      s.refreshHud();s.refreshSkillSlots();
     });
     const hud=p.locator('#skills .skill');
     await hud.nth(0).tap();
     const tap=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return {mp:s.hero.mp,hp:window.archerFixture.hp,refunded:s.monsters.buffs.archerBreathReady>s.playNow};});
     assert.equal(tap.mp,tap.refunded?3:0,'HUD uses mana discount and may refund one direct kill');assert.ok(tap.hp<50000);
     await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.hero.mp=200;s.monsters.safe=()=>false;s.refreshSkillSlots();});
     await hud.nth(1).tap();
     assert.equal(await p.evaluate(()=>!!Auralis.game.scene.getScene('world').monsters.buffs.archerVeil),true);
     const hp=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.monsters.hurtHero(40,s.playNow);return {hp:s.hero.hp,ward:s.monsters.buffs.archerVeil??null};});
     assert.ok(hp.hp<100000);assert.equal(hp.ward,null);
     await hud.nth(3).tap();
     await p.waitForFunction(last=>window.archerFixture.hp<last,tap.hp,{timeout:8000});
    }
    await p.evaluate(()=>Auralis.game.scene.getScene('world').save());await p.reload();
    await p.getByRole('button',{name:play,exact:true}).tap();
    await p.locator('.slot-row').filter({hasText:'RangerQA'}).getByRole('button',{name:play,exact:true}).tap();
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.hero?.name==='RangerQA');
    const saved=await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {slots:h.skillSlots,old:h.learnedSkills.archer_0,added:h.learnedSkills.archer_5,passive:h.learnedSkills.passive_archer_guard};});
    assert.deepEqual(saved,{slots:['archer_5','archer_11','archer_0','archer_14'],old:2,added:1,passive:1});
    assert.deepEqual(errors,[]);console.log('PASS Archer skill tree, four slots, rank/save and reload:',lang);
   }finally{await c.close();}
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
