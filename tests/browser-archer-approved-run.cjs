const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const texture='actor-archer-side-smooth',sideRun='actor-archer-side-lean',vertical='actor-archer-vertical-gaits',diagonal='actor-archer-diagonal-gaits';
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await p.locator('.class-card:has(.hero-archer)').tap();await p.locator('input').fill('AnalogStride');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(keys=>Auralis.game.scene.getScene('world').rig?.paintedActive&&keys.every(key=>Auralis.game.textures.exists(key)),[texture,sideRun,vertical,diagonal],{timeout:35000});
  const cdp=await p.context().newCDPSession(p),joy=await p.locator('#joy').boundingBox();
  const point=(m,[dx,dy])=>({id:1,x:joy.x+joy.width*.5+dx*m*joy.width*.25,y:joy.y+joy.height*.5+dy*m*joy.width*.25});
  async function lane(dir){
   await p.evaluate(async dir=>{
    const s=Auralis.game.scene.getScene('world'),{screenDirection}=await import('/js/world/projection.js');
    const d=screenDirection(...dir);
    for(let cy=990;cy<=1270;cy+=18)for(let cx=920;cx<=1200;cx+=18){
     if(!Array.from({length:18},(_,j)=>j*18).every(k=>s.world.isWalkable(cx+d.x*k,cy+d.y*k)))continue;
     Object.assign(s.hero,{x:cx,y:cy});
     s.monsters.buffs.guard=Infinity;
     window.approvedRecords=[];s.events.off('postupdate',window.approvedListener);
     window.approvedListener=()=>{
      if(s.controls.pointerId===null)return;
      const a=s.rig.painted,v=a.sprite,h=s.hero;
      const ground=s.project(h.x,h.y);
      window.approvedRecords.push({x:h.x,y:h.y,groundX:ground.x,groundY:ground.y,t:s.playNow,tx:v.texture.key,
       frame:a.approvedRunFrame,phase:a.gaitPhase,pace:a.archerGaitPace,flip:v.flipX,bodyX:v.x,bodyY:v.y,state:s.rig.animationState});
     };
     s.events.on('postupdate',window.approvedListener);
     return;
    }
    throw Error('No safe run lane');
   },dir);
  }
  async function sample(m,dir){
   await lane(dir);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(m,dir)]});
   try{
    await p.waitForFunction(()=>window.approvedRecords.length>15&&window.approvedRecords.at(-1).t-window.approvedRecords[0].t>700,undefined,{timeout:9000});
   }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   const diag=!!(dir[0]&&dir[1]),side=!!dir[0]&&!diag,expected=diag?diagonal:side?(m>.5?sideRun:texture):vertical;
   const run=await p.evaluate(()=>window.approvedRecords.slice(2));
   const a=run[0],z=run.at(-1);
   const v=Math.hypot(z.x-a.x,z.y-a.y)*1000/(z.t-a.t);
   assert.ok(run.every(f=>f.tx===expected&&f.pace===(m>.5?'run':'walk')&&f.bodyY===0&&Math.abs(f.bodyX)<1.13&&f.flip===(dir[0]<0)),JSON.stringify(run.filter(f=>f.tx!==expected||f.flip!==(dir[0]<0)||f.pace!==(m>.5?'run':'walk'))));
   assert.ok(new Set(run.map(f=>f.frame)).size>=5,JSON.stringify(run.map(f=>f.frame)));
   // One planted foot has the same screen-ground coordinate over its
   // stance even while the body advances and the art frame changes.
   if(side)for(let i=1;i<run.length;i++){
    const a=run[i-1],b=run[i],x=f=>f.groundX+dir[0]*(m>.5?36:26)*(.5-(f.phase*2%1));
    if(Math.floor(a.phase*2)===Math.floor(b.phase*2))assert.ok(Math.abs(x(a)-x(b))<.08,JSON.stringify([a,b]));
   }
   await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world'),a=s.rig.painted;return s.rig.animationState==='idle'&&a.approvedRunFrame===null&&a.sprite.x===0&&!a.sprite.flipX;});
   return {world:v,screen:Math.hypot(z.groundX-a.groundX,z.groundY-a.groundY)*1000/(z.t-a.t)};
  }
  const low=await sample(.34,[1,0]),mid=await sample(.62,[1,0]),full=await sample(1,[1,0]),west=await sample(1,[-1,0]);
  const northWalk=await sample(.37,[0,-1]),northRun=await sample(1,[0,-1]),southWalk=await sample(.37,[0,1]),southRun=await sample(1,[0,1]);
  assert.ok(northRun.world>northWalk.world*1.6&&southRun.world>southWalk.world*1.6);
  const diag=[];
  for(const [sx,sy] of [[1,-1],[-1,-1],[1,1],[-1,1]]){
   const vec=[sx*Math.SQRT1_2,sy*Math.SQRT1_2];
   const walk=await sample(.4,vec),run=await sample(1,vec);
   assert.ok(run.world>walk.world*1.6,JSON.stringify({vec,walk,run}));
   diag.push([sx,sy,walk,run]);
  }
  const base=await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.speed);
  assert.ok(low.world<mid.world*.8&&mid.world<full.world*.85,JSON.stringify({low,mid,full}));
  assert.ok(Math.abs(full.world/base-Math.sqrt(.4))<.02&&Math.abs(west.world-full.world)<base*.03,JSON.stringify({base,full,west}));
  for(const [,,walk,run] of diag){
   assert.ok(Math.abs(run.world/base-1)<.02);
   assert.ok(Math.abs(run.screen-full.screen)<2,JSON.stringify({run,full}));
  }
  assert.ok(Math.abs(northRun.world/base-1)<.02&&Math.abs(southRun.world/base-1)<.02);
  await lane([1,0]);
  const attack=await p.locator('#attack').boundingBox(),fire={id:2,x:attack.x+attack.width/2,y:attack.y+attack.height/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(.62,[1,0])]});
  try{
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.painted.approvedRunFrame!==null);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(.62,[1,0]),fire]});
   await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world'),a=s.rig.painted;return s.rig.animationState==='attack'&&a.sprite.texture.key==='actor-archer-base'&&a.sprite.x===0&&!a.sprite.flipX;},undefined,{timeout:6000});
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.save();});
  await p.reload();
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.locator('.slot-row').filter({hasText:'AnalogStride'}).locator('button.primary').tap();
  await p.waitForFunction(key=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists(key),vertical,{timeout:35000});
  assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.classId),'archer');
  await p.evaluate(()=>localStorage.setItem('auralis_save_v2_slot_2',JSON.stringify({name:'LegacyFourWay',version:2,classId:'archer',region:'forest',x:1030,y:1140,hp:79,mp:91,level:5,xp:17,gold:123,quests:{}})));
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'LegacyFourWay'}).locator('button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
  assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.name,h.x,h.y,h.level,h.gold,h.classId];}),['LegacyFourWay',1030,1140,5,123,'archer']);
  assert.deepEqual(errors,[]);
  console.log('PASS three actual analog speeds, 8 Archer directions, 2 paces, planted side foot, stop, second-finger attack and save reload',JSON.stringify({low,mid,full,west,northWalk,northRun,southWalk,southRun,diag,base}));
 }finally{await browser.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
