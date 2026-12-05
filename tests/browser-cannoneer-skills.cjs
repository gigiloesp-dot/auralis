const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [lang,play] of Object.entries({ru:'Продолжить',en:'Continue',es:'Continuar'})){
   const size={width:844,height:390};
   const c=await browser.newContext({...devices['Pixel 7'],viewport:size,screen:size});
   try{
    await c.addInitScript(lang=>{
     localStorage.setItem('auralis_language',lang);
     const key='auralis_save_v2_slot_1';
     if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({name:'CannoneerLegacy',version:2,classId:'cannoneer',region:'forest',x:1030,y:1020,level:5,gold:321,hp:195,mp:42,skillPoints:9,learnedSkills:{cannoneer_0:2,cannoneer_1:4},skillSlots:[null,null,'cannoneer_1',null],equipment:{weapon:{id:'weapon_cannoneer_0',rarity:'common'}},inventory:[],quests:{},worldState:{monsters:{}}}));
    },lang);
    const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    const enter=async()=>{
     await p.getByRole('button',{name:play,exact:true}).tap();
     await p.locator('.slot-row').filter({hasText:'CannoneerLegacy'}).getByRole('button',{name:play,exact:true}).tap();
     await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
    };
    await p.goto(process.env.AURALIS_URL||host.url);
    await enter();
    const snapshot=()=>p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {level:h.level,gold:h.gold,slots:h.skillSlots,ranks:h.learnedSkills};});
    assert.deepEqual(await snapshot(),{level:5,gold:321,slots:[null,null,'cannoneer_1',null],ranks:{cannoneer_0:2,cannoneer_1:4}});
    const roster=await p.evaluate(async lang=>{
     const {getSkills,getRankedPassives,skillRankLevel}=await import('/js/skills/skillData.js');
     const active=getSkills('cannoneer',lang),passive=getRankedPassives('cannoneer',lang);
     return {active:active.map(({id,name})=>[id,name]),passive:passive.map(({id,name})=>[id,name]),levels:[...active,...passive].map(s=>Array.from({length:5},(_,i)=>skillRankLevel(s,i+1)))};
    },lang);
    assert.deepEqual([roster.active.length,roster.passive.length],[15,6]);
    assert.ok(roster.levels.every(r=>r[0]>=1&&r[0]<=40&&r[4]<=54&&r.every((a,k)=>k===0||a>r[k-1])));
    await openPausePanel(p,'skills');
    const card=id=>p.locator('[data-skill-id='+id+']'),plus=id=>p.locator('[data-learn-skill='+id+']');
    const closePopup=()=>p.locator('.skill-popup-close').tap();
    const closePanel=async()=>{await p.locator('.skill-heading button').tap();await resumeGame(p);};
    assert.equal(await p.locator('.skill-select').count(),15);
    assert.equal(await p.locator('.skill-carousel').count(),1);
    assert.ok(await p.locator('.skill-carousel').evaluate(el=>el.scrollWidth>el.clientWidth));

    assert.ok(await plus('cannoneer_5').isEnabled());assert.ok(await plus('cannoneer_6').isDisabled());assert.ok(await plus('cannoneer_1').isDisabled());
    await card('cannoneer_5').tap();assert.equal(await p.locator('.skill-popup h3').textContent(),roster.active.find(x=>x[0]==='cannoneer_5')[1]);await closePopup();await closePanel();
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');Object.assign(s.hero,{level:54,skillPoints:12});s.save();});
    await openPausePanel(p,'skills');await p.locator('#skills-tab-passive').tap();
    assert.equal(await p.locator('.skill-select').count(),6);
    const pid=roster.passive[0][0];
    await plus(pid).tap();await p.locator('.skill-save').tap();await card(pid).tap();
    assert.equal(await p.locator('.skill-slot-choices').count(),0);await closePopup();
    await p.locator('#skills-tab-active').tap();
    await plus('cannoneer_12').tap();await p.locator('.skill-save').tap();
    await card('cannoneer_12').tap();await p.locator('.skill-slot-choices button').first().tap();await closePopup();await closePanel();
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.hero.mp=30;s.hero.maxMp=200;s.refreshHud();s.refreshSkillSlots();});
    await p.locator('#skills .skill').first().tap();
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.castAnimation?.skillId==='cannoneer_12');
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.painted.cannoneerSkill?.index===12);
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.mp<30);
    const mp=await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.mp);assert.ok(mp>=0&&mp<30,mp);
    await p.waitForFunction(()=>Auralis.game.scene.getScene("world").monsters.buffs.cannonPatch?.capacity>0);
    if(lang==='ru'){
     const observed=await p.evaluate(async()=>{
      const s=Auralis.game.scene.getScene('world'),r=s.rig.painted;
      const {CANNONEER_DIRECTIONS}=await import('/js/characters/animations/cannoneerGait.js');
      const {cannoneerSkillPose}=await import('/js/characters/animations/cannoneerSkillPoses.js');
      let n=0;
      for(const [d,dir] of CANNONEER_DIRECTIONS.entries()){
       const poses=new Set(),gestures=new Set();
       for(let i=0;i<15;i++){
        const id='cannoneer_'+i;
        for(const progress of [.21,.48,.73]){
         r.update('special',d*Math.PI/4,.016,{skillId:id,progress});
         const a=cannoneerSkillPose(dir,id,progress,r.entry.scale);
         if(r.sprite.frame.name!==a.frame||r.sprite.texture.key!==a.key||!r.cannoneerSkillEffects.commandBuffer.length)
          throw Error('Skill frame/effect not visible: '+id+'/'+dir);
         if(progress===.48){poses.add(r.currentFrame);gestures.add(JSON.stringify([a.anchors.rightHand,a.anchors.leftHand,a.anchors.hips,a.muzzle]));}
         n++;
        }
       }
       if(poses.size!==15||gestures.size!==15)throw Error('Missing unique skill gestures '+dir);
      }
      r.update('idle',0,0,{});if(r.cannoneerSkillEffects.visible)throw Error('Leftover animation effect');
      return n;
     });
     assert.equal(observed,360);
    }
    await p.evaluate(()=>Auralis.game.scene.getScene('world').save());await p.reload();await enter();
    assert.deepEqual(await snapshot(),{level:54,gold:321,slots:['cannoneer_12',null,'cannoneer_1',null],ranks:{cannoneer_0:2,cannoneer_1:4,cannoneer_12:1,[pid]:1}});
    assert.deepEqual(errors,[]);console.log('PASS Cannoneer 15/6 skills, staged ranks, touch Field Patch and old save round-trip:',lang);
   }finally{await c.close();}
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
