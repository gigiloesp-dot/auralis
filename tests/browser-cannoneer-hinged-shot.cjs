const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-cannoneer)').tap();
  await p.locator('input').fill('CannoneerHingeAudit');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive&&document.querySelector('#world-loading')?.hidden);
  const result=await p.evaluate(async()=>{
   const scene=Auralis.game.scene.getScene('world'),r=scene.rig.painted,h=scene.hero,w=r.wardrobe,gl=scene.game.renderer.gl;
   const {cannoneerShotPose,CANNONEER_DIRECTIONS,CANNONEER_HINGED_SHOT_START}=await import('/js/characters/animations/cannoneerGait.js');
   const {cannoneerOutfitAPose}=await import('/js/characters/animations/cannoneerOutfitA.js');
   const slots=['chest','pants','gloves','boots','weapon'];
   const gear=tier=>Object.fromEntries(slots.map(slot=>[slot,{id:(slot==='weapon'?'weapon_cannoneer':slot)+'_'+tier,rarity:'common',quantity:1}]));
   const check=(v,m)=>{if(!v)throw Error(m);};
   check(gl,'WebGL required');const original=[gl.texImage2D,gl.texSubImage2D];let uploads=0,count=0,dressed=0,tiered=0;
   try{
    gl.texImage2D=function(...a){uploads++;return original[0].apply(this,a);};
    gl.texSubImage2D=function(...a){uploads++;return original[1].apply(this,a);};
    for(const mode of ['unarmored','starter','tiered']){
     h.equipment=mode==='unarmored'?{weapon:gear(0).weapon}:gear(mode==='starter'?0:11);
     for(const [index,d] of CANNONEER_DIRECTIONS.entries())for(const progress of [0,.16,.31,.52,.63,.64,.685,.76,.83,.97,1]){
      const aim=index*Math.PI/4,impact=.63;
      r.update('attack',aim,.016,{progress,impactAt:impact});
      const hinges=cannoneerShotPose(d,progress,impact,r.entry.scale),fitted=cannoneerOutfitAPose(h.equipment,d,'attack',progress,impact);
      check(+hinges.frame>=CANNONEER_HINGED_SHOT_START&&r.currentFrame===(fitted?.frame||hinges.frame),'wrong frame '+d+': '+r.currentFrame);
      check(r.directionAngle===aim&&!r.sprite.flipX,'wrong side '+d);
      check(r.layers.hasWeapon&&!r.layers.weapon.root.visible,'duplicate weapon '+d);
      if(mode==='starter'){check(r.cannoneerPaintedOutfit&&w.drawn.size===0,'duplicate starter outfit '+d);dressed++;}
      if(mode==='tiered'){check(w.gpuLayer?.visible&&w.drawn.size===4,'tier garment detached '+d);tiered++;}
      if(mode==='unarmored')check(w.drawn.size===0,'ghost garment '+d);
      const shot=r.weaponMuzzleScreen(),anchor=r.root.getWorldTransformMatrix().transformPoint(hinges.muzzle.x,hinges.muzzle.y,{});
      check(Math.hypot(anchor.x-shot.x,anchor.y-shot.y)<.02,'wrong muzzle for frame '+d);count++;
     }
    }
   }finally{[gl.texImage2D,gl.texSubImage2D]=original;}
   return {count,dressed,tiered,uploads};
  });
  assert.deepEqual(result,{count:264,dressed:88,tiered:88,uploads:0});
  assert.deepEqual(errors,[]);
  console.log('PASS 264 ready-atlas shot poses in eight directions, starter and T11 fittings, exact muzzle, no WebGL uploads');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
