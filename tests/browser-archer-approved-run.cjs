const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const texture='actor-archer-approved-side-run';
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
  await p.waitForFunction(key=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists(key),texture,{timeout:35000});
  const cdp=await p.context().newCDPSession(p),joy=await p.locator('#joy').boundingBox();
  const point=(m,dir)=>({id:1,x:joy.x+joy.width*.5+dir*m*joy.width*.25,y:joy.y+joy.height*.5});
  async function lane(dir){
   await p.evaluate(async dir=>{
    const s=Auralis.game.scene.getScene('world'),{screenDirection}=await import('/js/world/projection.js');
    const d=screenDirection(dir,0);
    for(let cy=990;cy<=1270;cy+=18)for(let cx=920;cx<=1200;cx+=18){
     if(!Array.from({length:18},(_,j)=>j*18).every(k=>s.world.isWalkable(cx+d.x*k,cy+d.y*k)))continue;
     Object.assign(s.hero,{x:cx,y:cy});
     s.monsters.buffs.guard=Infinity;
     window.approvedRecords=[];s.events.off('postupdate',window.approvedListener);
     window.approvedListener=()=>{
      if(s.controls.pointerId===null)return;
      const a=s.rig.painted,v=a.sprite,h=s.hero;
      const ground=s.project(h.x,h.y);
      window.approvedRecords.push({x:h.x,y:h.y,groundX:ground.x,t:s.playNow,tx:v.texture.key,
       frame:a.approvedRunFrame,phase:a.approvedRunPhase,flip:v.flipX,bodyX:v.x,bodyY:v.y,state:s.rig.animationState});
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
   const run=await p.evaluate(()=>window.approvedRecords.slice(2));
   const a=run[0],z=run.at(-1);
   const v=Math.hypot(z.x-a.x,z.y-a.y)*1000/(z.t-a.t);
   assert.ok(run.every(f=>f.tx===texture&&f.bodyY===0&&Math.abs(f.bodyX)<9&&f.flip===(dir<0)),JSON.stringify(run.filter(f=>f.tx!==texture||f.flip!==(dir<0))));
   assert.ok(new Set(run.map(f=>f.frame)).size>=5,JSON.stringify(run.map(f=>f.frame)));
   // One planted foot has the same screen-ground coordinate over its
   // stance even while the body advances and the art frame changes.
   for(let i=1;i<run.length;i++){
    const a=run[i-1],b=run[i],x=f=>f.groundX+dir*36*(.5-(f.phase*2%1));
    if(Math.floor(a.phase*2)===Math.floor(b.phase*2))assert.ok(Math.abs(x(a)-x(b))<.08,JSON.stringify([a,b]));
   }
   await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world'),a=s.rig.painted;return s.rig.animationState==='idle'&&a.approvedRunFrame===null&&a.sprite.x===0&&!a.sprite.flipX;});
   return v;
  }
  const low=await sample(.34,1),mid=await sample(.62,1),full=await sample(1,1),west=await sample(1,-1);
  const base=await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.speed);
  assert.ok(low<mid*.8&&mid<full*.85,JSON.stringify({low,mid,full}));
  assert.ok(full/base>.94&&full/base<=1.02&&Math.abs(west-full)<base*.06,JSON.stringify({base,full,west}));
  await lane(1);
  const attack=await p.locator('#attack').boundingBox(),fire={id:2,x:attack.x+attack.width/2,y:attack.y+attack.height/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(.62,1)]});
  try{
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.painted.approvedRunFrame!==null);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(.62,1),fire]});
   await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world'),a=s.rig.painted;return s.rig.animationState==='attack'&&a.sprite.texture.key==='actor-archer-base'&&a.sprite.x===0&&!a.sprite.flipX;},undefined,{timeout:6000});
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  assert.deepEqual(errors,[]);
  console.log('PASS three actual analog speeds, clockwise and mirror side run, planted foot, stop and second-finger attack',JSON.stringify({low,mid,full,west,base}));
 }finally{await browser.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
