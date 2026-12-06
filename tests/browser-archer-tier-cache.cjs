const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-archer)').tap();
  await p.locator('input').fill('TextureCacheQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  await p.locator("#world-loading").waitFor({state:"hidden"});
  const result=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero,rig=s.rig,renderer=s.game.renderer,gl=renderer.gl;
   if(renderer.type!==Phaser.WEBGL||!gl)throw Error('real WebGL renderer required');
   const C=Phaser.Textures.CanvasTexture.prototype,M=Phaser.Textures.TextureManager.prototype;
   const refresh=C.refresh,add=M.addImage,texImage=gl.texImage2D,texSub=gl.texSubImage2D;
   const counts={newTex:0,redraws:0,glImages:0,glSubImages:0};
   M.addImage=function(key,...a){if(key.startsWith('archer-fit-'))counts.newTex++;return add.call(this,key,...a);};
   C.refresh=function(...a){if(this.key.startsWith('archer-fit-'))counts.redraws++;return refresh.apply(this,a);};
   gl.texImage2D=function(...a){counts.glImages++;return texImage.apply(this,a);};
   gl.texSubImage2D=function(...a){counts.glSubImages++;return texSub.apply(this,a);};
   const slots=['chest','pants','gloves','boots','weapon'];
   function withGear(tier){h.equipment={};if(tier!==null)for(const slot of slots)h.equipment[slot]={id:(slot==='weapon'?'weapon_archer':slot)+'_'+tier,rarity:'common',quantity:1};}
   function runs(n,angle=0,pace=1){
    const from={...counts};let maxPerUpdate=0;
    for(let i=0;i<n;i++){
     const before=counts.newTex;
     rig.update(.016667,{x:Math.cos(angle)*pace,y:Math.sin(angle)*pace},{active:false},angle,3.8*pace);
     maxPerUpdate=Math.max(maxPerUpdate,counts.newTex-before);
    }
    return {maxPerUpdate,...Object.fromEntries(Object.keys(counts).map(k=>[k,counts[k]-from[k]]))};
   }
   function fitKeys(){return Object.keys(s.textures.list).filter(x=>x.startsWith('archer-fit-'));}
   try{
    withGear(null);const noGear=runs(60);
    withGear(0);const starter=runs(60);
    withGear(11);
    const cold=runs(60),repeat=runs(220),newDirection=runs(60,Math.PI/2),newDirectionRepeat=runs(220,Math.PI/2);
    function sweep(){
     const results=[];
     for(let d=0;d<8;d++){results.push(runs(65,d*Math.PI/4,.5),runs(65,d*Math.PI/4,1));}
     return results.reduce((sum,value)=>sum+value.newTex,0);
    }
    sweep();sweep();
    const warmedSweep=sweep();
    const maximum=fitKeys().length;
    withGear(null);runs(1);const afterUnequip=fitKeys().length;
    return {noGear,starter,cold,repeat,newDirection,newDirectionRepeat,maximum,afterUnequip,warmedSweep};
   }finally{C.refresh=refresh;M.addImage=add;gl.texImage2D=texImage;gl.texSubImage2D=texSub;}
  });
  assert.equal(result.noGear.newTex,0);
  assert.equal(result.starter.newTex,0);
  // Carry, shots and hurt views share one atlas prepared on equip.
  // Clothing reads the existing texture; a cold facing gets no upload.
  assert.equal(result.cold.newTex,1,JSON.stringify(result));
  assert.equal(result.cold.glImages+result.cold.glSubImages,1,JSON.stringify(result));
  assert.equal(result.newDirection.newTex,0,JSON.stringify(result));
  assert.equal(result.newDirection.glImages+result.newDirection.glSubImages,0,JSON.stringify(result));
  for(const period of [result.repeat,result.newDirectionRepeat]){
   assert.equal(period.newTex,0);
   assert.equal(period.redraws,0);
   assert.equal(period.glImages,0);
   assert.equal(period.glSubImages,0);
  }
  assert.equal(result.warmedSweep,0,JSON.stringify(result));
  assert.ok(result.maximum<=1,JSON.stringify(result));
  assert.equal(result.afterUnequip,0);
  // Regression reported on an existing lv. 27+ slot: chest/pants 21,
  // bow 27, ring and amulet. Keep all gear through continued play.
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero;h.level=28;
   h.equipment={};
   for(const [slot,id] of Object.entries({chest:'chest_4',pants:'pants_4',weapon:'weapon_archer_5',ring:'ring_4',amulet:'amulet_4'}))h.equipment[slot]={id,rarity:'epic',quantity:1};
   if(!s.save())throw Error('save');
  });
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'TextureCacheQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  await p.locator("#world-loading").waitFor({state:"hidden"});
  const loaded=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero,w=s.rig.painted.wardrobe;
   return {items:Object.values(h.equipment).map(item=>item.id).sort(),fits:[...w.drawn].sort(),
    standingPages:Object.values(w.tierFit.layers).flatMap(slot=>[...slot.gaitPages.values()]).length,
    liveCloth:w.drawn.size===2&&w.views.chest.pipeline.name==='AuralisArcherWardrobe'&&w.views.pants.pipeline.name==='AuralisArcherWardrobe'};
  });
  assert.deepEqual(loaded.items,['amulet_4','chest_4','pants_4','ring_4','weapon_archer_5']);
  assert.deepEqual(loaded.fits,['chest','pants']);
  assert.equal(loaded.standingPages,0);
  assert.equal(loaded.liveCloth,true);
  const afterReload=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,gl=s.game.renderer.gl;
   const original=gl.texImage2D;let uploads=0;
   gl.texImage2D=function(...v){uploads++;return original.apply(this,v);};
   try{
    for(const pace of [.34,1])for(let direction=7;direction>=0;direction--){
     for(let i=0;i<20;i++){
      r.refreshPhase=(i+.4)/20;
      r.update('run',direction*Math.PI/4,.016,{joystickMagnitude:pace,travelDistance:0});
      r.update('attack',direction*Math.PI/4,.016,{progress:i/20});
      r.update('hurt',direction*Math.PI/4,.016,{});
      if(r.wardrobe.drawn.size!==2)throw Error('missing fitted chest or pants');
     }
    }
   }finally{gl.texImage2D=original;}
   return uploads;
  });
  assert.equal(afterReload,0,'first loaded-slot turns must not synthesize textures');
  await openPausePanel(p,'equipment');
  await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
  await p.locator('#equipment-panel header button').tap();await resumeGame(p);
  assert.deepEqual(errors,[]);
  console.log('PASS first facing changes do not upload wardrobe textures; existing slot and menu still work',JSON.stringify(result));
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
