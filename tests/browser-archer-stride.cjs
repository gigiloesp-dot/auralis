const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const headings=['e','se','s','sw','w','nw','n','ne'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await p.locator('.class-card:has(.hero-archer)').tap();
  await p.locator('input').fill('StrideQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world').rig?.painted?.stride?.ready.size===8,null,{timeout:30000});
  const info=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig.painted.stride,texture=r.texture;
   const frames=[];
   const {ARCHER_STRIDE_STEPS}=await import('/js/characters/animations/archerFootPlant.js');
   for(const direction of r.ready)for(let step=0;step<ARCHER_STRIDE_STEPS;step++){
    const f=texture.get(direction+'/'+step),rgba=texture.context.getImageData(f.cutX,f.cutY,f.cutWidth,f.cutHeight).data;
    let h=2166136261,solid=0;
    for(let i=3;i<rgba.length;i+=4){h=Math.imul(h^rgba[i],16777619);if(rgba[i]>120)solid++;}
    const pose=r.frame(direction,step),contact=pose.toes.filter(t=>t.planted).every(t=>{
     const x=Math.round(f.cutWidth/2+t.x/pose.pixelScale),y=Math.round(f.cutHeight*pose.baseline+t.y/pose.pixelScale);
     for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++)
      if(i*i+j*j<=36&&rgba[((y+j)*f.cutWidth+x+i)*4+3]>130)return true;
     return false;
    });
    frames.push({direction,step,hash:h,solid,origin:pose.baseline,contact});
   }
   window.runCapture=[];s.events.on('postupdate',()=>{
    const p=s.rig.painted;
    if(!p.strideFrame||s.controls.pointerId===null)return;
    const [dir,step]=p.strideFrame.split('/'),pose=r.frame(dir,+step),ground=s.project(s.hero.x,s.hero.y);
    window.runCapture.push({frame:p.strideFrame,y:p.sprite.y,origin:p.sprite.originY,x:s.hero.x,yWorld:s.hero.y,
     phase:p.stridePhase,contacts:pose.toes.map(t=>t.planted?[ground.x+t.x*r.scale,ground.y+t.y*r.scale]:null)});
   });
   return {frames,key:r.key,speed:s.hero.speed};
  });
  assert.equal(info.frames.length,96);
  assert.equal(new Set(info.frames.map(f=>f.hash)).size,96);
  assert.ok(info.frames.every(f=>f.solid>=1050&&f.contact),JSON.stringify(info.frames.filter(f=>f.solid<1050||!f.contact)));
  const cdp=await p.context().newCDPSession(p),joy=await p.locator('#joy').boundingBox();
  const sideApproved=await p.evaluate(()=>Auralis.game.textures.exists('actor-archer-approved-side-run'));
  for(let i=0;i<8;i++){
   if(sideApproved&&i%2===0)continue; // reviewed cardinal poses use their separate atlas
   if(i%2!==0&&await p.evaluate(()=>Auralis.game.textures.exists('actor-archer-diagonal-gaits')))continue; // current movement covered by browser-archer-approved-run
   const angle=i*Math.PI/4,dx=Math.cos(angle),dy=Math.sin(angle);
   // Pick a clear synthetic lane without altering walk speed or controls.
   const before=await p.evaluate(async([dx,dy])=>{
    const s=Auralis.game.scene.getScene('world'),{screenDirection}=await import('/js/world/projection.js');
    const d=screenDirection(dx,dy);
    for(let cy=990;cy<=1270;cy+=18)for(let cx=920;cx<=1200;cx+=18){
     if(!Array.from({length:15},(_,j)=>j*18).every(k=>s.world.isWalkable(cx+d.x*k,cy+d.y*k)))continue;
     Object.assign(s.hero,{x:cx,y:cy});
     s.monsters.buffs.guard=Infinity;window.runCapture=[];
     return {x:cx,y:cy};
    }
    throw Error('No safe run lane');
   },[dx,dy]);
   const point={id:1,x:joy.x+joy.width/2+dx*joy.width*.23,y:joy.y+joy.height/2+dy*joy.width*.23};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
   try{
    await p.waitForFunction(dir=>new Set(window.runCapture.filter(x=>x.frame.startsWith(dir+'/')).map(x=>x.frame)).size===12,headings[i],{timeout:2900});
   }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   const run=await p.evaluate(()=>window.runCapture);
   assert.ok(run.every(f=>f.y===0&&Math.abs(f.origin-info.frames.find(a=>a.direction+'/'+a.step===f.frame).origin)<.00001),headings[i]);
   assert.ok(Math.hypot(run.at(-1).x-before.x,run.at(-1).yWorld-before.y)>85,headings[i]);
   let checked=0;
   for(let j=1;j<run.length;j++)for(let foot=0;foot<2;foot++){
    const previous=run[j-1],next=run[j],a=previous.contacts[foot],b=next.contacts[foot];
    const fp=t=>(t+(foot?.5:0))%1;
    if(!a||!b||fp(next.phase)<fp(previous.phase))continue;
    checked++;
    assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<10,JSON.stringify({heading:headings[i],previous,next,foot}));
   }
   assert.ok(checked>12,headings[i]);
   await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world'),a=s.rig.painted;return s.rig.animationState==='idle'&&!a.strideFrame&&a.sprite.texture.key==='actor-archer-base';});
   console.log('PASS real touch',headings[i],new Set(run.map(f=>f.frame)).size,'distinct phases, no bounce');
  }
  const save=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.save();const h=s.hero;return {x:h.x,y:h.y,classId:h.classId,speed:h.speed};});
  assert.equal(save.speed,info.speed);
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'StrideQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
  const loaded=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),h=s.hero;return {x:h.x,y:h.y,classId:h.classId,speed:h.speed};});
  assert.deepEqual(loaded,save);
  await p.evaluate(()=>localStorage.setItem('auralis_save_v2_slot_2',JSON.stringify({
   name:'LegacyStride',version:2,classId:'archer',region:'forest',x:1030,y:1140,hp:79,mp:91,level:5,xp:17,gold:123,quests:{}
  })));
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'LegacyStride'}).locator('button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.painted?.stride?.ready.size===8);
  assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.name,h.x,h.y,h.level,h.gold,h.classId];}),['LegacyStride',1030,1140,5,123,'archer']);
  assert.deepEqual(errors,[]);
  console.log('PASS fallback atlas and grounding, ordinary reload and legacy v2 save, mobile landscape');
 }finally{await browser?.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
