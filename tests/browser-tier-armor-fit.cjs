const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  for(const classId of ['archer','warrior']){
   const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(process.env.AURALIS_URL||host.url);
   await p.locator('[data-menu-action=new]').tap();
   await p.locator('.class-card:has(.hero-'+classId+')').tap();
   await p.locator('input').fill('ArmorFitQA');
   await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive,null,{timeout:60000});
   const results=await p.evaluate(async classId=>{
    const s=Auralis.game.scene.getScene('world'),{EquipmentPreview}=await import('/js/ui/EquipmentPreview.js');
    const slots=['chest','pants','gloves','boots'];
    const img=document.createElement('img'),preview=new EquipmentPreview(s,img,document.createElement('p'));
    const equipment=(tier,pieces)=>Object.fromEntries(pieces.map(slot=>[slot,{id:(slot==='weapon'?'weapon_'+classId:slot)+'_'+tier,rarity:'common'}]));
    const out=[];
    const configurations=[[11,['weapon']],...Array.from({length:12},(_,i)=>[i,[...slots,'weapon']]),...Array.from({length:12},(_,i)=>[i,['chest','weapon']]),...slots.filter(slot=>slot!=='chest').map(slot=>[11,[slot,'weapon']])];
    for(const [tier,pieces] of configurations){
     if(!await preview.refresh({...s.hero,equipment:equipment(tier,pieces)}))throw Error('Preview failed for '+tier+' '+pieces);
     await img.decode();
     const canvas=Object.assign(document.createElement('canvas'),{width:img.naturalWidth,height:img.naturalHeight});
     const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
     const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
     let top=canvas.height,bottom=-1;
     for(let row=0;row<canvas.height;row++)for(let col=0;col<canvas.width;col++)if(data[(row*canvas.width+col)*4+3]>64){top=Math.min(top,row);bottom=row;}
     out.push({tier,pieces,top,bottom,height:canvas.height,art:img.src});
    }
    preview.destroy();return out;
   },classId);
   assert.deepEqual(errors,[]);
   for(const r of results)assert.ok(r.top>=2&&r.bottom<=r.height-3&&r.bottom-r.top>130,JSON.stringify({...r,art:undefined}));
   assert.equal(new Set(results.map(r=>r.art)).size,28,classId+' previews should show distinct items/tiers');
   await p.close();
   console.log('PASS '+classId+': starter plus 11 tier sets, standalone chest for every tier, and other individual slots, all inside the avatar crop');
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
