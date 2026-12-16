const {chromium,devices}=require('playwright'),assert=require('node:assert/strict');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const fs=require('node:fs');
(async()=>{
 const host=await startServer();let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('BridgeDeckQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  const cdp=await page.context().newCDPSession(page),joy=await page.locator('#joy').boundingBox();
  const touch=async (type,dx=0,dy=0)=>{
   const sx=(dx-dy)*Math.SQRT1_2,sy=(dx+dy)*Math.SQRT1_2/2,n=Math.hypot(sx,sy);
   await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x:joy.x+joy.width/2+sx/n*joy.width*.31,y:joy.y+joy.height/2+sy/n*joy.height*.31}]});
  };
  const crossings=await page.evaluate(async()=>{
   const {getRegionContent}=await import('/js/world/regionContent.js'),{bridgeLayout}=await import('/js/world/regionalBridges.js');
   return ['forest','north','ancient','desert'].flatMap(region=>bridgeLayout(getRegionContent(region)).map(b=>({...b,region})));
  });
  assert.equal(crossings.length,11);
  const newIds=new Set(['forest-bridge-2','ancient-bridge-2']);
  for(const b of crossings){
   if(process.argv.includes('--new-only')&&!newIds.has(b.id))continue;
   const state=()=>page.evaluate(async b=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero,{bridgeCoordinates,bridgeHeight,channelX,channelHalfWidth,inBridgePassage}=await import('/js/world/regionalBridges.js');
    const p=s.project(h.x,h.y),wet=Math.abs(h.x-channelX(s.regionContent,h.y))<channelHalfWidth(s.regionContent,h.y);
    return {...bridgeCoordinates(b,h.x,h.y),x:h.x,y:h.y,z:bridgeHeight(s.regionContent,h.x,h.y),floor:!wet||inBridgePassage(s.regionContent,h.x,h.y,12),shadow:Math.hypot(s.shadow.x-p.x,s.shadow.y-p.y-7),feet:Math.hypot(s.body.x-p.x,s.body.y-p.y)};
   },b);
   for(const direction of [1,-1]){
    const setup=await page.evaluate(async({b,direction})=>{
     const s=Auralis.game.scene.getScene('world'),{bridgePoint}=await import('/js/world/regionalBridges.js');
     const start=bridgePoint(b,-direction*(b.halfLength+8),direction*9);
     s.world.load({region:b.region,...start});s.hero.hp=s.hero.maxHp=100000;
     for(const m of s.monsters.monsters)m.stunUntil=s.playNow+100000;
     const aim=bridgePoint(b,-direction*(b.halfLength-24),0);
     return {start,aim};
    },{b,direction});
    await page.waitForFunction(b=>Auralis.game.scene.getScene('world').children.list.some(o=>o.name===b.id+'-deck'),b);
    const base=await state();
    assert.ok(base.z<.1&&base.floor&&Math.hypot(base.x-setup.start.x,base.y-setup.start.y)<.01,b.id+' dry diagonal approach '+JSON.stringify(base));
    const poll=({b,direction,end})=>{
     const h=Auralis.game.scene.getScene('world').hero;
     return direction*((h.x-b.x)*b.ux+(h.y-b.y)*b.uy)>=end;
    };
    const wait=(end)=>page.waitForFunction(poll,{b,direction,end},{timeout:13000});
    await touch('touchStart',setup.aim.x-base.x,setup.aim.y-base.y);
    await wait(-b.halfLength+19);await touch('touchEnd');
    // Keep directing the real joystick toward the centerline as the deck bends.
    const steer=async(u,end)=>{
     const h=await state(),p=await page.evaluate(async({b,u})=>(await import('/js/world/regionalBridges.js')).bridgePoint(b,u),{b,u});
     await touch('touchStart',p.x-h.x,p.y-h.y);
     try{await wait(end);}finally{await touch('touchEnd');}
    };
    await steer(0,-5);
    const peak=await state();
    assert.ok(peak.z>b.peak*.80&&peak.floor&&peak.feet<.01&&peak.shadow<.01,b.id+' crest and projected feet/shadow '+JSON.stringify(peak));
    if(direction===1&&newIds.has(b.id)){
     if(b.region==='forest')await page.waitForFunction(()=>{const t=Auralis.game.scene.getScene('world').world.chunkWorld.bridgeCanopies;return t.size===2&&[...t].every(c=>c.alpha<.24);});
     fs.mkdirSync('work/aur218',{recursive:true});
     await page.screenshot({path:'work/aur218/'+b.id+'.png'});
    }
    // Push sideways toward alternate rails, keeping enough forward input
    // for the conventional axis fallback; the feet must remain supported.
    await touch('touchStart',-b.uy*direction+b.ux*direction*.12,b.ux*direction+b.uy*direction*.12);
    await page.waitForTimeout(240);await touch('touchEnd');
    const rail=await state();
    assert.ok(Math.abs(rail.v)+12<=b.halfDeck+.01&&rail.floor,b.id+' rail retains feet '+JSON.stringify(rail));
    await steer(direction*(b.halfLength+22),b.halfLength+5);
    const bank=await state();
    assert.ok(bank.z<.1&&bank.floor&&bank.feet<.01&&bank.shadow<.01,b.id+' dry exit '+JSON.stringify(bank));
    if(b.id==='forest-bridge-2'){
     const approach=await page.evaluate(async({b,direction})=>{
      const {propCoversHero}=await import('/js/world/propVisibility.js');
      const s=Auralis.game.scene.getScene('world'),{x,y}=s.hero;
      const props=[...s.world.chunkWorld.bridgeCanopyProps],mask=(x,y)=>
       props.some(prop=>propCoversHero(prop,s.project(x,y),s.depthAt(x,y)+2));
      if(!mask(x,y))return null;
      // The dry toe of the bridge can still be beneath a crown. Use a
      // verified walkable line farther onto this bank, clear of the crowns.
      for(let d=40;d<=180;d+=20)for(let i=0;i<24;i++){
       const angle=2*Math.PI*i/24,dx=Math.cos(angle)*d,dy=Math.sin(angle)*d;
       if(direction*(dx*b.ux+dy*b.uy)<5||mask(x+dx,y+dy)||mask(x+dx*.92,y+dy*.92))continue;
       if(Array.from({length:25},(_,j)=>j/24).every(t=>s.world.isWalkable(x+t*dx,y+t*dy)))
        return {x,y,dx,dy};
      }
      throw Error('Could not walk clear of the crowns after reaching the bank');
     },{b,direction});
     if(approach){
      await touch('touchStart',approach.dx,approach.dy);
      try{await page.waitForFunction(({x,y,dx,dy})=>{
       const h=Auralis.game.scene.getScene('world').hero;
       return (h.x-x)*dx+(h.y-y)*dy>=.94*(dx*dx+dy*dy);
      },approach,{timeout:5000});}finally{await touch('touchEnd');}
     }
     await page.waitForFunction(()=>{
      const crowns=Auralis.game.scene.getScene('world').world.chunkWorld.bridgeCanopies;
      return crowns.size===2&&[...crowns].every(c=>c.alpha>.98);
     });
    }
   }
   if(newIds.has(b.id)){
    const saved=await page.evaluate(()=>{
     const s=Auralis.game.scene.getScene('world');s.save();
     return {x:s.hero.x,y:s.hero.y,region:s.hero.region};
    });
    await page.reload();
    await page.locator('[data-menu-action=continue]').tap();
    await page.locator('.slot-row').filter({hasText:'BridgeDeckQA'}).locator('button.primary').tap();
    await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
    assert.deepEqual(await page.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return{x:h.x,y:h.y,region:h.region};}),saved);
   }
   console.log('PASS '+b.id+': actual touch across the deck from both diagonal approaches');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
