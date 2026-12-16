const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  const url=process.env.AURALIS_URL||host.url;
  await p.route(url+'/wardrobe-test.html*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script src="/assets/vendor/phaser-3.90.0.min.js"></script><div id="game"></div>'}));
  await p.goto(url+'/wardrobe-test.html'+(process.env.ARCHER_LOOKS?'?checkLooks':''));
  const {list:results,board}=await p.evaluate(async()=>{
   const {ArcherTierFit,queueArcherTierEquipment}=await import('/js/characters/ArcherTierEquipment.js');
   const {archerWardrobePipeline,archerWardrobeMaterial}=await import('/js/characters/ArcherWardrobePipeline.js');
   const {ARCHER_REFRESH_KEY,ARCHER_REFRESH_DIR,ARCHER_REFRESH_DIRECTIONS,archerRefreshPose}=await import('/js/characters/animations/archerRefresh.js');
   return new Promise((resolve,reject)=>{
    new Phaser.Game({type:Phaser.WEBGL,width:64,height:64,parent:'game',scene:{
     preload(){
      queueArcherTierEquipment(this);
      this.load.multiatlas(ARCHER_REFRESH_KEY,ARCHER_REFRESH_DIR+'atlas.json',ARCHER_REFRESH_DIR);
     },
     async create(){
      let ref,rt,cpu,gpu;
      try{
       const pipe=archerWardrobePipeline(this);
       if(!pipe)throw Error('GPU fitter unavailable');
       ref=new ArcherTierFit(this);
       rt=this.add.renderTexture(0,0,112,140).removeFromDisplayList();
       cpu=this.add.image(0,0,'__WHITE').setOrigin(0).removeFromDisplayList();
       gpu=this.add.image(0,0,'__WHITE').setOrigin(0).removeFromDisplayList().setPipeline(pipe);
       const ctx=Object.assign(document.createElement('canvas'),{width:112,height:140}).getContext('2d',{willReadFrequently:true});
       const frames=this.textures.get(ARCHER_REFRESH_KEY);
       const read=sprite=>new Promise((res,rej)=>{
        rt.clear();rt.draw(sprite);
        rt.snapshotArea(0,0,112,140,img=>{
         try{ctx.clearRect(0,0,112,140);ctx.drawImage(img,0,0);res(ctx.getImageData(0,0,112,140).data);}
         catch(err){rej(err);}
        });
       });
       const board=Object.assign(document.createElement('canvas'),{width:112*8,height:140*2}),g=board.getContext('2d');
       async function full(face,c){
        const d=archerRefreshPose(face,'idle');
        const base=this.add.image(0,0,ARCHER_REFRESH_KEY,d.frame).setOrigin(0).removeFromDisplayList();
        const layers=['chest','pants','gloves','boots'].map(slot=>{
         const name=slot+'/'+d.frame;
         if(c){const f=ref.silhouette(slot,11,frames.get(name),face);return this.add.image(0,0,f.key,f.frame).setOrigin(0).removeFromDisplayList();}
         const t=this.add.image(0,0,ARCHER_REFRESH_KEY,name).setOrigin(0).removeFromDisplayList().setPipeline(pipe);
         t.pipelineData.archerWardrobe=archerWardrobeMaterial(slot,11,face);return t;
        });
        rt.clear();rt.draw([base,...layers]);
        const img=await new Promise(r=>rt.snapshotArea(0,0,112,140,r));
        base.destroy();layers.forEach(x=>x.destroy());return img;
       }
       if(globalThis.location.search.includes('checkLooks'))for(const [i,d] of ARCHER_REFRESH_DIRECTIONS.entries()){
        for(const [j,c] of [true,false].entries())g.drawImage(await full.call(this,d,c),i*112,j*140);
       }
       const list=[];
       for(const face of ARCHER_REFRESH_DIRECTIONS)for(const slot of ['chest','pants','gloves','boots']){
        for(const [tier,state] of [[4,'idle'],[11,'run'],[4,'attack'],[7,'special']]){
         const pose=archerRefreshPose(face,state,{joystickMagnitude:1,progress:.4,skillId:'archer_1'},.35);
         const name=slot+'/'+pose.frame;
         const fitted=ref.silhouette(slot,tier,frames.get(name),face);
         cpu.setTexture(fitted.key,fitted.frame);
         gpu.setTexture(ARCHER_REFRESH_KEY,name);
         gpu.pipelineData.archerWardrobe=archerWardrobeMaterial(slot,tier,face);
         const a=await read(cpu),b=await read(gpu);
         let count=0,color=0,large=0,alpha=0;
         for(let i=0;i<a.length;i+=4){
          alpha=Math.max(alpha,Math.abs(a[i+3]-b[i+3]));
          if(a[i+3]<180||b[i+3]<180)continue;
          count++;
          const diff=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;
          if(diff>20)large++;
          color+=diff;
         }
         if(!count)throw Error('Empty frame '+[face,state,slot,tier]);
         list.push({face,state,slot,tier,count,color:color/count,large:large/count,alpha});
        }
       }
       resolve({list,board:board.toDataURL()});
      }catch(e){reject(e);}
      finally{cpu?.destroy();gpu?.destroy();rt?.destroy();ref?.destroy();}
     }
    }});
   });
  });
  if(process.env.ARCHER_LOOKS)require('node:fs').writeFileSync(process.env.ARCHER_LOOKS,Buffer.from(board.split(',')[1],'base64'));
  assert.equal(results.length,128);
  const worst=results.reduce((a,b)=>a.color>b.color?a:b);
  assert.ok(worst.color<20,JSON.stringify(worst));
  assert.ok(results.every(x=>x.alpha<=3&&x.large<.41),JSON.stringify(results.filter(x=>x.alpha>3||x.large>=.41).slice(0,8)));
  assert.deepEqual(errors,[]);
  console.log('PASS 128 production GPU/CPU outfit views, all facings, four slots, idle, run, attack and skills',worst);
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
