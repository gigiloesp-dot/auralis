const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-warrior)').tap();await p.locator('input').fill('TunicRotation');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
  const cases=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig.painted,h=s.hero,w=r.layers.reference.linen;
   const results=[];
   const check=(name,body,layer)=>{
    if(!layer?.visible)throw Error('Missing layer: '+name);
    const m=body.getWorldTransformMatrix(),n=layer.getWorldTransformMatrix(),
     slope=q=>Math.atan2(q.b,q.a),diff=Math.abs(slope(m)-slope(n));
    if(diff>1e-6||Math.abs(m.tx-n.tx)>1e-6||Math.abs(m.ty-n.ty)>1e-6)
      throw Error(name+' detaches from the body: body '+slope(m)+' vs cloth '+slope(n));
    results.push(name);
   };
   for(const kit of [['chest'],['chest','pants'],['chest','pants','gloves','boots']])for(const equipped of [false,true]){
    h.equipment=Object.fromEntries(kit.map(k=>[k,{id:k+'_0',rarity:'common'}]));
    if(equipped)h.equipment.weapon={id:'weapon_warrior_0',rarity:'common'};
    for(let d=0;d<8;d++)for(let index=0;index<3;index++)for(const progress of [.21,.49,.63,.79]){
     const lean=progress<.5?-.23:.22;
     r.update('attack',d*Math.PI/4,.016,{index,progress,impactAt:.63,basic:{lean,arc:0,move:{id:'sweep'}}});
     check('attack/'+kit.join(',')+':'+equipped+':'+d+':'+index+':'+progress,r.sprite,w.sprite);
    }
    for(const state of ['hurt','death'])for(let d=0;d<8;d++){
     r.update('idle',d*Math.PI/4,0);
     r.update(state,d*Math.PI/4,.22);
     check(state+'/'+kit.join(',')+':'+d,r.sprite,w.sprite);
    }
    r.update('idle',Math.PI/2,0);
    r.update('run',Math.PI/2,.016,{joystickMagnitude:1});
    if(w.renderMode!=='baked-gait')throw Error('Movement no longer uses baked clothing');
    check('run/'+kit.join(',')+':'+equipped,r.sprite,w.gait.chest);
   }
   return results.length;
  });
  assert.equal(cases,678);
  console.log('PASS '+cases+' garment matrix checks: armed/unarmed attacks, hurt, death and cached movement');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
