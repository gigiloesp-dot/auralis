const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const classes=process.env.AURALIS_CLASSES?.split(',')||['warrior','archer','assassin','mage','paladin','cannoneer'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const id of classes){
   const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   const errors=[];p.on('pageerror',err=>errors.push(err.message));
   await p.goto(process.env.AURALIS_URL||host.url);
   await p.locator('[data-menu-action=new]').tap();
   await p.locator('.class-card:has(.hero-'+id+')').tap();
   await p.locator('input').fill('GlowQA');
   await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive,{},{timeout:60000});
   const info=await p.evaluate(async id=>{
    const sc=Auralis.game.scene.getScene('world'),r=sc.rig.painted,h=sc.hero;
    const {basicAttackMotion}=await import('/js/combat/attackChoreography.js');
    const check=(v,m)=>{if(!v)throw Error(id+' '+m);};
    const nodes=()=>r.layers?.refinementEffects?.nodes;
    const get=key=>nodes()?.[key]?.node;
    const torch=()=>get('weapon');
    const parent=(node,root)=>{for(let p=node;p;p=p.parentContainer)if(p===root)return true;return false;};
    const pose=(state,d,m,i=0)=>r.update(state,d*Math.PI/4,.027,{joystickMagnitude:m,travelDistance:2,progress:.63,impactAt:.63,index:i,basic:state==='attack'?basicAttackMotion(id,i,.63,.63):null});
    let samples=0;const centres=new Set(),styles=new Set();
    function checkReady(rank){
     check(torch()?.visible&&nodes().weapon.rank===rank,'weapon effect absent or wrong rank '+rank);
     const v=nodes().weapon;
     check(v.atlas&&v.rear.visible&&parent(torch(),r.root)&&parent(v.rear,r.root),'weapon atlas unparented or empty');
     check(v.rear.parentContainer===torch().parentContainer&&v.rear.parentContainer.getIndex(v.rear)<torch().parentContainer.getIndex(torch()),'rear light misplaced');
     check(v.atlas.frames===16,'unexpected frame count');
     check(Math.abs(v.node.displayWidth-v.atlas.w*v.sx)<.02,'2x source pixel density must not double world size');
     if(v.neighbor){
      const layer=v.node.parentContainer;
      check(layer.getIndex(v.rear)<layer.getIndex(v.neighbor)&&layer.getIndex(v.neighbor)<layer.getIndex(v.node),'not straddling actual weapon layer');
     }
     check(get('chest')?.visible&&nodes().chest.rank===8,'legendary armor effect absent');
     check(!get('boots'),'unsupported boots emitted glow');
     if(id==='assassin')check(get('offHand')?.visible,'missing second dagger');
     if(id==='paladin'){
      const sh=nodes().shield;
      check(sh.node.visible&&sh.rear.visible&&sh.atlas&&sh.profile.startsWith('shield-'),'missing contour-aligned shield');
      check(Math.abs(sh.node.displayWidth-sh.atlas.w*sh.sx)<.02,'shield expansion ignores atlas resolution');
     }
     check(get('chest').alpha<.36,'legendary torso should be around half as bright');
    }
    for(const tier of [0,11]){
     h.equipment={weapon:{id:'weapon_'+id+'_'+tier,rarity:tier?'legendary':'common',refinement:13},
      chest:{id:'chest_11',rarity:'legendary',refinement:8},boots:{id:'boots_11',rarity:'legendary',refinement:13}};
     if(id==='paladin')h.equipment.shield={id:tier?'shield_11':'paladinStarterShield',rarity:tier?'legendary':'common',refinement:10};
     pose('idle',0,0);checkReady(13);
     const fx=torch(),beforeTexture=fx.texture,rear=nodes().weapon.rear;
     for(let d=0;d<8;d++)for(const [state,m,j] of [['idle',0,0],['run',.45,0],['run',1,0],['attack',0,0],['attack',0,1],['attack',0,2],['hurt',0,0]]){
      pose(state,d,m,j);checkReady(13);
      check(torch()===fx&&fx.texture===beforeTexture&&nodes().weapon.rear===rear,'recreated/repainted at runtime');
      check([fx.x,fx.y,fx.rotation,fx.scaleX,fx.scaleY].every(Number.isFinite),'non-finite transform');
      const p=fx.getWorldTransformMatrix().transformPoint(0,0,{});
      const b=r.root.getWorldTransformMatrix().transformPoint(0,0,{});
      check(Math.hypot(p.x-b.x,p.y-b.y)<160,'effect detached from character');
      centres.add([Math.round(p.x-b.x),Math.round(p.y-b.y)].join(','));
      samples++;
     }

    }
    if(id==='warrior')check(r.tierSword?.blade,'greatsword fitted art missing');
    for(let rank=1;rank<=13;rank++){
     h.equipment.weapon.refinement=rank;pose('idle',rank%8,0);checkReady(rank);
     styles.add(torch().texture.key);
    }
    check(centres.size>=8&&styles.size===13,'motion and palettes are not distinct');
    const beforeFrame=nodes().weapon.frame,stableAtlas=nodes().weapon.atlas;
    for(let i=0;i<18;i++)pose('idle',0,0);
    check(beforeFrame!==nodes().weapon.frame&&stableAtlas===nodes().weapon.atlas,'frame selection did not animate a shared atlas');
    h.equipment.chest.rarity='epic';delete h.equipment.weapon;delete h.equipment.shield;
    pose('run',0,1);
    check(!torch().visible&&!get('chest').visible&&!get('shield')?.visible&&!get('offHand')?.visible,'ghost glow after removal');
    return {class:id,samples,poses:centres.size,ranks:styles.size};
   },id);
   if(process.env.AURALIS_GLOW_CAPTURES&&['warrior','archer'].includes(id)){
    await p.evaluate(id=>{
     const sc=Auralis.game.scene.getScene('world');sc.hero.equipment={
      weapon:{id:'weapon_'+id+'_11',rarity:'legendary',refinement:id==='warrior'?13:9},
      chest:{id:'chest_11',rarity:'legendary',refinement:id==='warrior'?11:8}
     };sc.cameras.main.setZoom(2.6);
    },id);
    await p.waitForTimeout(300);
    await p.screenshot({path:process.env.AURALIS_GLOW_CAPTURES+'/'+id+'.png'});
   }
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify(info));
   await p.close();
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exit(1);});
