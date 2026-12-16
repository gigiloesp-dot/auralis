const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
const keys=['forge-vest','soot-trousers','tan-boots','wrist-wraps','faceted-cannon'].map(key=>'cannoneer-'+key);
const slots=['chest','pants','boots','gloves','weapon'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
 const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.AURALIS_URL||host.url);
 await p.locator('[data-menu-action=new]').tap();
 await p.locator('.class-card:has(.hero-cannoneer)').tap();
 await p.locator('input').fill('DwarfA110');
 await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
 await openPausePanel(p,'inventory');
 const bag=p.locator('#inventory-panel');
 await bag.locator('[data-starter-gift]').tap();await bag.locator('[data-starter-gift-claim]').tap();
 const icons=[];
 for(const key of keys){
  const icon=bag.locator('.inventory-cell svg[data-fitted-art="'+key+'"]');
  assert.equal(await icon.count(),1,key);icons.push(await icon.evaluate(n=>n.innerHTML));
  await icon.locator('..').locator('..').tap();
  assert.equal(await bag.locator('.item-detail svg[data-fitted-art="'+key+'"]').evaluate(n=>n.innerHTML),icons.at(-1));
  await bag.getByRole('button',{name:'Надеть',exact:true}).tap();
 }
 await bag.locator('.inventory-heading button').tap();await resumeGame(p);
 await openPausePanel(p,'equipment');
 const panel=p.locator('#equipment-panel');
 await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
 for(const [i,slot]of slots.entries()){
  const icon=panel.locator('[data-equipment-slot="'+slot+'"] svg.item-art');
  assert.equal(await icon.getAttribute('data-fitted-art'),keys[i],slot);
  assert.equal(await icon.evaluate(n=>n.innerHTML),icons[i],slot);
 }
 if(process.env.CANNONEER_GEAR_PANEL)await p.screenshot({path:process.env.CANNONEER_GEAR_PANEL});
 await panel.locator('header button').tap();await resumeGame(p);
 const fit=await p.evaluate(async()=>{
  const {cannoneerGaitPose,cannoneerShotPose,CANNONEER_DIRECTIONS}=await import('/js/characters/animations/cannoneerGait.js');
  const {cannoneerOutfitAPose}=await import('/js/characters/animations/cannoneerOutfitA.js');
  const {cannoneerSkillPose}=await import('/js/characters/animations/cannoneerSkillPoses.js');
  const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,h=s.hero,w=r.wardrobe,original={...h.equipment};
  const expect=(ok,why)=>{if(!ok)throw Error(why);};
  let count=0;
  function fit(state,angle,d,pose={}){
   r.update(state,angle,.016,pose);const body=r.sprite;
   const pace=state==='run'?(pose.joystickMagnitude>.5?'run':'walk'):null;
   const id=state==='special'?cannoneerSkillPose(d,pose.skillId,pose.progress,r.entry.scale):state==='attack'?cannoneerShotPose(d,pose.progress,pose.impactAt,r.entry.scale):cannoneerGaitPose(d,pace,r.cannoneerPhase??0,r.entry.scale,true);
   const painted=cannoneerOutfitAPose(h.equipment,d,state,pose.progress,pose.impactAt),want=painted||id;
   expect(painted?r.cannoneerPaintedOutfit&&w.drawn.size===0:w.drawn.size===4&&!r.cannoneerPaintedOutfit,'Missing or duplicate cloth '+d+'/'+state);
   for(const slot of ['pants','boots','chest','gloves']){
    expect((painted||w.drawn.has(slot))&&!r.layers.slots[slot].visible,'Wrong or duplicate clothing '+slot+'/'+state);
   }
   expect(body.texture.key===want.key&&String(body.frame.name)===String(want.frame),'Wrong painted sprite '+state);
   expect(r.layers.hasWeapon&&!r.layers.weapon.root.visible,'Baked cannon invisible or duplicated '+state);
   const p=r.root.getWorldTransformMatrix().transformPoint(id.muzzle.x,id.muzzle.y,{});
   const release=r.weaponMuzzleScreen();
   expect(Math.hypot(release.x-p.x,release.y-p.y)<.01,'Wrong B socket '+state);
   count++;
  }
  for(const [i,d]of CANNONEER_DIRECTIONS.entries()){
   const angle=i*Math.PI/4;
   fit('idle',angle,d);
   for(const m of [.33,1])for(const phase of [.14,.39,.66,.85]){r.cannoneerPhase=phase;fit('run',angle,d,{joystickMagnitude:m,travelDistance:0});}
   for(const progress of [.21,.49,.63,.77])fit('attack',angle,d,{progress,impactAt:.63});
   for(let j=0;j<15;j++)for(const progress of [.21,.49,.83])fit('special',angle,d,{skillId:'cannoneer_'+j,progress});
  }
  for(const slot of ['chest','pants','gloves','boots']){
   delete h.equipment[slot];r.update('idle',Math.PI/2,0);
   expect(w.drawn.size===3&&!w.drawn.has(slot)&&!r.layers.slots[slot].visible,'Removed garment still visible');
   h.equipment[slot]=original[slot];
  }
  delete h.equipment.weapon;r.update('idle',Math.PI/2,0);
  expect(!r.layers.hasWeapon&&r.currentFrame===cannoneerGaitPose('s',null,0,r.entry.scale).frame,'Removed cannon still visible');
  h.equipment=original;r.update('idle',Math.PI/2,0);s.save();
  return count;
 });
 assert.equal(fit,464);
 if(process.env.CANNONEER_GEAR_SHOT)await p.screenshot({path:process.env.CANNONEER_GEAR_SHOT});
 await p.reload();await p.locator('[data-menu-action=continue]').tap();
 await p.locator('.slot-row').filter({hasText:'DwarfA110'}).locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.painted?.cannoneerPaintedOutfit===true);
 assert.deepEqual(errors,[]);
 console.log('PASS Cannoneer starter chest, five matching icons, 464 dressed poses, Cannon B sockets and independent unequip, save/reload');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
