const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  for(const [lang,play] of Object.entries({ru:'Продолжить',en:'Continue',es:'Continuar'})){
   const size={width:844,height:390};
   const c=await browser.newContext({...devices['Pixel 7'],viewport:size,screen:size});
   try{
    await c.addInitScript(lang=>{
     localStorage.setItem('auralis_language',lang);
     const key='auralis_save_v2_slot_1';
     if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({name:'WarriorLegacy',version:2,classId:'warrior',region:'forest',x:1030,y:1020,level:5,gold:321,hp:195,mp:42,skillPoints:9,learnedSkills:{warrior_0:2,warrior_1:4},skillSlots:[null,null,'warrior_1',null],equipment:{},inventory:[],quests:{},worldState:{monsters:{}}}));
    },lang);
    const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    const enter=async()=>{
     await p.getByRole('button',{name:play,exact:true}).tap();
     await p.locator('.slot-row').filter({hasText:'WarriorLegacy'}).getByRole('button',{name:play,exact:true}).tap();
     await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
    };
    await p.goto(process.env.AURALIS_URL||host.url);
    await enter();
    const snapshot=()=>p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {level:h.level,gold:h.gold,slots:h.skillSlots,ranks:h.learnedSkills};});
    assert.deepEqual(await snapshot(),{level:5,gold:321,slots:[null,null,'warrior_1',null],ranks:{warrior_0:2,warrior_1:4}});
    const roster=await p.evaluate(async lang=>{
     const {getSkills,getRankedPassives,skillRankLevel}=await import('/js/skills/skillData.js');
     const active=getSkills('warrior',lang),passive=getRankedPassives('warrior',lang);
     return {active:active.map(({id,name})=>[id,name]),passive:passive.map(({id,name})=>[id,name]),levels:[...active,...passive].map(s=>Array.from({length:5},(_,i)=>skillRankLevel(s,i+1)))};
    },lang);
    assert.deepEqual([roster.active.length,roster.passive.length],[15,6]);
    assert.ok(roster.levels.every(r=>r[0]>=1&&r[0]<=40&&r[4]<=54&&r.every((a,k)=>k===0||a>r[k-1])));
    await openPausePanel(p,'skills');
    const card=id=>p.locator('[data-skill-id='+id+']'),plus=id=>p.locator('[data-learn-skill='+id+']');
    const closePopup=()=>p.locator('.skill-popup-close').tap();
    const closePanel=async()=>{await p.locator('.skill-heading button').tap();await resumeGame(p);};
    assert.equal(await p.locator('.skill-select').count(),15);
    assert.ok(await plus('warrior_5').isEnabled());assert.ok(await plus('warrior_6').isDisabled());assert.ok(await plus('warrior_1').isDisabled());
    await card('warrior_5').tap();assert.equal(await p.locator('.skill-popup h3').textContent(),roster.active.find(x=>x[0]==='warrior_5')[1]);await closePopup();await closePanel();
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');Object.assign(s.hero,{level:54,skillPoints:12});s.save();});
    await openPausePanel(p,'skills');await p.locator('#skills-tab-passive').tap();
    assert.equal(await p.locator('.skill-select').count(),6);
    const pid=roster.passive[0][0];
    await plus(pid).tap();await p.locator('.skill-save').tap();await card(pid).tap();
    assert.equal(await p.locator('.skill-slot-choices').count(),0);await closePopup();
    await p.locator('#skills-tab-active').tap();
    await plus('warrior_12').tap();await p.locator('.skill-save').tap();
    await card('warrior_12').tap();await p.locator('.skill-slot-choices button').first().tap();await closePopup();await closePanel();
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.hero.mp=30;s.hero.maxMp=120;s.refreshHud();s.refreshSkillSlots();});
    await p.locator('#skills .skill').first().tap();
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.castAnimation?.skillId==='warrior_12');
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.mp>30);
    const mp=await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.mp);assert.ok(mp>30&&mp<=120,mp);
    await p.evaluate(()=>Auralis.game.scene.getScene('world').save());await p.reload();await enter();
    assert.deepEqual(await snapshot(),{level:54,gold:321,slots:['warrior_12',null,'warrior_1',null],ranks:{warrior_0:2,warrior_1:4,warrior_12:1,[pid]:1}});
    const rendered=await p.evaluate(async()=>{
     const {swordsmanSkillPose}=await import('/js/characters/animations/swordsmanSkillPoses.js');
     const s=Auralis.game.scene.getScene('world'),a=s.rig.painted;
     const dirs=['e','se','s','sw','w','nw','n','ne'];let trials=0;
     for(const [d,dir] of dirs.entries())for(let j=0;j<15;j++)for(const progress of [0,.28,.52,.78,1]){
      const skillId='warrior_'+j,angle=d*Math.PI/4,y=swordsmanSkillPose(dir,skillId,progress,a.entry.scale);
      a.update('special',angle,0,{skillId,progress});
      const tex=a.sprite.texture;
      if(!y||tex.key!=='actor-swordsman-skills'||a.currentFrame!==y.frame||!tex.has(y.frame)||
       !['rightHand','leftHand'].every(k=>Number.isFinite(y.anchors[k].x)&&Number.isFinite(y.anchors[k].y)))
       throw Error('Wrong skill pose: '+dir+'/'+skillId+'/'+progress+' frame '+a.currentFrame);
      trials++;
     }
     return trials;
    });
    assert.equal(rendered,600);
    assert.deepEqual(errors,[]);console.log('PASS Warrior 15/6 skills, staged ranks, touch Second Wind and old save round-trip:',lang);
   }finally{await c.close();}
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
