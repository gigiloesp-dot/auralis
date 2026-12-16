const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const classes=['archer','assassin','warrior','paladin','mage','cannoneer'];
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try {
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for(const id of classes){
   const context=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390}}),p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(external||host.url);
   await p.locator('[data-menu-action=new]').tap();
   await p.locator('.class-card:has(.hero-'+id+')').tap();
   await p.locator('input').fill('StrideQA'+id);
   await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
   const result=await p.evaluate(async id=>{
    const s=Auralis.game.scene.getScene('world'),r=s.rig,actor=r.painted,h=s.hero,spec=await import('/js/equipment/items.js');
    const slots=['chest','pants','gloves','boots','weapon',...(id==='paladin'?['shield']:[])];
    function outfit(tier){h.equipment=Object.fromEntries(slots.map(slot=>{const key=(slot==='weapon'?'weapon_'+id:slot)+'_'+tier;return [slot,{id:key,rarity:'common',quantity:1}];}).filter(([,item])=>spec.itemDefinition(item)));}
    outfit(0);
    const basic={active:true,progress:.45,index:0,impactAt:.63,cycleId:1},axis={x:1,y:0};
    r.update(.016,axis,basic,0,3,0);
    await r.combatStride.lower?.ready;
    const getFrame=()=>String(r.combatStride.lower.currentFrame);
    let transitions=0,active=0,shots=0,retained=0,uploads=0,sampleGear=0;
    const gl=s.game.renderer.gl,original=[gl.texImage2D,gl.texSubImage2D];
    gl.texImage2D=function(...v){uploads++;return original[0].apply(this,v);};
    gl.texSubImage2D=function(...v){uploads++;return original[1].apply(this,v);};
    try {
     for(const tier of [0,11]){
      outfit(tier);
      // Verify the exact same upper combat frame/sockets when legs move.
      for(let d=0;d<8;d++){
       const angle=d*Math.PI/4,pace={x:Math.cos(angle),y:Math.sin(angle)};
       for(const offset of [0,Math.PI/2,Math.PI]){
        r.update(.016,{x:0,y:0},basic,angle,0);
        const before=actor.currentFrame,prior=r.weaponMuzzleScreen();
        for(let i=0;i<4;i++){
         const old=getFrame();r.update(.016,pace,basic,angle,5,angle+offset);
         if(r.combatStride.root.visible){active++;if(getFrame()!==old)transitions++;if(r.combatStride.lower.wardrobe?.drawn?.has('boots')||r.combatStride.lower.layers.reference?.replaces('boots'))sampleGear++;}
         if(actor.currentFrame===before)retained++;
         const next=r.weaponMuzzleScreen();if(prior&&next&&Math.hypot(prior.x-next.x,prior.y-next.y)<.05)shots++;
        }
        r.update(.016,{x:0,y:0},basic,angle,0);
        if(r.combatStride.root.visible||actor.sprite.isCropped)throw Error('Stationary attack kept split');
       }
      }
     }
    }finally{[gl.texImage2D,gl.texSubImage2D]=original;}
    outfit(0);r.update(.016,axis,basic,0,5,0);

    return {active,transitions,retained,shots,uploads,sampleGear};
   },id);
   console.log(id,JSON.stringify(result));
   assert.ok(result.active>=140&&result.transitions>=100&&result.retained>=192,JSON.stringify(result));
   const tap=await context.newCDPSession(p),joy=await p.locator('#joy').boundingBox(),attack=await p.locator('#attack').boundingBox();
   const send=(type,touchPoints=[])=>tap.send('Input.dispatchTouchEvent',{type,touchPoints});
   const thumb={id:1,x:joy.x+joy.width*.72,y:joy.y+joy.height*.5};
   const finger={id:2,x:attack.x+attack.width*.5,y:attack.y+attack.height*.5};
   await send('touchStart',[thumb]);await send('touchStart',[thumb,finger]);
   const activeCheck=()=>{const s=Auralis.game.scene.getScene('world');return s.rig.combatStride?.root?.visible&&s.heroMovedThisFrame&&s.rig.animationState==='attack';};
   await p.waitForFunction(activeCheck,undefined,{timeout:5000});
   await send('touchEnd');
   await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return !s.heroMovedThisFrame&&!s.rig.combatStride?.root.visible;});
   await tap.detach();
   assert.deepEqual(errors,[]);
   if(process.env.AURALIS_STRIDE_CAPTURE){
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),r=s.rig;
     s.scene.pause();s.cameras.main.setZoom(s.cameras.main.zoom*3);
     r.update(.016,{x:1,y:0},{active:true,progress:.45,index:0,impactAt:.63,cycleId:4},0,7,0);
    });
    await p.screenshot({path:process.env.AURALIS_STRIDE_CAPTURE+'-'+id+'.png'});
   }
   await context.close();
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
