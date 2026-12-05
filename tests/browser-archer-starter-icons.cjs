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
   const avatar=panel.locator('.equipment-avatar');const armed=await avatar.getAttribute('src');
   const points=await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),a=s.rig.painted;
    a.update('idle',Math.PI/2,0);
    return ['rightHand','leftHand'].map(side=>{
     const h=a.layers.anchors[side];
     return [Math.round(160+2.65*h.x),Math.round(246+2.65*h.y)];
    });
   });
   await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');
    window.fixtureWeapon=s.hero.equipment.weapon;delete s.hero.equipment.weapon;s.equipmentPanel.render();
   });
   await p.waitForFunction(()=>{const a=document.querySelector('.equipment-avatar');return a?.dataset.previewStatus==='ready'&&!JSON.parse(a.dataset.previewEquipment||'{}').weapon;});
   const bare=await avatar.getAttribute('src');
   const strokes=await p.evaluate(async({armed,bare,points})=>{
    async function pixels(url){const i=new Image();i.src=url;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
     const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return {p:ctx.getImageData(0,0,c.width,c.height).data,w:c.width};}
    const [a,b]=await Promise.all([pixels(armed),pixels(bare)]);
    let diff=0;for(let i=0;i<a.p.length;i+=4)if(a.p[i+3]>35&&b.p[i+3]<8)diff++;
    return {diff,grips:points.map(([x,y])=>{let samples=0,changed=0;
     for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
      const n=((y+j)*b.w+x+k)*4;
      if(b.p[n+3]<250)continue;
      samples++;if(a.p.slice(n,n+4).some((v,i)=>Math.abs(v-b.p[n+i])>1))changed++;
     }return {samples,changed};
    })};
   },{armed,bare,points});
   if(process.env.ASSASSIN_GRIP_PNG)require('node:fs').writeFileSync(process.env.ASSASSIN_GRIP_PNG,Buffer.from(armed.split(',')[1],'base64'));
   assert.ok(strokes.diff>100,JSON.stringify(strokes));
   assert.ok(strokes.grips.every(g=>g.samples>=8&&g.changed===0),JSON.stringify({strokes,points}));
   await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');s.hero.equipment.weapon=window.fixtureWeapon;delete window.fixtureWeapon;s.equipmentPanel.render();
   });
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
     const {primary,secondary}=a.layers.weapon;
     if(!primary.commandBuffer.length||!secondary.commandBuffer.length)throw Error('Missing matching daggers');
     for(const [i,blade] of [primary,secondary].entries()){
      const grip=a.layers.daggerHilts?.[i];
      if(!grip?.commandBuffer.length||grip.x!==blade.x||grip.y!==blade.y||grip.rotation!==blade.rotation||a.root.getIndex(grip.parentContainer)>=a.root.getIndex(body))
       throw Error('Hilt does not follow the hand under the body '+state+' '+String(body.frame.name));
     }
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
      if(a.layers.hasWeapon||a.layers.daggerHilts||a.layers.weapon.primary.commandBuffer.length||a.layers.weapon.secondary.commandBuffer.length)throw Error('Bare fists still render weapons');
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
