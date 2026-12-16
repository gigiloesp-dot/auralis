const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{let b;const host=process.env.AURALIS_URL?null:await startServer();try{
 b=await chromium.launch(launchOptions);
 const p=await b.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.AURALIS_URL||host.url);await p.locator('[data-menu-action=new]').tap();await p.locator('.class-card:has(.hero-warrior)').tap();await p.locator('input').fill('Tier56QA');await p.locator('.menu-content>button.primary').tap();
 await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
 const result=await p.evaluate(async()=>{
  const s=Auralis.game.scene.getScene('world'),h=s.hero,actor=s.rig.painted;
  const {swordsmanTierBodyFrame,swordsmanTierSwordPose}=await import('/js/characters/SwordsmanTierSword.js');
  const {addItem,equipItem}=await import('/js/equipment/items.js');
  const {itemArt,itemSummary}=await import('/js/ui/itemPresentation.js');
  h.level=56;h.inventory=[];
  for(const slot of ['chest','pants','gloves','boots','weapon']){
    const id=(slot==='weapon'?'weapon_warrior':slot)+'_11';addItem(h,{id,rarity:'legendary',affix:'critical10'});if(!equipItem(h,h.inventory.length-1).ok)throw Error(id);
  }
  let uploads=0;const T=Phaser.Textures.TextureManager.prototype,orig=T.addImage,origCanvas=T.addCanvas,C=Phaser.Textures.CanvasTexture.prototype,refresh=C.refresh;
  const swordSlots=[],seen=new Set();let handFrames=0;
  T.addImage=function(key,...x){if(key.includes('swordsman-tier')||key.includes('warrior-linen'))uploads++;return orig.apply(this,[key,...x]);};
  T.addCanvas=function(key,...x){if(key.includes('swordsman-tier')||key.includes('warrior-linen'))uploads++;return origCanvas.apply(this,[key,...x]);};
  C.refresh=function(...x){if(this.key.includes('swordsman-tier')||this.key.includes('warrior-linen'))uploads++;return refresh.apply(this,x);};
  try{
   for(let direction=0;direction<8;direction++){
    const angle=direction*Math.PI/4;
    for(const pace of [.3,1]){
     for(let i=0;i<48;i++){
      s.rig.update(.01667,{x:Math.cos(angle)*pace,y:Math.sin(angle)*pace},{active:false},angle,3.8*pace);
      if(!actor.sprite.texture.key.includes('swordsman-tier-body-clean')||!actor.tierSword?.blade?.visible)throw Error('Missing tier blade: '+actor.sprite.texture.key);
      if(actor.tierSword.hand?.visible)handFrames++;
      seen.add(actor.sprite.frame.name);
     }
    }
    for(let swing=0;swing<3;swing++)for(let i=0;i<29;i++){
     s.rig.update(.01667,{x:0,y:0},{active:true,index:swing,progress:i/29,impactAt:.63},angle);
     if(!actor.sprite.texture.key.includes('swordsman-tier-body-clean')||!actor.tierSword?.blade?.visible)throw Error('Missing attack sword '+direction);
     if(actor.tierSword.hand?.visible)handFrames++;
     seen.add(actor.sprite.frame.name);
    }
   }
   for(const slot of ['chest','pants','gloves','boots','weapon']){
    const item=h.equipment[slot], bag=itemArt(item,undefined,'warrior'), shop=itemSummary(item,{classId:'warrior'});
    const same=(e)=>e.querySelector('[data-fitted-art] svg')?.outerHTML||null;
    swordSlots.push([slot,same(bag),same(shop),bag.querySelector('[data-fitted-art]')?.dataset.fittedArt,actor.layers.reference.replaces(slot)]);
   }
   return {realFrames:seen.size,full:!!swordsmanTierBodyFrame('clean',1159),transforms:!!swordsmanTierSwordPose(1159),uploads,handFrames,swordSlots};
  }finally{T.addImage=orig;T.addCanvas=origCanvas;C.refresh=refresh;}
 });
 assert.equal(result.full,true);assert.equal(result.transforms,true);
 assert.ok(result.realFrames>500,result.realFrames);assert.ok(result.handFrames>80,result.handFrames);
 assert.equal(result.uploads,0);
 for(const [slot,bag,shop,key,fit] of result.swordSlots){assert.ok(bag);assert.equal(bag,shop);assert.match(key,new RegExp('tier-11-'+slot+'$'));assert.equal(fit,true);}
 assert.deepEqual(errors,[]);
 console.log('PASS static Swordsman tier armor and blades: ',{rendered:result.realFrames,nearHandFrames:result.handFrames,uploads:result.uploads,matchingShopAndInventory:5});
 await p.locator('#pause-btn').tap();await p.locator('[data-pause-action=equipment]').tap();await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
 if(process.env.AURALIS_SCREENSHOT)await p.locator('#equipment-panel').screenshot({path:process.env.AURALIS_SCREENSHOT});
}finally{await b?.close();await host?.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
