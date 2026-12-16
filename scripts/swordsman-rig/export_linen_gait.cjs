// Run against the v95 wardrobe renderer and full game assets.
// Set AURALIS_GAIT_EXPORT=1 on the page to exercise the exact source painter.
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('../../tests/browserHarness.cjs');
const fs=require('node:fs');
const out=process.env.AURALIS_LINEN_EXPORT;
const benchOnly=process.env.AURALIS_LINEN_BENCH==='1';
const selected=(process.env.AURALIS_LINEN_SLOTS||'pants,boots,chest,gloves').split(',');
(async()=>{
 const server=await startServer(),browser=await chromium.launch(launchOptions);
 try{
  const c=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const p=await c.newPage();
  await p.goto(server.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-warrior)').tap();await p.locator('input').fill('LinenBenchmark');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
  const bench=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),a=s.rig.painted,h=s.hero,w=a.layers.reference.linen;
   const source=['weapon','chest','pants','boots','gloves'];
   const ids=['weapon_warrior_0','chest_0','pants_0','boots_0','gloves_0'];
   const tools={stats:{}};
   for(const [name,method] of [['legs','paintLegs'],['wardrobe','update']]){
    const f=w[method];w[method]=function(...args){const start=performance.now();try{return f.apply(this,args);}finally{(tools.stats[name]??=[]).push(performance.now()-start);}};
   }
   function run(name,slots,state){
    h.equipment=Object.fromEntries(slots.map(i=>[source[i],{id:ids[i],rarity:'common'}]));
    for(let i=0;i<80;i++){a.swordsmanPhase=(i%24+.3)/24;a.update(state,0,1/60,{joystickMagnitude:1});}
    tools.stats={};const start=performance.now();
    for(let i=0;i<360;i++){a.swordsmanPhase=(i%24+.3)/24;a.update(state,0,1/60,{joystickMagnitude:1});}
    const summary=Object.fromEntries(Object.entries(tools.stats).map(([k,t])=>[k,{calls:t.length,p95:Math.round(t.sort((a,b)=>a-b)[Math.floor(t.length*.95)]*1000)/1000,total:Math.round(t.reduce((sum,z)=>sum+z,0))}]));
    return {name,total:Math.round(performance.now()-start),...summary};
   }
   return [run('стоя с комплектом',[0,1,2,3,4],'idle'),run('бег с мечом без комплекта',[0],'run'),run('бег в полном комплекте',[0,1,2,3,4],'run'),run('бег в комплекте без меча',[1,2,3,4],'run')];
  });
  console.log(JSON.stringify(bench,null,2));
  if(benchOnly)return;
  fs.mkdirSync(out,{recursive:true});
  for(const [armed,samples] of [[true,24],[false,40]])for(let d=0;d<8;d++){
   const result=await p.evaluate(({armed,samples,d,slots})=>{
    const s=Auralis.game.scene.getScene('world'),a=s.rig.painted,h=s.hero,w=a.layers.reference.linen;
    w.updateBakedGait=()=>false; // Exercise the source painter when regenerating, not the existing atlas.
    const dest=document.createElement('canvas');dest.width=100;dest.height=112;
    const ctx=dest.getContext('2d');ctx.imageSmoothingQuality='high';
    const out=[];
    for(const [pi,joystickMagnitude] of [.36,.96].entries())for(let n=0;n<samples;n++){
     let f;
     for(const slot of slots){
      h.equipment={...(armed?{weapon:{id:'weapon_warrior_0',rarity:'common'}}:{}),[slot]:{id:slot+'_0',rarity:'common'}};
      a.swordsmanPhase=(n+.25)/samples;a.update('run',d*Math.PI/4,.016,{joystickMagnitude});
      f=a.sprite.frame.name;
      if(!w.slots.has(slot)||!w.render.canvas)throw Error('Missing '+slot+' '+f);
      ctx.clearRect(0,0,100,112);ctx.drawImage(w.render.canvas,0,0,100,112);
      out.push([String(f),slot,dest.toDataURL('image/png').split(',')[1]]);
     }
    }
    return out;
   },{armed,samples,d,slots:selected});
   for(const [f,s,b] of result)fs.writeFileSync(out+'/'+(armed?'armed':'plain')+'-'+f+'-'+s+'.png',Buffer.from(b,'base64'));
   console.log(armed?'armed':'plain',d,result.length);
  }
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
