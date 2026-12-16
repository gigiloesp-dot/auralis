const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',err=>errors.push(err.stack));p.on('response',r=>{if(r.status()>=400&&r.url().includes('archer-new'))errors.push(r.status()+' '+r.url());});
  await p.addInitScript(()=>{if(!localStorage.getItem('auralis_save_v2_slot_1'))localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify({name:'ArcherRefreshQA',version:2,classId:'archer',region:'forest',x:1030,y:1140,hp:79,mp:91,level:5,xp:17,gold:123,quests:{}}));});
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=continue]').tap();
  const saved=p.locator('.slot-row').filter({hasText:'ArcherRefreshQA'});
  await saved.locator('.hero-portrait.has-portrait').waitFor();
  assert.match(await saved.locator('.hero-portrait').getAttribute('style'),/archer-new.webp/);
  await saved.locator('button.primary').tap();
  await p.waitForFunction(()=>!!window.Auralis?.game.scene.getScene('world').rig?.paintedActive);
  assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.name,h.classId,h.level,h.gold,h.xp];}),['ArcherRefreshQA','archer',5,123,44]);

  const results=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),a=s.rig.painted,h=s.hero,w=a.wardrobe;
   const {archerRefreshPose,ARCHER_REFRESH_KEY}=await import('/js/characters/animations/archerRefresh.js');
   const {archerSkillPose,ARCHER_SKILL_MOTIONS}=await import('/js/characters/animations/archerSkillPoses.js');
   const {basicAttackMotion}=await import('/js/combat/attackChoreography.js');
   const dirs=['e','se','s','sw','w','nw','n','ne'];
   const gear=h.equipment={chest:{id:'chest_0'},pants:{id:'pants_0'},boots:{id:'boots_0'},gloves:{id:'gloves_0'},weapon:{id:'weapon_archer_0'}};
   const slots=['chest','pants','boots','gloves'];const sampled=new Set();let trials=0;
   function check(dir,state,pose={},phase=0){
    a.refreshPhase=phase;
    a.update(state,dirs.indexOf(dir)*Math.PI/4,.016,pose);
    const expected=archerRefreshPose(dir,state,pose,phase),body=a.sprite;
    if(body.texture.key!==ARCHER_REFRESH_KEY||body.frame.name!==expected.frame)throw Error('wrong skin/frame: '+dir+' '+state+' '+body.frame.name+' expected '+expected.frame);
    for(const slot of slots){
     const n=w.views[slot];
     const fitted=slot==='chest'?(()=>{
      const {x,y}=expected.anchors.neck,dx=n.x-body.x,dy=n.y-body.y;
      const c=Math.cos(body.rotation),s=Math.sin(body.rotation);
      const scaleX=n.scaleX/body.scaleX;
      const collarX=dx*c+dy*s+(n.scaleX-body.scaleX)*x*.5;
      const collarLift=(dx*s-dy*c-(n.scaleY-body.scaleY)*y*.5)/body.scaleY;
      return scaleX>1.03&&scaleX<1.08&&Math.abs(collarX)<.01&&collarLift>=1.34&&collarLift<=2.11;
     })():n.scaleX===body.scaleX&&n.scaleY===body.scaleY&&n.x===body.x&&n.y===body.y;
     if(!w.drawn.has(slot)||a.layers.slots[slot].visible||!n.visible||n.frame.name!==slot+'/'+expected.frame||!fitted||n.originY!==body.originY||n.rotation!==body.rotation)
      throw Error('unfitted slot: '+slot+' '+dir+' '+state+' '+expected.frame);
    }
    const grip=a.layers.anchors[state==='special'||state==='attack'?'leftHand':'rightHand'],bow=a.layers.starterBowArt;
    const expectedCarry=state==='idle'||state==='run';
    const expectedFrame=expectedCarry?(['w','nw','n','sw'].includes(dir)?89:88):null;
    if(!bow?.visible||Math.abs(bow.x-grip.x)>.01||Math.abs(bow.y-grip.y)>.01||
     (expectedCarry?Number(bow.frame.name)!==expectedFrame:Math.floor(Number(bow.frame.name)/11)!==dirs.indexOf(dir)))
     throw Error('grip: '+dir+' '+state+' '+expected.frame);
    if(state==='special'&&a.poseBank!=='attack')throw Error('skill returned to fallback');
    sampled.add(expected.frame);trials++;
   }
   for(const dir of dirs){
    check(dir,'idle');check(dir,'hurt');check(dir,'death');
    for(const joystickMagnitude of [.33,1])for(let n=0;n<20;n++)check(dir,'run',{joystickMagnitude},(n+.25)/20);
    const [pa,pb,pc]=[.63,.65,.7];
    for(const [j,impact] of [pa,pb,pc].entries())for(const progress of [.05,.2,.4,impact,.82,.96]){
     const basic=basicAttackMotion('archer',j,progress,impact);check(dir,'attack',{basic,progress});
    }
    for(const [j,move] of ARCHER_SKILL_MOTIONS.entries())for(const progress of move.beats.map(k=>Math.min(1,k+.0001))){
     const skillId='archer_'+j;
     if(!archerSkillPose(dir,skillId,progress))throw Error('baseline motion missing');
     check(dir,'special',{skillId,progress});
    }
   }
   delete gear.weapon;delete gear.chest;
   a.update('idle',Math.PI/2,0);
   if(a.layers.starterBowArt.visible||w.views.chest.visible||!w.views.pants.visible)throw Error('unequip did not remove only its own layers');
   return {trials,distinct:sampled.size,atlas:s.textures.get(ARCHER_REFRESH_KEY).getFrameNames().length};
  });
  assert.equal(results.atlas,1432*5);
  assert.ok(results.trials>1100&&results.distinct>1100,JSON.stringify(results));
  await p.reload();
  await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'ArcherRefreshQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.painted?.sprite?.texture.key==='actor-archer-registered');
  assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.classId),'archer');
  assert.deepEqual(errors,[]);
  console.log('Android landscape Archer appearance, matching wardrobe, hand anchors and legacy save:',results);
 }finally{await browser.close();if(host)await host.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
