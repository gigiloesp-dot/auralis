const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
const classes=process.env.AURALIS_CLASSES?.split(',')||['warrior','archer','assassin','mage','paladin','cannoneer'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const id of classes){
   const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   const errors=[];p.on('pageerror',err=>errors.push(err.message));
   await p.goto(process.env.AURALIS_URL||host.url);
   await p.locator('[data-menu-action=new]').tap();
   await p.locator('.class-card:has(.hero-'+id+')').tap();
   await p.locator('input').fill('GlowPreviewQA');
   await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive,{},{timeout:60000});
   await p.evaluate(id=>{
    const sc=Auralis.game.scene.getScene('world');
    sc.hero.equipment={
     weapon:{id:'weapon_'+id+'_11',rarity:'legendary',refinement:id==='archer'?9:13},
     chest:{id:'chest_11',rarity:id==='mage'?'epic':'legendary',refinement:8},
     boots:{id:'boots_11',rarity:'legendary',refinement:13}
    };
    if(['warrior','paladin'].includes(id))sc.hero.equipment.shield={id:'shield_11',rarity:'epic',refinement:7};
   },id);
   await openPausePanel(p,'equipment');
   const panel=p.locator('#equipment-panel'),avatar=panel.locator('.equipment-avatar'),frame=panel.locator('.equipment-avatar-frame'),glow=frame.locator('svg.equipment-refinement-overlay');
   const ready=()=>p.waitForFunction(()=>{
    const img=document.querySelector('#equipment-panel .equipment-avatar');
    return img?.dataset.previewStatus==='ready'&&img.complete&&img.naturalWidth===640&&img.naturalHeight===520;
   });
   await ready();
   const expected=['weapon',...(id==='mage'?[]:['chest']),...(['warrior','paladin'].includes(id)?['shield']:[]),...(id==='assassin'?['offHand']:[])].sort();
   assert.deepEqual((await glow.locator('[data-refinement-slot]').evaluateAll(nodes=>nodes.map(n=>n.dataset.refinementSlot))).sort(),expected);
   assert.equal(await panel.locator('.equipment-cell svg.equipment-refinement-overlay').count(),0);
   assert.equal(await glow.locator('[data-refinement-slot=weapon] svg image').count(),1);
   assert.equal(await glow.locator('[data-refinement-slot=weapon] animate[attributeName=viewBox]').count(),1);
   if(expected.includes('shield'))assert.equal(await glow.locator('[data-refinement-slot=shield] animate[attributeName=viewBox]').count(),1);
   assert.ok(await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return s.equipmentPanel.preview.resources===null;}),'no held render target between frames');
   const css=await frame.evaluate(n=>{const img=n.querySelector('img'),svg=n.querySelector('svg');return [img.offsetWidth,img.offsetHeight,svg.clientWidth,svg.clientHeight];});
   assert.deepEqual(css.slice(0,2),css.slice(2));
   const phase=await glow.evaluate(el=>{el.pauseAnimations();el.setCurrentTime(.02);return el.getCurrentTime();});
   assert.ok(Math.abs(phase-.02)<.011);
   const bmpA=await frame.screenshot();
   await glow.evaluate(el=>el.setCurrentTime(.24));
   const bmpB=await frame.screenshot();assert.notDeepEqual(bmpA,bmpB,'only the real preview pixels animate');
   if(id==='warrior'){
    // Compare the blue shield glow centre against the existing Phaser
    // renderer. A mismatched framebuffer crop shifts it by about 40 pixels.
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.evaluate(async()=>{const s=Auralis.game.scene.getScene('world');await s.equipmentPanel.preview.refresh(s.hero);});
    await ready();
    assert.equal(await glow.locator('animate,animateTransform').count(),0);
    const overlayShot=await frame.screenshot();
    const direct=await p.evaluate(async()=>{
     const {EquipmentPreview}=await import('/js/ui/EquipmentPreview.js');
     const s=Auralis.game.scene.getScene('world'),img=document.createElement('img'),preview=new EquipmentPreview(s,img,document.createElement('p'));
     await preview.refresh(s.hero);return img.src;
    });
    await p.evaluate(async direct=>{
     const root=document.querySelector('.equipment-avatar-frame'),img=root.querySelector('img');
     img.src=direct;await img.decode();root.querySelector('svg').style.visibility='hidden';
    },direct);
    const directShot=await frame.screenshot();
    const blueCentre=await p.evaluate(async urls=>Promise.all(urls.map(async url=>{
     const i=new Image();i.src=url;await i.decode();
     const canvas=document.createElement('canvas');canvas.width=i.naturalWidth;canvas.height=i.naturalHeight;
     const c=canvas.getContext('2d');c.drawImage(i,0,0);
     const {data}=c.getImageData(0,0,canvas.width,canvas.height);let blue=0,y=0;
     for(let pixel=0;pixel<data.length/4;pixel++){
      const n=pixel*4,difference=data[n+2]-Math.max(data[n],data[n+1]-.5*(data[n+1]-data[n]));
      if(data[n+2]>130&&difference>35){blue+=difference;y+=difference*Math.floor(pixel/canvas.width);}
     }
     return {blue,y:y/blue,height:canvas.height};
    })),[overlayShot,directShot].map(b=>'data:image/png;base64,'+b.toString('base64')));
    assert.ok(blueCentre.every(m=>m.blue>200));
    assert.ok(Math.abs(blueCentre[0].y-blueCentre[1].y)<blueCentre[0].height*.03,JSON.stringify(blueCentre));
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(async()=>{const s=Auralis.game.scene.getScene('world');await s.equipmentPanel.preview.refresh(s.hero);});
    await ready();
   }
   if(process.env.AURALIS_GLOW_PREVIEW_CAPTURES)await panel.screenshot({path:process.env.AURALIS_GLOW_PREVIEW_CAPTURES+'/'+id+'.png'});
   const previous=await glow.elementHandle();
   await panel.locator('.equipment-close').tap();
   assert.equal(await previous.evaluate(svg=>svg.isConnected),false,'closing stops/removes the animation');
   assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').equipmentPanel.preview===null),true);
   await resumeGame(p);
   await p.evaluate(()=>{Auralis.game.scene.getScene('world').hero.equipment.weapon.refinement=2;});
   await openPausePanel(p,'equipment');await ready();
   assert.equal(await glow.locator('[data-refinement-slot=weapon]').getAttribute('data-refinement-rank'),'2');
   await panel.locator('[data-equipment-slot=weapon]').tap();
   await panel.locator('.item-actions button').filter({hasText:/Снять|Unequip|Quitar/i}).tap();
   await ready();
   assert.equal(await avatar.evaluate(n=>JSON.parse(n.dataset.previewEquipment).weapon===undefined),true);
   assert.equal(await frame.locator('[data-refinement-slot=weapon],[data-refinement-slot=offHand]').count(),0);
   assert.deepEqual(errors,[]);
   console.log(id+' '+expected.join(',')+': animated and stopped/updated on close, reopen and unequip');
   await p.close();
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exit(1);});
