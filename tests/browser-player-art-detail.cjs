const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {writeFileSync}=require('node:fs');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const classes=(process.env.AURALIS_ART_CLASSES||'warrior,archer,assassin,mage,paladin,cannoneer').split(',');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for(const id of classes){
   const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   const errors=[];p.on('pageerror',err=>errors.push(err.message));
   await p.goto(external||host.url);
   await p.locator('[data-menu-action=new]').tap();
   await p.locator('.class-card:has(.hero-'+id+')').tap();
   await p.locator('input').fill('ArtDetailQA');
   await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:60000});
   const result=await p.evaluate(async ({id,capture})=>{
    const sc=Auralis.game.scene.getScene('world');
    const {EquipmentPreview}=await import('/js/ui/EquipmentPreview.js');
    const {PaintedActor}=await import('/js/characters/PaintedActor.js');
    const {ACTOR_DETAIL_PIPELINE}=await import('/js/characters/ActorDetailPipeline.js');
    if(sc.rig.painted.sprite.pipeline?.name!==ACTOR_DETAIL_PIPELINE)throw Error('World hero lacks detail sampling');
    if(sc.monsters.monsters.some(m=>m.painted?.sprite?.pipeline?.name===ACTOR_DETAIL_PIPELINE))throw Error('Unexpected monster pipeline override');
    sc.hero.equipment={weapon:{id:'weapon_'+id+'_11',rarity:'legendary'},...Object.fromEntries(['chest','pants','gloves','boots'].map(s=>[s,{id:s+'_11',rarity:'legendary'}]))};
    if(id==='paladin')sc.hero.equipment.shield={id:'shield_11',rarity:'legendary'};
    if(id==='archer'){
     const actor=sc.rig.painted,base=sc.textures.get(actor.entry.key),has=base.has;
     // Compare against the actual former half-density pose at the same
     // facing, including collar transforms and the ready bow's grip.
     const sample=()=>{
      const b=actor.sprite,w=actor.wardrobe.views.chest,bow=actor.layers.starterBowArt;
      if(!w?.visible||!bow?.visible)throw Error('Missing fitted chest or bow');
      return {native:[b.frame.realWidth,b.frame.realHeight],
       transform:[w.x,w.y,w.scaleX,w.scaleY,w.originY,bow.x,bow.y,bow.rotation,bow.scaleX,bow.scaleY],
       anchors:actor.layers.anchors};
     };
     for(let facing=0;facing<8;facing++){
      const direction=facing*Math.PI/4;
      actor.update('idle',direction,0,{});const native=sample();
      let previous;
      try{base.has=key=>String(key).startsWith('idle/')?false:has.call(base,key);actor.update('idle',direction,0,{});previous=sample();}
      finally{base.has=has;}
      if(native.native.join()!=='192,256'||previous.native.join()!=='96,128')throw Error('Archer native idle source not active');
      if(native.transform.some((v,i)=>Math.abs(v-previous.transform[i])>.0001))throw Error('Archer idle clothing or bow shifted '+facing);
      if(JSON.stringify(native.anchors)!==JSON.stringify(previous.anchors))throw Error('Archer idle registration changed '+facing);
     }
    }
    if(['mage','paladin'].includes(id)){
     const actor=sc.rig.painted;
     for(let facing=0;facing<8;facing++){
      actor.update('idle',facing*Math.PI/4,0,{});
      const b=actor.sprite,w=actor.wardrobe.views.chest;
      if(b.frame.realWidth!==192||b.frame.realHeight!==256)throw Error('Idle is not native-resolution '+id);
      if(!w?.visible||!actor.wardrobe.drawn.has('chest'))throw Error('Missing fitted torso '+id+'/'+facing);
      const worldBaseline=s=>s.frame.realHeight*s.originY*s.scaleY;
      if(Math.abs(worldBaseline(b)-worldBaseline(w))>.001)throw Error('Torso lost ground registration '+id+'/'+facing);
      if(w.x!==b.x||w.y!==b.y||Math.abs(b.rotation-w.rotation)>.0001)throw Error('Torso shifted from painted body '+id+'/'+facing);
      const a=actor.layers.anchors;
      if(!a.neck||!a.hips||a.neck.y>=a.hips.y)throw Error('Native pose lost authored neck/hip registration '+id+'/'+facing);
      if(!actor.layers.hasWeapon)throw Error('Native pose lost equipped grip '+id+'/'+facing);
     }
    }
    const img=document.createElement('img'),preview=new EquipmentPreview(sc,img,document.createElement('p'));
    const draw=async()=>{
     if(!await preview.refresh(sc.hero))throw Error('Failed to draw real equipped preview');
     await img.decode();const canvas=document.createElement('canvas');
     canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
     const c=canvas.getContext('2d');c.drawImage(img,0,0);
     return c.getImageData(0,0,canvas.width,canvas.height).data;
    };
    const sharp=await draw(),sharpImage=img.src,update=PaintedActor.prototype.update;
    let original;
    try{
     PaintedActor.prototype.update=function(...args){
      if(this!==sc.rig.painted&&this.sprite?.pipeline?.name===ACTOR_DETAIL_PIPELINE)this.sprite.resetPipeline();
      return update.apply(this,args);
     };
     original=await draw();
    }finally{PaintedActor.prototype.update=update;preview.destroy();}
    let colored=0,alpha=0,solid=0;
    for(let i=0;i<sharp.length;i+=4){
     if(sharp[i+3]!==original[i+3])alpha++;
     if(sharp[i+3]>245)solid++;
     if(sharp[i]!==original[i]||sharp[i+1]!==original[i+1]||sharp[i+2]!==original[i+2])colored++;
    }
    return {colored,alpha,solid,nativeFrame:[sc.rig.painted.sprite.frame.realWidth,sc.rig.painted.sprite.frame.realHeight],...(capture?{images:[img.src,sharpImage]}:{})};
   },{id,capture:!!process.env.AURALIS_ART_CAPTURE});
   if(result.images){for(const [i,name] of ['before','after'].entries())writeFileSync(process.env.AURALIS_ART_CAPTURE+'/'+id+'-'+name+'.png',Buffer.from(result.images[i].split(',').pop(),'base64'));delete result.images;}
   assert.ok(result.solid>1000);
   assert.ok(result.colored>150,'detail should change real pixels');
   if(id==='mage')assert.ok(result.alpha<500,'only the existing animated staff glow changes alpha');else assert.equal(result.alpha,0,'detail must not change the outline');
   assert.deepEqual(errors,[]);
   console.log(id,JSON.stringify(result));
   await p.close();
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
