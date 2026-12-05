const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {resumeGame}=require('./panelNavigation.cjs');
const classId=process.env.AURALIS_STARTER_CLASS||'archer';
const keys=classId==='assassin'?['assassin-chest','assassin-gloves','assassin-pants','assassin-boots','assassin-daggers-a']:['archer-chest','archer-cuffs','archer-pants','archer-boots','archer-shortbow-a'];
const slots=['chest','gloves','pants','boots','weapon'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-'+classId+')').tap();
  await p.locator('input').fill('StarterIconQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(()=>!!window.Auralis?.game.scene.getScene('world').inventoryPanel);
  await p.locator('#pause-btn').tap();await p.locator('[data-pause-action=inventory]').tap();
  const bag=p.locator('#inventory-panel');
  await bag.locator('[data-starter-gift]').tap();
  await bag.locator('[data-starter-gift-claim]').tap();
  const portraits=[];
  for(const key of keys){
   const icon=bag.locator('.inventory-cell svg[data-fitted-art="'+key+'"]');
   assert.equal(await icon.count(),1,key);
   portraits.push(await icon.evaluate(n=>n.innerHTML));
   await icon.locator('..').locator('..').tap();
   assert.equal(await bag.locator('.item-detail svg[data-fitted-art="'+key+'"]').evaluate(n=>n.innerHTML),portraits.at(-1));
   await bag.getByRole('button',{name:'Надеть',exact:true}).tap();
  }
  await p.locator('.inventory-heading button').tap();
  if(!await p.locator('[data-pause-action=equipment]').isVisible())await p.locator('#pause-btn').tap();
  await p.locator('[data-pause-action=equipment]').tap();
  const panel=p.locator('#equipment-panel');
  await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
  for(const [i,slot] of slots.entries()){
   const icon=panel.locator('[data-equipment-slot="'+slot+'"] svg');
   assert.equal(await icon.getAttribute('data-fitted-art'),keys[i],slot);
   assert.equal(await icon.evaluate(n=>n.innerHTML),portraits[i],slot);
  }
  if(classId==='assassin'){
   await panel.locator('header button').tap();await resumeGame(p);
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.painted?.wardrobe?.drawn.size===4);
   const fit=await p.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),a=s.rig.painted,h=s.hero,w=a.wardrobe;
    const {basicAttackMotion}=await import('/js/combat/attackChoreography.js');
    const order=['chest','pants','boots','gloves'];
    let tested=0;
    function fit(state,angle,pose={}){
     a.update(state,angle,.016,pose);const body=a.sprite;
     for(const slot of order){
      const o=w.views[slot];
      if(!o?.visible||!w.drawn.has(slot)||o.frame.name.split('/').at(-1)!==String(body.frame.name).split('/').at(-1)||
       o.originY!==body.originY||o.rotation!==body.rotation||o.x!==body.x||o.y!==body.y||a.layers.slots[slot].visible)
       throw Error(slot+' did not fit '+state+' '+String(body.frame.name));
     }
     if(!a.layers.weapon.primary.commandBuffer.length||!a.layers.weapon.secondary.commandBuffer.length)throw Error('Missing matching daggers');
     tested++;
    }
    for(let d=0;d<8;d++){
     const angle=d*Math.PI/4;
     fit('idle',angle);fit('hurt',angle);
     for(const joystickMagnitude of [.35,1])for(let n=0;n<12;n++)
      fit('run',angle,{joystickMagnitude,travelDistance:4.7});
     for(let i=0;i<3;i++)for(const progress of [0,.28,.63,.95])
      fit('attack',angle,{progress,basic:basicAttackMotion('assassin',i,progress,[.63,.65,.70][i])});
     for(let i=0;i<15;i++)fit('special',angle,{skillId:'assassin_'+i,progress:.4});
    }
    const original={...h.equipment};
    for(const slot of [...order,'weapon']){
     delete h.equipment[slot];a.update('idle',Math.PI/4,.016);
     if(slot==='weapon'){
      if(a.layers.hasWeapon||a.layers.weapon.primary.commandBuffer.length||a.layers.weapon.secondary.commandBuffer.length)throw Error('Bare fists still render weapons');
     }else if(w.views[slot].visible||a.layers.slots[slot].visible||order.some(k=>k!==slot&&!w.views[k].visible))throw Error('Removed wrong piece '+slot);
     h.equipment[slot]=original[slot];
    }
    h.equipment.pants={id:'pants_1',rarity:'common'};a.update('idle',Math.PI/4,.016);
    if(w.views.pants.visible||!a.layers.slots.pants.visible||!w.views.chest.visible)throw Error('Tier-2 pants are not independent');
    h.equipment.pants=original.pants;a.update('idle',Math.PI/4,.016);
    s.save();
    return {tested};
   });
   assert.equal(fit.tested,424);
   await p.reload();
   await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
   await p.locator('.slot-row').filter({hasText:'StarterIconQA'}).getByRole('button',{name:'Продолжить',exact:true}).tap();
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.painted?.wardrobe?.drawn.size===4);
   assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.equipment.weapon.id),'weapon_assassin_0');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Android landscape, real starter chest, five matching icons across inventory, item details, and equipped Character slots');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
