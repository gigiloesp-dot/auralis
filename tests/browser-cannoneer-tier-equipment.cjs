const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-cannoneer)').tap();
  await p.locator('input').fill('TierDwarfQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  const stats=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,h=s.hero,w=r.wardrobe,gl=s.game.renderer.gl;
   if(!gl)throw Error('WebGL required');
   const {itemArt,itemSummary}=await import('/js/ui/itemPresentation.js');
   const slots=['chest','pants','gloves','boots','weapon'];
   const gear=tier=>Object.fromEntries(slots.map(slot=>[slot,{id:(slot==='weapon'?'weapon_cannoneer':slot)+'_'+tier,rarity:'common',quantity:1}]));
   const check=(v,m)=>{if(!v)throw Error(m);};
   check(s.textures.exists('equipment-cannoneer-tier-parts'),'missing approved atlas');
   const snap=document.createElement('canvas');snap.width=8*96;snap.height=6*92;
   const ctx=snap.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#283638';ctx.fillRect(0,0,snap.width,snap.height);
   const rt=s.add.renderTexture(0,0,96,92).removeFromDisplayList();
   const capture=async (tier,direction,state,forceCpu=false)=>{
    h.equipment=gear(tier);
    if(forceCpu)w.gpuPipeline=false;else if(w.gpuPipeline===false)w.gpuPipeline=undefined;
    r.update(state,direction*Math.PI/4,.016,{joystickMagnitude:1,travelDistance:0,progress:.63,impactAt:.63,skillId:'cannoneer_1'});
    check(w.drawn.size===4,'tier not fitted: '+tier);
    const overlay=forceCpu?w.layer:w.gpuLayer;
    check(overlay?.visible,forceCpu?'missing reference overlay':'missing GPU outfit');
    rt.clear();rt.draw([r.sprite,overlay],48,77);
    return new Promise(resolve=>rt.snapshotArea(0,0,96,92,resolve));
   };
   const distinct=new Set();
   for(let tier=1;tier<=11;tier++)distinct.add((await capture(tier,1,'idle')).src);
   check(distinct.size===11,'non-distinct art');
   let diff=0,pixels=0,maxAlpha=0,touched=0;
   const cell=document.createElement('canvas');cell.width=96;cell.height=92;
   const c=cell.getContext('2d',{willReadFrequently:true});
   const read=i=>{c.clearRect(0,0,96,92);c.drawImage(i,0,0);return c.getImageData(0,0,96,92).data;};
   for(const [row,tier]of [1,6,11].entries()){
    for(let d=0;d<8;d++){
     const state=['idle','run','attack','special'][d%4];
     const gpu=await capture(tier,d,state),cpu=await capture(tier,d,state,true);
     ctx.drawImage(cpu,d*96,row*184);ctx.drawImage(gpu,d*96,row*184+92);
     const x=read(cpu),y=read(gpu);
     for(let i=0;i<x.length;i+=4){
      if(x[i+3]<170&&y[i+3]<170)continue;
      maxAlpha=Math.max(maxAlpha,Math.abs(x[i+3]-y[i+3]));
      touched++;
      if(x[i+3]<150||y[i+3]<150)continue;
      diff+=(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]))/3;
      pixels++;
     }
    }
   }
   rt.destroy();w.gpuPipeline=undefined;
   const visual={averageColorDifference:diff/pixels,opaqueComparison:pixels,individualAlphaMax:maxAlpha,coverage:touched};
   for(let tier=1;tier<=11;tier++)for(const [slot,item]of Object.entries(gear(tier))){
    const icon=itemArt(item,undefined,'cannoneer').innerHTML;
    check(icon.includes('cannoneer-'+slot+'-tier-'+tier),'icon '+item.id);
    check(icon===itemSummary(item,{classId:'cannoneer',language:'en',price:99}).children[0].innerHTML,'shop icon mismatch');
   }
   h.equipment=gear(11);
   const C=Phaser.Textures.CanvasTexture.prototype,refresh=C.refresh;
   const texImage=gl.texImage2D,texSub=gl.texSubImage2D;
   let builds=0,uploads=0,coldMax=0;
   C.refresh=function(...a){if(this.key.startsWith('cannoneer_cloth_'))builds++;return refresh.apply(this,a);};
   gl.texImage2D=function(...a){uploads++;return texImage.apply(this,a);};
   gl.texSubImage2D=function(...a){uploads++;return texSub.apply(this,a);};
   function cycle(){
    for(let d=0;d<8;d++)for(const m of [.38,1])for(let n=0;n<20;n++){
     r.cannoneerPhase=n/20+.0002;
     const t=performance.now();
     r.update('run',d*Math.PI/4,.016,{joystickMagnitude:m,travelDistance:0});
     coldMax=Math.max(coldMax,performance.now()-t);
     check(w.drawn.size===4&&w.gpuLayer?.pipelineData.cannoneerFit?.body.frame.name===r.sprite.frame.name,'missing packed run '+d);
    }
   }
   let metrics;
   try{
    cycle();const cold={builds,uploads,maxMs:coldMax};
    for(let d=0;d<8;d++){
     for(let i=0;i<15;i++){
      r.update('special',d*Math.PI/4,.016,{progress:.75,skillId:'cannoneer_'+i});
      check(w.drawn.size===4&&r.layers.hasWeapon&&!!r.cannoneerMuzzle,'missing skill art');
     }
     r.update('attack',d*Math.PI/4,.016,{progress:.63,impactAt:.63});
     check(w.drawn.size===4&&r.layers.hasWeapon,'missing recoil');
    }
    builds=uploads=0;coldMax=0;
    for(let i=0;i<3;i++)cycle();
    metrics={cold,repeat:{builds,uploads,maxMs:coldMax},cache:w.cache.size};
   }finally{C.refresh=refresh;gl.texImage2D=texImage;gl.texSubImage2D=texSub;}
   for(const slot of slots){
    delete h.equipment[slot];r.update('idle',Math.PI/2,.016);
    if(slot!=='weapon')check(!w.drawn.has(slot)&&!r.layers.slots[slot].visible,'removed slot drawn '+slot);
    else check(!r.layers.hasWeapon,'removed cannon drawn');
    h.equipment[slot]=gear(11)[slot];
   }
   h.equipment=gear(0);r.update('idle',Math.PI/2,.016);
   check(r.cannoneerPaintedOutfit,'starter A/B regression');
   return {metrics,visual,snap:snap.toDataURL()};
  });
  if(process.env.CAN_PREVIEW)require("node:fs").writeFileSync(process.env.CAN_PREVIEW,Buffer.from(stats.snap.split(",")[1],"base64"));
  assert.equal(stats.metrics.cold.builds,0);
  assert.equal(stats.metrics.cold.uploads,0);
  assert.ok(stats.visual.opaqueComparison>10000,JSON.stringify(stats.visual));
  assert.ok(stats.visual.averageColorDifference<10,JSON.stringify(stats.visual));
  assert.ok((stats.visual.coverage-stats.visual.opaqueComparison)/stats.visual.coverage<.025,JSON.stringify(stats.visual));
  assert.equal(stats.metrics.repeat.builds,0);
  assert.equal(stats.metrics.repeat.uploads,0);
  assert.ok(stats.metrics.cache<=136);
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero;h.level=56;
   h.equipment={};
   for(const [slot,id] of Object.entries({chest:'chest_11',pants:'pants_11',gloves:'gloves_11',boots:'boots_11',weapon:'weapon_cannoneer_11',ring:'ring_11',amulet:'amulet_11'}))
    h.equipment[slot]={id,rarity:'legendary'};
   if(!s.save())throw Error('save');
  });
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'TierDwarfQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  const first=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,w=r.wardrobe,C=Phaser.Textures.CanvasTexture.prototype,refresh=C.refresh;
   let added=0,maxMs=0;C.refresh=function(...a){if(this.key.startsWith('cannoneer_cloth_'))added++;return refresh.apply(this,a);};
   try{
    for(const state of ['walk','run','attack','special'])for(let i=0;i<8;i++){
     const t=performance.now(),d=(i*3+1)%8;
     r.cannoneerPhase=.18;r.update(state==='walk'?'run':state,d*Math.PI/4,.016,
      {joystickMagnitude:state==='walk'?.4:1,travelDistance:0,progress:.63,impactAt:.63,skillId:'cannoneer_1'});
     maxMs=Math.max(maxMs,performance.now()-t);
     if(!w.gpuLayer?.visible||w.drawn.size!==4||!r.layers.hasWeapon)throw Error('gear lost on '+state+' '+d);
    }
    return {added,maxMs};
   }finally{C.refresh=refresh;}
  });
  assert.equal(first.added,0,'first turn or shot composes a new texture after reload');
  await openPausePanel(p,'equipment');
  await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
  await p.locator('#equipment-panel header button').tap();await resumeGame(p);
  assert.deepEqual(errors,[]);
  console.log('PASS 55 matching icons; 11 looks; 8 facings at both paces; all skills, recoil, independent unequip and unchanged starter.',stats.metrics,stats.visual,first);
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
