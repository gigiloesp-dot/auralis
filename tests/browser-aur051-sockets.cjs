const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');

(async()=>{const server=await startServer();let browser;
try{
 browser=await chromium.launch(launchOptions);
 const errors=[];
 const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),page=await ctx.newPage();
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/socket-harness.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><script src="/assets/vendor/phaser-3.90.0.min.js"></script><script type="module">
  import {ACTOR_ART} from '/js/assets/actorArt.js';
  window.qaGame=new Phaser.Game({type:Phaser.CANVAS,width:844,height:390,banner:false,audio:{noAudio:true},scene:{
    preload(){for(const id of ['warrior','archer','mage','paladin','assassin','cannoneer']){const a=ACTOR_ART[id];this.load.atlas(a.key,a.url,a.atlasURL);}},
    create(){window.qaScene=this;}
  }});
 </script>`}));
 await page.goto(server.url+'/socket-harness.html');
 await page.waitForFunction(()=>window.qaScene);
 for(const id of ['warrior','archer','mage','paladin','assassin','cannoneer']){
  const proof=await page.evaluate(async id=>{
   const s=window.qaScene;
   const {ACTOR_ART}=await import('/js/assets/actorArt.js');
   const {CharacterEquipmentLayers}=await import('/js/characters/CharacterEquipmentLayers.js');
   const {createCharacter}=await import('/js/characters/Character.js');
   const {equipItem,unequipItem}=await import('/js/equipment/items.js');
   const {equipmentHandIsRear}=await import('/js/characters/neutralHandSockets.js');
   const entry=ACTOR_ART[id],h=createCharacter({classId:id}),parent=s.add.container(0,0);
   if(!s.textures.exists(entry.key))throw Error('Missing native body '+entry.key);
   const sprite=s.add.image(0,0,entry.key,'idle/e');parent.add(sprite);
   const l=new CharacterEquipmentLayers(s,h,entry,id==='warrior'?null:{sprite,parent});parent.add(l.root);
   h.level=42;h.equipment={};h.inventory=[];
   h.inventory.push({id:'weapon_'+id+'_4',rarity:'rare',quantity:1});
   if(!equipItem(h,h.inventory.length-1).ok)throw Error('Missing class weapon '+id);
   if(id==='paladin'){
    h.inventory.push({id:'shield_1',rarity:'rare',quantity:1});
    if(!equipItem(h,h.inventory.length-1).ok)throw Error('Missing paladin shield');
   }
   const frames=[];
   for(const state of ['idle','run','attack'])for(const [i,direction] of ['e','se','s','sw','w','nw','n','ne'].entries()){
    const angle=i*Math.PI/4,bank=state==='run'?'run-a':state,frame=bank+'/'+direction;
    sprite.setFrame(frame);l.update(frame,direction,state,{aimAngle:angle,progress:.6},{scaleY:1.003});
    const {primary,secondary}=l.weapon,hand=id==='archer'?l.anchors.leftHand:l.anchors.rightHand;
    const equippedBehind=!!l.underlay&&primary.parentContainer===l.underlay;
    const expected=id!=='warrior'&&id!=='cannoneer'&&equipmentHandIsRear(direction,id==='archer'?'left':'right');
    if(equippedBehind!==expected)throw Error('Wrong weapon depth '+[id,state,direction,equippedBehind,expected]);
    if(l.underlay&&parent.getIndex(l.underlay)>=parent.getIndex(sprite))throw Error('Far hand drawn in front of body');
    if(id==='paladin'&&((!!l.underlay&&l.slots.shield.parentContainer===l.underlay)!==equipmentHandIsRear(direction,'left')))throw Error('Shield lost its left-hand depth');
    if(id==='assassin'&&((!!l.underlay&&secondary.parentContainer===l.underlay)!==equipmentHandIsRear(direction,'left')))throw Error('Off-hand dagger lost its depth');
    if(!l.reference?.replaces('weapon')&&(primary.x!==hand.x||primary.y!==hand.y||!primary.commandBuffer.length))throw Error('Weapon not held by its hand');
    if(id==='archer'&&state!=='attack'&&Math.abs(primary.rotation)>.21)throw Error('Idle or moving bow rolls sideways');
    const muzzle=l.weaponMuzzleScreen();if(!Number.isFinite(muzzle.x+muzzle.y))throw Error('Invalid muzzle');
    frames.push(sprite.frame.name);
   }
   for(const slot of Object.keys(h.equipment))if(!unequipItem(h,slot))throw Error('Unable to unequip');
   l.update('idle/e','e','idle');
   if(l.underlay||l.commandCount)throw Error('Unequipping left detached weapon geometry');
   l.destroy();parent.destroy();return frames;
  },id);
  assert.equal(proof.length,24);
  console.log('PASS '+id+' eight facings, three equipment poses, muzzle and unequip');
 }
 await ctx.close();
 assert.deepEqual(errors,[]);
}finally {await browser?.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
