const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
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
   const snap=document.createElement('canvas');snap.width=8*96;snap.height=3*131;
   const ctx=snap.getContext('2d');ctx.fillStyle='#283638';ctx.fillRect(0,0,snap.width,snap.height);
   const getPixels=tier=>{
    h.equipment=gear(tier);
    r.update('idle',Math.PI/4,.016);
    check(w.drawn.size===4,'tier not fitted: '+tier);
    return w.layer.frame.source.image.toDataURL();
   };
   check(new Set(Array.from({length:11},(_,i)=>getPixels(i+1))).size===11,'non-distinct art');
   for(const [row,tier]of [1,6,11].entries()){
    h.equipment=gear(tier);
    for(let d=0;d<8;d++){
     r.update('idle',d*Math.PI/4,.016);
     const {sprite:b}=r,f=b.frame,g=w.layer.frame;
     ctx.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,d*96+f.data.spriteSourceSize.x,row*131+f.data.spriteSourceSize.y,f.cutWidth,f.cutHeight);
     ctx.drawImage(g.source.image,g.cutX,g.cutY,96,131,d*96,row*131,96,131);
    }
   }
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
     check(w.drawn.size===4&&w.layer.frame.name===r.sprite.frame.name,'missing packed run '+d);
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
   return {metrics,snap:snap.toDataURL()};
  });
  assert.equal(stats.metrics.repeat.builds,0);
  assert.equal(stats.metrics.repeat.uploads,0);
  assert.ok(stats.metrics.cache<=136);
  assert.deepEqual(errors,[]);
  if(process.env.CAN_PREVIEW)require('node:fs').writeFileSync(process.env.CAN_PREVIEW,Buffer.from(stats.snap.split(',')[1],'base64'));
  console.log('PASS 55 matching icons; 11 looks; 8 facings at both paces; all skills, recoil, independent unequip and unchanged starter.',stats.metrics);
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
