const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const b=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-mage)').tap();
  await p.locator('input').fill('TierMageQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  await p.locator('#world-loading').waitFor({state:'hidden'});
  const data=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,h=s.hero,w=r.wardrobe,gl=s.game.renderer.gl;
   const {itemArt,itemSummary}=await import('/js/ui/itemPresentation.js');
   const {PaintedActor}=await import('/js/characters/PaintedActor.js');
   const {ACTOR_ART}=await import('/js/assets/actorArt.js');
   const slots=['chest','pants','gloves','boots','weapon'];
   const gear=tier=>Object.fromEntries(slots.map(slot=>[slot,{id:(slot==='weapon'?'weapon_mage':slot)+'_'+tier,rarity:'epic'}]));
   const check=(v,m)=>{if(!v)throw Error(m);};
   check(!!gl&&s.textures.exists('equipment-mage-tier-parts'),'missing approved atlas or WebGL');
   let iconMatches=0;
   for(let tier=1;tier<=11;tier++)for(const [slot,item]of Object.entries(gear(tier))){
    const icon=itemArt(item,undefined,'mage').innerHTML;
    check(icon.includes('mage-'+slot+'-tier-'+tier),'icon '+item.id);
    check(icon===itemSummary(item,{classId:'mage',language:'en',price:99}).children[0].innerHTML,'shop icon mismatch');
    iconMatches++;
   }
   const frames=new Set(),looks=new Set(),draft={...h,equipment:gear(1)};
   const root=s.add.container(0,0).removeFromDisplayList();
   const preview=new PaintedActor(s,root,ACTOR_ART.mage,draft);
   const rt=s.add.renderTexture(0,0,125,133).removeFromDisplayList();
   const sheet=Object.assign(document.createElement('canvas'),{width:125*6,height:133*2});
   const ctx=sheet.getContext('2d');ctx.fillStyle='#283638';ctx.fillRect(0,0,sheet.width,sheet.height);
   check(await preview.ready,'preview actor texture');
   for(let tier=1;tier<=11;tier++){
    draft.equipment=gear(tier);
    preview.update('idle',Math.PI/4,.016);
    check(preview.wardrobe.drawn.size===4,'portrait cloth tier '+tier);
    rt.clear();rt.draw(root,62,116);
    const img=await new Promise(resolve=>rt.snapshotArea(0,0,125,133,resolve));
    looks.add(img.src);ctx.drawImage(img,((tier-1)%6)*125,Math.floor((tier-1)/6)*133);
   }
   preview.destroy();root.destroy();rt.destroy();
   check(looks.size===11,'outfit dress renders duplicates');
   const upload=gl.texImage2D,sub=gl.texSubImage2D;
   let loads=0,poses=0;
   gl.texImage2D=function(...v){loads++;return upload.apply(this,v);};
   gl.texSubImage2D=function(...v){loads++;return sub.apply(this,v);};
   function validate(tier,d,state,pose={}) {
    r.update(state,d*Math.PI/4,.016,pose);poses++;
    check(w.drawn.size===4,'missing slot '+tier+'/'+d+'/'+state);
    for(const slot of slots.slice(0,4))
     check(w.views[slot].pipeline.name==='AuralisMageWardrobe'&&w.views[slot].pipelineData.mageWardrobe.tier===tier,'mage material '+slot);
    const art=r.layers.mageTierStaffArt,glow=r.layers.mageTierGlow;
    check(art?.visible&&glow?.visible&&Number(art.frame.name)===5*(tier-1),'staff not lit '+tier+'/'+state);
    const expected=r.layers.weaponMuzzleScreen(),actual=glow.getWorldTransformMatrix().transformPoint(0,0,{});
    check(Math.hypot(expected.x-actual.x,expected.y-actual.y)<.03,'glow / shot origin mismatch');
    frames.add(String(art.frame.name));
   }
   try{
    for(let tier=1;tier<=11;tier++){
     h.equipment={...gear(tier),ring:{id:'ring_'+tier,rarity:'epic'},amulet:{id:'amulet_'+tier,rarity:'epic'}};
     for(let d=0;d<8;d++){
      validate(tier,d,'idle');
      for(const magnitude of [.36,1]){
       for(let turn=0;turn<8;turn++){
        r.magePhase=turn/8+.02;
        validate(tier,d,'run',{joystickMagnitude:magnitude,travelDistance:0});
       }
      }
      for(let cast=0;cast<3;cast++)validate(tier,d,'attack',{index:cast,progress:.63,impactAt:.63});
      for(let i=0;i<15;i++)validate(tier,d,'special',{skillId:'mage_'+i,progress:.62});
     }
    }
   }finally{gl.texImage2D=upload;gl.texSubImage2D=sub;}
   check(frames.size===11,'distinct staff frames');
   h.equipment=gear(11);
   for(const slot of slots){
    delete h.equipment[slot];r.update('idle',0,.016);
    if(slot!=='weapon')check(!w.drawn.has(slot)&&!w.views[slot]?.visible,'unequipped garment '+slot+' remains visible');
    else check(!r.layers.hasWeapon&&!r.layers.mageTierStaffArt.visible&&!r.layers.mageTierGlow.visible,'unequipped staff or glow remains');
    h.equipment[slot]=gear(11)[slot];
   }
   h.equipment=gear(0);r.update('idle',0,.016);
   check(w.drawn.size===4&&r.layers.mageStarterStaffArt?.visible&&!r.layers.mageTierGlow.visible,'starter B changed');
   h.level=56;h.equipment=gear(11);if(!s.save())throw Error('save');
   return {iconMatches,poses,loads,looks:looks.size,staffs:frames.size,proof:sheet.toDataURL()};
  });
  assert.equal(data.iconMatches,55);assert.equal(data.looks,11);assert.equal(data.staffs,11);assert.equal(data.loads,0);
  if(process.env.MAGE_GEAR_PROOF)require('node:fs').writeFileSync(process.env.MAGE_GEAR_PROOF,Buffer.from(data.proof.split(',')[1],'base64'));
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'TierMageQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  await p.locator('#world-loading').waitFor({state:'hidden'});
  const restored=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,gl=s.game.renderer.gl;
   const a=gl.texImage2D,b=gl.texSubImage2D;let count=0;
   gl.texImage2D=function(...v){count++;return a.apply(this,v);};gl.texSubImage2D=function(...v){count++;return b.apply(this,v);};
   try{
    for(let d=7;d>=0;d--){
     r.update('run',d*Math.PI/4,.016,{joystickMagnitude:1,travelDistance:3});
     r.update('special',d*Math.PI/4,.016,{progress:.63,skillId:'mage_3'});
    }
   }finally{gl.texImage2D=a;gl.texSubImage2D=b;}
   return {count,weapon:s.hero.equipment.weapon.id,fit:r.wardrobe.drawn.size,glow:r.layers.mageTierGlow.visible};
  });
  assert.deepEqual(restored,{count:0,weapon:'weapon_mage_11',fit:4,glow:true});
  await openPausePanel(p,'equipment');
  await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
  assert.equal(await p.locator('[data-equipment-slot=weapon] svg.item-art').getAttribute('data-fitted-art'),'mage-weapon-tier-11');
  await p.locator('#equipment-panel header button').tap();await resumeGame(p);
  assert.deepEqual(errors,[]);
  console.log('PASS 55 matching icons, 11 distinct looks and glowing staffs, 8 directions, 3 attacks, 15 skills, cold reload, menu and independent pieces at zero texture uploads',data.poses);
 }finally{await b.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
