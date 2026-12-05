const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
 const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
 await p.goto(process.env.AURALIS_URL||host.url);
 await p.locator('[data-menu-action=new]').tap();
 const card=p.locator('.class-card:has(.hero-paladin)');
 assert.match(await card.locator('.hero-paladin').getAttribute('style'),/paladin-registered/);
 await card.tap();await p.locator('input').fill('PaladinMotion');
 await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
 const result=await p.evaluate(async()=>{
  const {claimStarterGift}=await import('/js/systems/starterGift.js');
  const {equipItem}=await import('/js/equipment/items.js');
  const {PALADIN_DIRECTIONS,paladinGaitPose}=await import('/js/characters/animations/paladinGait.js');
  const {PALADIN_SKILL_ATLASES,paladinSkillPose}=await import('/js/characters/animations/paladinSkillPoses.js');
  const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,h=s.hero;
  if(!claimStarterGift(h,0,()=>true).ok)throw Error('Missing starter gift');
  for(const id of ['weapon_paladin_0','paladinStarterShield'])if(!equipItem(h,h.inventory.findIndex(x=>x.id===id)).ok)throw Error('Missing starter equipment '+id);
  if(!PALADIN_SKILL_ATLASES.every(x=>s.textures.exists(x.key)))throw Error('Missing cast textures');
  let gait=0,basics=0,skills=0;
  for(const [d,dir] of PALADIN_DIRECTIONS.entries()){
   const angle=d*Math.PI/4;
   for(const joystickMagnitude of [.33,1]){
    r.paladinPhase=.24;r.update('run',angle,0,{joystickMagnitude,travelDistance:0});
    const pace=joystickMagnitude>.5?'run':'walk';
    if(r.paladinGaitPace!==pace||r.sprite.texture.key!=='actor-paladin-gait')throw Error('Wrong gait '+dir);
    gait++;
   }
   for(let index=0;index<3;index++)for(const progress of [.15,.34,.63,.85]){
    const pose={index,progress,impactAt:.63};
    r.update('attack',angle,0,pose);
    const expected=paladinGaitPose(dir,'attack',0,null,pose,r.entry.scale);
    if(r.currentFrame!==expected.frame||r.layers.weapon.primary.x!==expected.anchors.rightHand.x||
     r.layers.slots.shield.x!==expected.anchors.leftHand.x||!r.layers.slots.shield.commandBuffer.length)throw Error('Incorrect sword or shield contact '+dir+'/'+index);
    basics++;
   }
   for(let k=0;k<15;k++)for(const progress of [.15,.45,.75]){
    const pose={skillId:'paladin_'+k,progress},expected=paladinSkillPose(dir,pose.skillId,progress,r.entry.scale);
    r.update('special',angle,0,pose);
    if(r.currentFrame!==expected.frame||r.sprite.texture.key!==expected.key||r.layers.weapon.primary.x!==expected.anchors.rightHand.x||r.layers.slots.shield.x!==expected.anchors.leftHand.x)
      throw Error('Incorrect cast pose '+dir+'/'+k);
    skills++;
   }
  }
  r.update('idle',Math.PI/2,0);
  return {gait,basics,skills};
 });
 assert.deepEqual(result,{gait:16,basics:96,skills:360});
 const moves=['oath-sweep','oath-thrust','shield-bash','oath-sweep'];
 for(const move of moves){
  await p.locator('#attack').tap();
  await p.waitForFunction(move=>Auralis.game.scene.getScene('world').rig?.basicAttackMove===move,move);
  await p.waitForFunction(()=>!Auralis.game.scene.getScene('world').rig?.basicAttackMove);
 }
 assert.ok(!requests.some(r=>/\/heroes\/(?:base\/)?paladin\.(png|json)(?:$|\?)/.test(r)));
 assert.deepEqual(errors,[]);
 console.log('PASS female Paladin portrait and sprites, starter sword and shield, 8 directions × 2 paces, 96 basic poses, 360 cast poses and real repeating 3-contact touch cycle');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
