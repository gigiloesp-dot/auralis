const assert=require('node:assert/strict');

// Independent expected ring: do not derive the journeys from retired portals
// or the production link table, which would hide a missing directed edge.
const REGION_DESTINATIONS=Object.freeze({
 forest:['north','desert'],north:['forest','ancient'],
 ancient:['north','desert'],desert:['ancient','forest']
});

async function regionalNpcJourneys(page,region){
 const journeys=await page.evaluate(async({region,destinations})=>{
  const [{NPCS},{NPC_TRAVEL_RECEIVERS}]=await Promise.all([
   import('/js/npc/npcData.js'),import('/js/world/npcTravelData.js')
  ]);
  const senders=NPCS.filter(n=>n.region===region&&n.roles.includes('teleporter'));
  if(!senders.length)throw Error('Expected regional NPC senders: '+region);
  const sender=senders.find(n=>n.id===region+'-teleporter');
  if(!sender)throw Error('Missing preserved regional NPC sender: '+region);
  return destinations.map(toRegion=>{
   const receivers=NPC_TRAVEL_RECEIVERS.filter(r=>r.region===toRegion&&r.home);
   if(receivers.length!==1)throw Error('Expected one regional arrival receiver: '+toRegion);
   return {sender,receiver:receivers[0]};
  });
 },{region,destinations:REGION_DESTINATIONS[region]});
 assert.deepEqual(journeys.map(j=>j.receiver.region),REGION_DESTINATIONS[region]);
 return journeys;
}

async function travelByNpcDialog(page,{sender,receiver}){
 // Only the approach is a fixture. The transition itself must result from
 // actual mobile NPC-dialog taps, never a travel API or ground gateway.
 await page.evaluate(sender=>{
  const s=Auralis.game.scene.getScene('world');s.closePanels();
  s.hero.hp=s.hero.maxHp=100000;
  s.world.load({region:sender.region,x:sender.x,y:sender.y});
 },sender);
 await page.locator('.npc-interact').tap();
 await page.waitForFunction(id=>{
  const s=Auralis.game.scene.getScene('world');return s.npcPanel.opened&&s.npcPanel.npc?.id===id;
 },sender.id);
 const buttons=page.locator('[data-travel-group=regions] [data-travel-receiver]');
 assert.equal(await buttons.count(),2);
 await page.locator('[data-travel-group=regions] [data-travel-receiver="'+receiver.id+'"]').tap();
 await page.waitForFunction(receiver=>{
  const s=Auralis.game.scene.getScene('world'),h=s.hero;
  return h.region===receiver.region&&h.x===receiver.x&&h.y===receiver.y&&!s.npcPanel.opened;
 },receiver);
 assert.deepEqual(await page.evaluate(()=>{
  const s=Auralis.game.scene.getScene('world'),h=s.hero;
  return {region:h.region,x:h.x,y:h.y,walkable:s.world.isWalkable(h.x,h.y)};
 }),{region:receiver.region,x:receiver.x,y:receiver.y,walkable:true});
 assert.equal(await page.locator('.world-travel').isVisible(),false);
}

module.exports={regionalNpcJourneys,travelByNpcDialog};
