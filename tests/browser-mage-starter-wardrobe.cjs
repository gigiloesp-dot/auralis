const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
const keys=['mage-plum-b-chest','mage-plum-b-pants','mage-plum-b-boots','mage-plum-b-gloves','mage-amber-staff-b'];
const slots=['chest','pants','boots','gloves','weapon'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
 const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.AURALIS_URL||host.url);
 await p.locator('[data-menu-action=new]').tap();
 await p.locator('.class-card:has(.hero-mage)').tap();
 await p.locator('input').fill('MageWardrobe');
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
 if(process.env.MAGE_GEAR_PANEL)await p.screenshot({path:process.env.MAGE_GEAR_PANEL});
 await panel.locator('header button').tap();await resumeGame(p);
 const fit=await p.evaluate(async()=>{
  const {mageWardrobeIndex}=await import('/js/characters/MageStarterWardrobe.js');
  const {MAGE_STARTER_STAFF,MAGE_STARTER_STAFF_KEY}=await import('/js/characters/animations/mageStarterStaff.js');
  const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,h=s.hero,w=r.wardrobe,original={...h.equipment};
  const expect=(ok,why)=>{if(!ok)throw Error(why);};
  let count=0;
  function fit(state,angle,pose={}){
   r.update(state,angle,.016,pose);const body=r.sprite,idx=mageWardrobeIndex(body.texture.key,body.frame.name);
   expect(w.drawn.size===4,'Missing cloth '+state);
   for(const [i,slot]of ['pants','boots','chest','gloves'].entries()){
    const layer=w.views[slot];
    expect(layer.visible&&String(layer.frame.name)===String(idx*4+i),'Wrong cloth frame '+state);
    expect(layer.rotation===body.rotation&&layer.originY===body.originY,'Detached cloth '+state);
   }
   const staff=r.layers.mageStarterStaffArt,g=r.layers.weapon.primary;
   expect(staff?.visible&&staff.texture.key===MAGE_STARTER_STAFF_KEY,'Staff not visible '+state);
   expect(staff.x===g.x&&staff.y===g.y,'Staff not held '+state);
   const p=MAGE_STARTER_STAFF,pot=staff.getWorldTransformMatrix().transformPoint(p.emberX-staff.displayOriginX,p.emberY-staff.displayOriginY,{});
   const release=r.weaponMuzzleScreen();
   const origin=r.mageCombo?.freeHand?r.root.getWorldTransformMatrix().transformPoint(r.mageCombo.anchors.leftHand.x,r.mageCombo.anchors.leftHand.y,{}):pot;
   expect(Math.hypot(release.x-origin.x,release.y-origin.y)<.01,'Wrong magical orb release point '+state);
   count++;
  }
  for(let i=0;i<8;i++){
   const angle=i*Math.PI/4;
   fit('idle',angle);
   for(const m of [.33,1])for(const phase of [.14,.39,.66,.85]){r.magePhase=phase;fit('run',angle,{joystickMagnitude:m,travelDistance:0});}
   for(let j=0;j<3;j++)for(const progress of [.21,.49,.63,.77])fit('attack',angle,{progress,index:j,impactAt:.63});
   for(let j=0;j<15;j++)for(const progress of [.21,.49,.73])fit('special',angle,{skillId:'mage_'+j,progress});
  }
  for(const slot of ['chest','pants','gloves','boots']){
   delete h.equipment[slot];r.update('idle',Math.PI/2,0);
   expect(w.drawn.size===3&&!w.views[slot].visible,'Removed garment still visible');h.equipment[slot]=original[slot];
  }
  delete h.equipment.weapon;r.update('idle',Math.PI/2,0);
  expect(!r.layers.mageStarterStaffArt.visible,'Removed staff still shines');
  h.equipment=original;r.update('idle',Math.PI/2,0);s.save();
  return count;
 });
 assert.equal(fit,528);
 if(process.env.MAGE_GEAR_SHOT)await p.screenshot({path:process.env.MAGE_GEAR_SHOT});
 await p.reload();await p.locator('[data-menu-action=continue]').tap();
 await p.locator('.slot-row').filter({hasText:'MageWardrobe'}).locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.painted?.wardrobe?.drawn.size===4);
 assert.deepEqual(errors,[]);
 console.log('PASS Mage starter chest, five identical icons, 528 seated wardrobe poses, always-lit staff and its ember/palm emission, slots and real save/reload');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
