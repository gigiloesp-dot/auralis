const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {resumeGame}=require('./panelNavigation.cjs');
const slots=['chest','gloves','pants','boots','weapon'];
const keys=['warrior-linen-a-chest','warrior-linen-a-gloves','warrior-linen-a-pants','warrior-linen-a-boots','warrior-greatsword-a'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
 const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.goto(process.env.AURALIS_URL||host.url);
 await p.locator('[data-menu-action=new]').tap();
 await p.locator('.class-card:has(.hero-warrior)').tap();
 await p.locator('input').fill('LinenQA');
 await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
 await p.waitForFunction(()=>!!window.Auralis?.game.scene.getScene('world').rig?.paintedActive);
 await p.locator('#pause-btn').tap();await p.locator('[data-pause-action=inventory]').tap();
 const bag=p.locator('#inventory-panel');
 await bag.locator('[data-starter-gift]').tap();await bag.locator('[data-starter-gift-claim]').tap();
 const portraits=[];
 for(const key of keys){
  const icon=bag.locator('.inventory-cell svg[data-fitted-art="'+key+'"]');
  assert.equal(await icon.count(),1,key);portraits.push(await icon.evaluate(n=>n.innerHTML));
  await icon.locator('..').locator('..').tap();
  assert.equal(await bag.locator('.item-detail svg[data-fitted-art="'+key+'"]').evaluate(n=>n.innerHTML),portraits.at(-1));
  await bag.getByRole('button',{name:'Надеть',exact:true}).tap();
 }
 await bag.locator('.inventory-heading button').tap();
 if(!await p.locator('[data-pause-action=equipment]').isVisible())await p.locator('#pause-btn').tap();
 await p.locator('[data-pause-action=equipment]').tap();
 const panel=p.locator('#equipment-panel');
 await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
 for(const [i,slot] of slots.entries()){
  const icon=panel.locator('[data-equipment-slot="'+slot+'"] svg.item-art');
  assert.equal(await icon.getAttribute('data-fitted-art'),keys[i],slot);
  assert.equal(await icon.evaluate(n=>n.innerHTML),portraits[i],slot);
 }
 if(process.env.AURALIS_WARRIOR_LINEN_PNG)fs.writeFileSync(process.env.AURALIS_WARRIOR_LINEN_PNG,Buffer.from((await panel.locator('.equipment-avatar').getAttribute('src')).split(',')[1],'base64'));
 await panel.locator('header button').tap();await resumeGame(p);
 const fit=await p.evaluate(async()=>{
  const s=Auralis.game.scene.getScene('world'),a=s.rig.painted,h=s.hero,w=a.layers.reference.linen;
  const board=document.createElement('canvas');board.width=520;board.height=768;
  const ctx=board.getContext('2d');ctx.fillStyle='#303830';ctx.fillRect(0,0,520,768);
  let count=0,x=0,row=0;
  let gaitReadbacks=0;
  const sampleBody=w.sampleBody.bind(w);
  w.sampleBody=(...args)=>{if(a.swordsmanGaitPace)gaitReadbacks++;return sampleBody(...args);};
  function fit(state,angle,pose={},sample=false){
   a.update(state,angle,.016,pose);const body=a.sprite;
   if(w.slots.size!==4)throw Error('Missing fitted pieces');
   if(state==='run'){
    if(w.renderMode!=='baked-gait'||w.sprite?.visible||Object.values(w.gait).filter(n=>n.visible).length!==4)throw Error('Gait repaints rather than using the atlas');
   }else if(!w.sprite.visible||!w.stamp.includes(String(body.frame.name)))throw Error('Missing fitted linen '+state+' '+String(body.frame.name));
   if(['special','hurt'].includes(state)&&a.layers.reference.weaponImage?.texture.key!=='equipment-warrior-starter-greatsword')throw Error('Missing separate starter sword '+state);
   if(sample){
    const frame=body.frame,sc=body.scaleX/a.entry.scale,bx=x*130+65,by=row*192+166;
    ctx.save();ctx.translate(bx,by);ctx.scale(.70,.70);
    ctx.drawImage(frame.source.image,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,
      (frame.x-frame.realWidth*body.originX)*sc,(frame.y-frame.realHeight*body.originY)*sc,frame.cutWidth*sc,frame.cutHeight*sc);
    if(state==='run')for(const slot of ['pants','boots','chest','gloves']){
     const f=w.gait[slot].frame;
     ctx.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,(f.x-50)*2,(f.y-112)*2,f.cutWidth*2,f.cutHeight*2);
    }else ctx.drawImage(w.render.canvas,-100,-224);
    ctx.restore();x=(x+1)%4;if(!x)row++;
   }
   count++;
  }
  for(let di=0;di<8;di++){
   const angle=di*Math.PI/4;
   fit('idle',angle,{},di<4);
   for(const joystickMagnitude of [.35,.96])for(const phase of [.05,.24,.50,.75]){
    a.swordsmanPhase=phase;fit('run',angle,{joystickMagnitude,travelDistance:0},joystickMagnitude===.96&&phase===.24&&di<4);
   }
   for(let index=0;index<3;index++)for(const progress of [.15,.3,.56,.73,.96])
    fit('attack',angle,{index,progress,impactAt:.63},di<4&&index===0&&[.3,.73].includes(progress));
   for(let j=0;j<15;j++)for(const progress of [.2,.55,.88])fit('special',angle,{skillId:'warrior_'+j,progress});
  }
  const eq={...h.equipment};
  // Inspect the same wardrobe render used by the Character panel. The
  // pants paint the waist on their own; the shirt does not paint the shorts.
  h.equipment={pants:eq.pants};a.update('idle',Math.PI/2,0);
  let joints=a.layers.anchors;
  const sc=a.entry.scale,at=(ctx,x,y)=>Array.from(ctx.getImageData(Math.round(x),Math.round(y),1,1).data);
  const waistX=100+joints.hips.x/sc,waistY=224+joints.hips.y/sc,
   span=(joints.hips.y-joints.neck.y)/sc,pants=w.render.context;
  if(w.slots.size!==1||at(pants,waistX,waistY-span*.27)[3]<180||at(pants,waistX,waistY-span*.44)[3]>16)
   throw Error('Trousers do not independently cover the natural waist');
  h.equipment={chest:eq.chest};a.update('idle',Math.PI/2,0);
  if(w.slots.size!==1||at(w.render.context,waistX,waistY-span*.29)[3]<180||at(w.render.context,waistX,waistY-span*.085)[3]>16)
   throw Error('Tunic covers the shorts or omits the waist');
  h.equipment={...eq};
  for(const slot of ['chest','pants','boots','gloves']){
   delete h.equipment[slot];a.update('idle',Math.PI/2,0);
   if(w.slots.has(slot)||w.slots.size!==3)throw Error('Unequipped garment still rendered: '+slot);
   h.equipment[slot]=eq[slot];
  }
  for(let di=0;di<8;di++)for(const joystickMagnitude of [.35,.96]){
   delete h.equipment.weapon;
   a.swordsmanPhase=.24;fit('run',di*Math.PI/4,{joystickMagnitude,travelDistance:0});
  }
  if(gaitReadbacks!==0)throw Error(gaitReadbacks+' CPU canvas repaints during movement');
  delete h.equipment.weapon;a.update('idle',Math.PI/2,0);
  if(a.swordsmanGreatsword||a.layers.reference.weaponImage?.visible)throw Error('Unequipped weapon still visible');
  // Starter cuffs must leave both fists bare, including the sword-side fist.
  h.equipment={weapon:eq.weapon,gloves:eq.gloves};a.update('idle',Math.PI/2,0);
  const c0=w.render.context,anchors=a.layers.anchors;
  for(const s of ['left','right']){
   const hand=anchors[s+'Hand'],elbow=anchors[s+'Elbow'],scale=a.entry.scale;
   const badge=(u,k)=>Math.round((elbow[k]+(hand[k]-elbow[k])*u)/scale+(k==='x'?100:224));
   const fist=c0.getImageData(badge(1,'x')-1,badge(1,'y')-1,3,3).data;
   assertLocal(!Array.from(fist).some((v,i)=>i%4===3&&v>12),'Cuff entered the '+s+' fist');
   const wrist=c0.getImageData(badge(.64,'x')-3,badge(.64,'y')-3,7,7).data;
   assertLocal(Array.from(wrist).some((v,i)=>i%4===3&&v>120),'Missing cuff on '+s+' forearm');
  }
  function assertLocal(ok,msg){if(!ok)throw Error(msg);}
  h.equipment=eq;s.save();
  return {count,board:board.toDataURL()};
 });
 assert.equal(fit.count,568);
 if(process.env.AURALIS_WARRIOR_LINEN_BOARD)fs.writeFileSync(process.env.AURALIS_WARRIOR_LINEN_BOARD,Buffer.from(fit.board.split(',')[1],'base64'));
 await p.reload();
 await p.locator('[data-menu-action=continue]').tap();await p.locator('.slot-row').filter({hasText:'LinenQA'}).locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.painted?.layers?.reference?.linen?.slots.size===4);
 assert.deepEqual(errors,[]);
 console.log('PASS warrior level-1 chest, five identical icons, actual equipment preview, 568 fitted gait/attack/cast poses, zero gait readbacks, mixed and unequipped pieces, and save/reload');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
