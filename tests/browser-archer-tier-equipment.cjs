const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  // Blank same-origin fixture; the textures use the production loader and
  // actual registered atlas page rather than a runtime test implementation.
  const url=process.env.AURALIS_URL||host.url;
  await p.route(url+'/tier-test.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script src="/assets/vendor/phaser-3.90.0.min.js"></script><div id="game"></div>'}));
  await p.goto(url+'/tier-test.html');
  const actual=await p.evaluate(async()=>{
   const {ARCHER_TIER_KEY,ArcherTierFit,queueArcherTierEquipment}=await import('/js/characters/ArcherTierEquipment.js');
   const {starterBowPose}=await import('/js/characters/animations/archerStarterBow.js');
   const photo='/assets/actors/heroes/base/archer-new/page-0.webp';
   const source=(await (await fetch('/assets/actors/heroes/base/archer-new/atlas.json')).json()).textures[0].frames;
   return new Promise((resolve,reject)=>{
    new Phaser.Game({type:Phaser.WEBGL,width:150,height:150,parent:'game',scene:{
     preload(){queueArcherTierEquipment(this);this.load.image('poses',photo);},
     create(){
      try{
       if(!this.textures.exists(ARCHER_TIER_KEY)||!this.textures.exists('poses'))throw Error('missing art');
       const texture=this.textures.get('poses');
       const fit=new ArcherTierFit(this),armor=[];
       const snapshot=projected=>{
        const key=typeof projected==='string'?projected:projected.key;
        const t=this.textures.get(key),src=t.getSourceImage(),ctx=src.getContext('2d');
        const f=typeof projected==='string'?null:t.get(projected.frame);
        const b=f?ctx.getImageData(f.cutX,f.cutY,f.cutWidth,f.cutHeight).data:ctx.getImageData(0,0,src.width,src.height).data;
        const alpha=b.reduce((s,n,i)=>s+(i%4===3&&n>30?1:0),0);
        const ink=b.reduce((s,n,i)=>(Math.imul(s,16777619)^n)>>>0,2166136261);
        return {alpha,ink};
       };
       for(const slot of ['chest','pants','gloves','boots']){
        const b=source.find(x=>x.filename===slot+'/0'),r=b.frame,t=b.spriteSourceSize;
        const f=texture.add(b.filename,0,r.x,r.y,r.w,r.h);f.setTrim(b.sourceSize.w,b.sourceSize.h,t.x,t.y,t.w,t.h);
        const result=[];
        for(let tier=1;tier<=11;tier++)result.push(snapshot(fit.silhouette(slot,tier,f,'e')));
        armor.push(result);
       }
       const bows=[];
       const anchors={leftHand:{x:4,y:3},rightHand:{x:1,y:2}};
       for(const direction of ['e','se','s','sw','w','nw','n','ne']){
        for(const state of ['attack','run']){
         const b=starterBowPose({direction,state,anchors,scale:.39,gait:{pace:'run',phase:.25},registered:true});
         const result=[];
         for(let tier=1;tier<=11;tier++)result.push(snapshot(fit.bow(tier,b)));
         bows.push(result);
        }
       }
       fit.destroy();resolve({armor,bows});
      }catch(e){reject(e);}
     }
    }});
   });
  });
  assert.equal(actual.armor.length,4);assert.equal(actual.bows.length,16);
  for(const [i,set] of [...actual.armor,...actual.bows].entries()){
   assert.equal(new Set(set.map(x=>x.ink)).size,11,'visual duplicates in '+i);
   assert.ok(set.every(x=>x.alpha>4),'invisible item in '+i);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS production Phaser texture loads, distinct 11 tiers × four registered wardrobe masks, and bow fitted over all eight registered facings for carry and attack');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
