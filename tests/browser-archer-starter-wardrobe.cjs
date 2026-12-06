const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await p.locator('.class-card:has(.hero-archer)').tap();
  await p.locator('input').fill('WardrobeQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists('archer-starter-wardrobe'),{},{timeout:35000});
  const result=await p.evaluate(async()=>{
   const scene=Auralis.game.scene.getScene('world'),r=scene.rig,a=r.painted,h=scene.hero;
   const directions=[0,Math.PI/4,Math.PI/2,Math.PI*.75,Math.PI,-Math.PI*.75,-Math.PI/2,-Math.PI/4];
   const wardrobe=a.wardrobe,slots=['chest','pants','boots','gloves'];
   const catalogue=s=>({id:s+'_0',rarity:'common'});
   const put=s=>h.equipment[s]=catalogue(s);
   const idle=()=>a.update('idle',Math.PI/2,.016);
   let count=0;
   const check=(tag)=>{
    const b=a.sprite;
    for(const slot of slots){
     const layer=wardrobe.views[slot];
     if(!layer?.visible||!wardrobe.drawn.has(slot)||layer.frame.name.split('/').at(-1)!==String(b.frame.name).split('/').at(-1))throw Error(tag+' '+JSON.stringify({slot,layer:layer?.frame.name,key:b.texture.key,frame:b.frame.name,drawn:[...wardrobe.drawn]}));
     if(layer.flipX!==b.flipX||layer.originX!==b.originX||layer.originY!==b.originY||layer.rotation!==b.rotation||layer.x!==b.x||layer.y!==b.y)throw Error('Pose detached: '+tag);
     if(a.layers.slots[slot].visible)throw Error('Placeholder showing over fitted art');
    }
    count++;
   };
   for(const s of slots)put(s);
   h.equipment.weapon={id:'weapon_archer_0',rarity:'common'};
   for(const angle of directions){
    a.update('idle',angle,.016);check('idle');
    for(const joystickMagnitude of [.35,1])for(let n=0;n<12;n++){
     a.update('run',angle,.016,{joystickMagnitude,travelDistance:4.7});check('gait');
    }
    for(let n=0;n<3;n++)for(const progress of [0,.28,.59,.9]){
     const basic={progress,lean:0,impact:.65,move:{id:'archer',shape:'draw'},archerShot:n?{variant:n-1,frame:Math.floor(progress*15),draw:0}:null};
     a.update('attack',angle,.016,{basic});check('auto'+n);
    }
    for(let i=0;i<15;i++)for(const progress of [0,.28,.59,.9]){
     a.update('special',angle,.016,{skillId:'archer_'+i,progress});check('skill'+i);
    }
   }
   for(const s of slots){
    delete h.equipment[s];idle();
    if(wardrobe.views[s].visible||a.layers.slots[s].visible||slots.some(k=>k!==s&&!wardrobe.views[k].visible))throw Error('Unequip hid wrong slot '+s);
    put(s);
   }
   h.equipment.pants={id:'pants_1',rarity:'common'};idle();
   if(wardrobe.views.pants.visible||!a.layers.slots.pants.visible||!wardrobe.views.chest.visible)throw Error('Mixing items did not restore existing pants visual');
   put('pants');idle();
   if(!a.layers.starterBowArt?.visible)throw Error('Approved bow no longer renders');
   return {count,atlasFrames:Auralis.game.textures.get('archer-starter-wardrobe').getFrameNames().length};
  });
  assert.equal(result.count,776);
  assert.equal(result.atlasFrames,3336);
  if(process.env.AURALIS_FITTING_QA){
   const image=await p.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),a=s.rig.painted,b=a.sprite,rect=s.add.renderTexture(0,0,320,300);rect.removeFromDisplayList();
    const sprites=[b,...Object.values(a.wardrobe.views)].filter(x=>x.visible);
    sprites.forEach(original=>{
     const node=s.add.image(0,0,original.texture.key,original.frame.name).setFlipX(original.flipX)
      .setOrigin(original.originX,original.originY).setScale(original.scaleX*2.7,original.scaleY*2.7);
     node.removeFromDisplayList();rect.draw(node,160+original.x*2.7,262+original.y*2.7);node.destroy();
    });
    const data=await new Promise(ok=>rect.snapshot(im=>ok(im.src)));rect.destroy();return data;
   });
   require('node:fs').writeFileSync(process.env.AURALIS_FITTING_QA,Buffer.from(image.split(',')[1],'base64'));
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',result,'and independent removal/mixed items; approved shortbow remains visible.');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
