const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const key='actor-archer-skill-motions';
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await p.locator('.class-card:has(.hero-archer)').tap();
  await p.locator('input').fill('MotionQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(k=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists(k),key,{timeout:35000});
  const behavior=await p.evaluate(async key=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig,p=r.painted,h=s.hero;
   const {archerSkillPose}=await import('/js/characters/animations/archerSkillPoses.js');
   h.equipment.weapon={id:'weapon_archer_0',rarity:'common'};
   const angles=[['e',0],['se',Math.PI/4],['s',Math.PI/2],['sw',Math.PI*.75],['w',Math.PI],['nw',-Math.PI*.75],['n',-Math.PI/2],['ne',-Math.PI/4]];
   let count=0;
   for(const [d,a] of angles)for(let i=0;i<15;i++)for(const progress of [0,.28,.59,.9]){
    const id='archer_'+i,expected=archerSkillPose(d,id,progress);
    r.update(0,{x:0,y:0},{skillId:id,active:true,special:true,progress,index:i%3},a,0);
    const art=p.layers.starterBowArt;
    if(p.sprite.texture.key!==key||+p.sprite.frame.name!==expected.frame||p.sprite.flipX!==expected.flipX||!art.visible||Math.abs(art.rotation-expected.gesture.angle)>.00001)throw Error(JSON.stringify({d,id,progress,tx:p.sprite.texture.key,frame:p.sprite.frame.name,expected:expected.frame,rot:art.rotation,angle:expected.gesture.angle,bow:art.visible}));
    const pt=p.layers.anchors.leftHand;
    if(Math.hypot(pt.x-art.x,pt.y-art.y)>.001)throw Error('Bow detached');
    count++;
   }
   Object.assign(h,{level:56,mp:300,maxMp:300,learnedSkills:{archer_3:1,archer_11:1},skillSlots:['archer_3','archer_11',null,null]});
   s.refreshHud();s.refreshSkillSlots();
   return count;
  },key);
  assert.equal(behavior,480);
  const buttons=p.locator('#skills .skill');
  await buttons.nth(0).tap();
  const focus=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');return {id:s.hero.castAnimation.skillId,buff:s.monsters.buffs.focus>s.playNow,sprite:s.rig.painted.sprite.texture.key};
  });
  assert.deepEqual(focus,{id:'archer_3',buff:true,sprite:key});
  await buttons.nth(1).tap();
  const ward=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');return {id:s.hero.castAnimation.skillId,buff:s.monsters.buffs.archerVeil?.until>s.playNow,sprite:s.rig.painted.sprite.texture.key};
  });
  assert.deepEqual(ward,{id:'archer_11',buff:true,sprite:key});
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.animationState==='idle');
  assert.deepEqual(errors,[]);
  console.log('PASS 480 visual states across all 15 Archer skills and 8 facings; focus and ward from Android touch; normal idle returns.');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
